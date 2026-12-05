"use client";
import { memo, startTransition, useCallback, useEffect, useMemo, useRef, useState, useSyncExternalStore } from "react";
import { useFormStatus } from "react-dom";
import { useRouter } from "next/navigation";
import Link from "next/link";
import { addCustomerFromPos, closePosSession, completeSaleReturn, posCashMovement, voidTransaction } from "@/app/actions/kitchenops";
import { runZReport, recordFiscalReceiptAttempt } from "@/app/actions/fiscalnet";
import { markFirstSaleDoneForOnboarding } from "@/app/actions/onboarding-steps";
import { toast } from "sonner";
import { getLoyaltyStampStatus, recordLoyaltyRedemption, type LoyaltyStampStatus } from "@/app/actions/loyalty";
import { fiscalBrowserCashIn, fiscalBrowserCashOut, fiscalBrowserZReport, downloadFiscalNetTxt, type BrowserFiscalConfig } from "@/lib/fiscalnet/browser";
import { fiscalBrowserReceiptAndLog, type RecordFiscalAttemptInput } from "@/lib/fiscalnet/log-attempt";
import { computeCategoryTileMode, tileModeForProduct, type PosTileMode } from "@/lib/pos-tile-mode";
import { useFiscalNetActive } from "@/lib/fiscalnet/use-fiscalnet-active";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Dialog, DialogClose, DialogContent, DialogFooter, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import { Sheet, SheetContent, SheetHeader, SheetTitle, SheetTrigger } from "@/components/ui/sheet";
import { Banknote, Check, ChevronDown, Coffee, Droplets, Equal, Gift, LayoutGrid, Loader2, LockKeyhole, MoreHorizontal, Package, Percent, Plus, ReceiptText, RefreshCcw, ShoppingBag, StickyNote, UserPlus, Users, Utensils, Zap } from "lucide-react";
import { cn } from "@/lib/utils";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { PosPaymentPanel } from "@/components/app/PosPaymentPanel";
import { selectPrimaryPaymentMethods } from "@/lib/pos-payment-tiles";
import { PosTableContextBar, type PosActiveTable } from "@/components/app/PosTableContextBar";
import { sendTabOrder, getTabPendingItems, type TabPendingItem } from "@/app/actions/table-service";
import { PreBillPrintButton } from "@/components/app/PreBillPrintButton";
import { PosOfflineBar } from "@/components/app/PosOfflineBar";
import { CashCountModal } from "@/components/app/CashCountModal";
import { friendlySaleErrorFromCode, paymentTypeLabel, type PosLocale } from "@/lib/pos-i18n";
import { classifySaleFailure } from "@/lib/pos-sale-failure";
import { flushPendingSalesSequentially } from "@/lib/pos-offline-sync";
import { PosI18nProvider, usePosI18n, posIntlLocale } from "@/lib/pos-i18n-context";
import {
  readCartBackupFromStorage,
  writeCartBackupToStorage,
  clearCartBackupFromStorage,
} from "@/lib/pos-cart-backup";
import { holdCurrentSale, listHeldSales, resumeHeldSale, type HeldSale } from "@/lib/pos-held-sales";
import {
  clampDiscountPct,
  clampDiscountLei,
  cartDiscountAmount,
  cartGrossAfter,
  cartGrossAfterLei,
  cartGrossBefore,
  cartLeiDiscountAmount,
  lineGrossAfter,
  lineGrossBefore,
  normalizeCartLines,
  transactionDiscountPct,
  type PosCartLine,
} from "@/lib/pos-line-discount";
import {
  enqueueOfflineSale,
  formDataToPayload,
  listOfflineQueue,
  listPendingSync,
  markOfflineSaleSynced,
  markOfflineSaleNeedsAttention,
  OfflineQueueFullError,
  payloadToFormData,
  removeOfflineSale,
  markOfflineSaleSyncFailed,
  getLastSyncedAt,
  setLastSyncedAt,
  type QueuedSale,
} from "@/lib/pos-offline-queue";
import { computeConnectionStatus } from "@/lib/pos-connection-status";
import { PosConnectionIndicator } from "@/components/app/PosConnectionIndicator";
import { PosQuickAddProduct } from "@/components/app/PosQuickAddProduct";
import { PosQuickAccessSheet } from "@/components/app/PosQuickAccessSheet";
import { sortCategoriesByName } from "@/lib/product-categories";
import { captureClientEvent } from "@/lib/analytics/client-events";
import { indexCartQuantities, indexProducts } from "@/lib/pos-indexes";
import { resolveSaleAttempt, saleAttemptFingerprint, type SaleAttempt } from "@/lib/pos-sale-attempt";
import { claimFiscalPrint } from "@/lib/fiscalnet/print-guard";
import { reconcileCashSummary, type CashSummaryOperation } from "@/lib/pos/cash-summary";
import { RO_TIME_ZONE } from "@/lib/format/ro-datetime";

type Product = {
  id: string; name: string; sale_price: number | string; vat_rate?: number | string | null;
  unit_of_measure?: string | null; image_url?: string | null; placeholder_type?: string | null;
  cost_price?: number | string | null;
  available_in_pos?: boolean | null; is_ingredient?: boolean | null; is_sellable?: boolean | null;
  has_sgr?: boolean | null;
  product_categories?: { id: string; name: string; color: string | null } | null;
  pos_category?: { id: string; name: string; color: string | null } | null;
  inventory_category?: { id: string; name: string; color: string | null } | null;
};
type Category = { id: string; name: string; color: string | null };
type PaymentMethod = { id: string; name: string; type: string; fiscalnet_code?: number | null };
type CartItem = PosCartLine;
type SplitPayment = { id: string; payment_method_id: string; amount: number; reference?: string };
type Customer = { id: string; name: string; phone: string | null; email: string | null };
type Transaction = { id: string; transaction_number: string; customer_name: string | null; sold_at: string | null; total: number | string; discount_total?: number | string | null; status: string; payment_methods?: { name?: string | null; type?: string | null } | null };
type CashOperation = {
  id: string;
  movement_type: "cash_in" | "cash_out";
  amount: number;
  reason: string | null;
  performedAt: string | null;
};
type PosSummary = {
  openingCash: number;
  cashSales: number;
  cardSales: number;
  expectedCash: number;
  txCount: number;
  topProduct: string | null;
  cashInTotal: number;
  cashOutTotal: number;
  cashOperations: CashOperation[];
};
type FiscalDownloadPayload = { ok: boolean; message: string; filename?: string; content?: string; status?: string; mode?: string };

async function downloadFiscalPayload(
  result: FiscalDownloadPayload,
  label: string,
  fiscalEnabled: boolean,
) {
  if (!fiscalEnabled) return false;
  console.info("[FiscalNet] client result received", {
    label,
    ok: result.ok,
    status: result.status,
    mode: result.mode,
    filename: result.filename,
    contentLength: result.content?.length ?? 0,
  });
  if (!result.filename || !result.content) return false;
  await downloadFiscalNetTxt(result.filename, result.content);
  return true;
}

function money(v: number, cur = "EUR") { if (cur === "RON") return `${v.toFixed(2)} lei`; return new Intl.NumberFormat("en-IE",{style:"currency",currency: cur || "EUR"}).format(v); }

type PlaceholderCfg = {
  bg: string;
  iconColor: string;
  icon: typeof Coffee;
  style?: React.CSSProperties;
};

const PLACEHOLDER_STYLES: Record<string, PlaceholderCfg> = {
  coffee: { bg: "bg-amber-50", iconColor: "text-amber-400", icon: Coffee },
  drink: { bg: "bg-sky-50", iconColor: "text-sky-400", icon: Droplets },
  food: { bg: "bg-reconciled/10", iconColor: "text-reconciled", icon: Utensils },
  snack: { bg: "bg-yellow-50", iconColor: "text-yellow-500", icon: Utensils },
  ingredient: { bg: "bg-secondary", iconColor: "text-muted-foreground", icon: Package },
  other: { bg: "bg-secondary", iconColor: "text-muted-foreground", icon: Package },
};

function productPlaceholderCfg(
  placeholderType: string | null | undefined,
  categoryName: string | null | undefined,
  categoryColor: string | null | undefined,
): PlaceholderCfg {
  if (placeholderType && PLACEHOLDER_STYLES[placeholderType]) return PLACEHOLDER_STYLES[placeholderType];
  const cat = categoryName?.toLowerCase() ?? "";
  if (cat.includes("coffee") || cat.includes("espresso") || cat.includes("cafe")) return PLACEHOLDER_STYLES.coffee;
  if (cat.includes("drink") || cat.includes("beverage") || cat.includes("bauturi")) return PLACEHOLDER_STYLES.drink;
  if (cat.includes("food") || cat.includes("meal") || cat.includes("snack")) return PLACEHOLDER_STYLES.food;
  if (categoryColor) {
    return { bg: "", iconColor: "text-white/80", icon: Package, style: { backgroundColor: categoryColor } };
  }
  return PLACEHOLDER_STYLES.other;
}

/**
 * Adapts the server action's FormData signature to fiscalBrowserReceiptAndLog's
 * RecordFiscalAttempt shape. Module-level (not a hook) — it has no closure
 * dependencies, it's just marshalling.
 */
async function recordFiscalAttempt(
  input: RecordFiscalAttemptInput,
): Promise<{ ok: boolean; attemptId?: string; error?: string }> {
  const fd = new FormData();
  fd.set("transaction_id", input.transactionId);
  fd.set("attempt_number", String(input.attemptNumber));
  fd.set("status", input.status);
  fd.set("mock_mode", String(input.mockMode));
  if (input.responseContent) fd.set("response_content", input.responseContent);
  if (input.receiptNumber) fd.set("receipt_number", input.receiptNumber);
  if (input.errorCode) fd.set("error_code", input.errorCode);
  if (input.errorInfo) fd.set("error_info", input.errorInfo);
  return recordFiscalReceiptAttempt(fd);
}

function ProductTileMedia({
  imageUrl,
  name,
  placeholderType,
  categoryName,
  categoryColor,
}: {
  imageUrl: string | null | undefined;
  name: string;
  placeholderType: string | null | undefined;
  categoryName: string | null | undefined;
  categoryColor: string | null | undefined;
}) {
  const [failed, setFailed] = useState(false);
  const showImage = Boolean(imageUrl && !failed);

  if (showImage) {
    return (
      <div className="h-9 w-full shrink-0 overflow-hidden bg-secondary">
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img
          src={imageUrl!}
          alt={name}
          className="h-full w-full object-cover object-center"
          loading="lazy"
          onError={() => setFailed(true)}
        />
      </div>
    );
  }

  const cfg = productPlaceholderCfg(placeholderType, categoryName, categoryColor);
  const Icon = cfg.icon;
  return (
    <div
      className={cn("flex h-9 w-full shrink-0 items-center justify-center", cfg.bg)}
      style={cfg.style}
      aria-hidden
    >
      <Icon className={cn("h-[18px] w-[18px] opacity-50", cfg.iconColor)} />
    </div>
  );
}

const ProductGridTile = memo(function ProductGridTile({
  productId,
  name,
  priceLabel,
  imageUrl,
  placeholderType,
  categoryName,
  categoryColor,
  tileMode,
  inCartQty,
  selected,
  onAdd,
}: {
  productId: string;
  name: string;
  priceLabel: string;
  imageUrl: string | null | undefined;
  placeholderType: string | null | undefined;
  categoryName: string | null | undefined;
  categoryColor: string | null | undefined;
  /** Decided per category (computeCategoryTileMode), not per product — a
   *  category below the photo-coverage threshold gets name tiles across the
   *  board, even for its few products that do have a photo, rather than a
   *  patchwork grid. */
  tileMode: PosTileMode;
  inCartQty: number;
  selected: boolean;
  onAdd: (productId: string) => void;
}) {
  return (
    <button
      type="button"
      onClick={() => onAdd(productId)}
      className={cn(
        "relative flex min-h-[112px] flex-col overflow-hidden rounded-[10px] border text-left focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brass/40",
        selected ? "border-brass bg-accent ring-1 ring-brass/20" : "border-border bg-card hover:border-brass/40",
      )}
    >
      {tileMode === "photo" ? (
        <ProductTileMedia
          imageUrl={imageUrl}
          name={name}
          placeholderType={placeholderType}
          categoryName={categoryName}
          categoryColor={categoryColor}
        />
      ) : (
        <div
          className="h-1.5 w-full shrink-0"
          style={{ backgroundColor: categoryColor ?? "#78786F" }}
          aria-hidden
        />
      )}
      {inCartQty > 0 && (
        <span className="absolute right-1.5 top-1.5 rounded-md bg-brass px-1.5 py-0.5 text-[10px] font-bold text-ink shadow-sm sm:text-xs">
          ×{inCartQty}
        </span>
      )}
      <div
        className={cn(
          "flex min-h-0 flex-1 flex-col justify-between gap-2 p-2.5 sm:p-3",
          tileMode === "name" && "py-3",
        )}
      >
        <span
          className={cn(
            "line-clamp-2 font-semibold leading-snug text-foreground [overflow-wrap:anywhere]",
            tileMode === "photo" ? "text-[11px] sm:text-xs" : "text-sm sm:text-base",
          )}
        >
          {name}
        </span>
        <span
          className={cn(
            "font-mono font-bold tabular-nums text-foreground",
            tileMode === "photo" ? "text-sm" : "text-base sm:text-[17px]",
          )}
        >
          {priceLabel}
        </span>
      </div>
    </button>
  );
});

function pickDefaultPaymentId(methods: PaymentMethod[]) {
  return methods.find((m) => m.type === "card")?.id ?? methods[0]?.id ?? "";
}

export function TillDialog({
  sessionId,
  fiscalNet,
  fiscalActive = false,
  isRO = false,
  currency = "EUR",
  orgName = "",
  userName = "",
  open: controlledOpen,
  onOpenChange: controlledOnOpenChange,
  showTrigger = true,
  onRecorded,
}: {
  sessionId?: string | null;
  fiscalNet?: BrowserFiscalConfig | null;
  fiscalActive?: boolean;
  isRO?: boolean;
  currency?: string;
  orgName?: string;
  userName?: string;
  open?: boolean;
  onOpenChange?: (open: boolean) => void;
  showTrigger?: boolean;
  onRecorded?: (operation: CashSummaryOperation) => void;
}) {
  const { t } = usePosI18n();
  const currencySymbol = currency === "RON" ? "lei" : "€";
  const [internalOpen, setInternalOpen] = useState(false);
  const open = controlledOpen ?? internalOpen;
  const setOpen = controlledOnOpenChange ?? setInternalOpen;
  const [movementType, setMovementType] = useState<"cash_in" | "cash_out">("cash_in");
  const [message, setMessage] = useState<string | null>(null);
  const [lastTxt, setLastTxt] = useState<{ filename: string; content: string } | null>(null);
  const [pending, setPending] = useState(false);
  const cashSubmittingRef = useRef(false);
  // One key per cash in/out entry, reused if the cashier retries after an error.
  const cashMovementKeyRef = useRef<string | null>(null);

  async function handleCashMovement(formData: FormData) {
    if (cashSubmittingRef.current) return;
    cashSubmittingRef.current = true;
    setPending(true);
    setLastTxt(null);
    try {
      const amount = Number(formData.get("amount") ?? 0);
      const reason = String(formData.get("reason") ?? "").trim();
      cashMovementKeyRef.current ??= crypto.randomUUID();
      formData.set("idempotency_key", cashMovementKeyRef.current);
      formData.set("client_reconciles", "1");
      const result = await posCashMovement(formData);
      if (!result.ok) {
        // Nothing recorded — do not open the drawer / send FiscalNet cash in/out.
        setMessage(result.error);
        setPending(false);
        return;
      }
      cashMovementKeyRef.current = null;
      if (!result.idempotent) {
        onRecorded?.({
          id: result.movementId,
          movement_type: movementType,
          amount,
          reason,
          performedAt: new Date().toISOString(),
        });
      }
      // FiscalNet cash in/out — only when enabled in Settings, and only for the
      // submission that actually recorded the movement (never on a replay).
      if (fiscalActive && fiscalNet?.enabled && amount > 0 && !result.idempotent) {
        const fnRes = movementType === "cash_in"
          ? await fiscalBrowserCashIn(fiscalNet, amount)
          : await fiscalBrowserCashOut(fiscalNet, amount);
        if (fnRes.filename && fnRes.content) setLastTxt({ filename: fnRes.filename, content: fnRes.content });
        console.info("[FiscalNet] cash movement browser result", { type: movementType, ok: fnRes.ok, message: fnRes.message, mode: fiscalNet.connectionMode });
        const fnMsg = fnRes.ok ? ` | FiscalNet: ${fnRes.message}` : ` | ⚠️ FiscalNet: ${fnRes.message}`;
        setMessage(t.cashMovementSaved + fnMsg);
      } else if (result.idempotent && fiscalActive && fiscalNet?.enabled) {
        // Recorded by an earlier attempt whose response was lost. We cannot know
        // whether the fiscal cash in/out reached the device, so do not resend blindly.
        setMessage(`${t.cashMovementSaved} | ${t.cashMovementAlreadyRecorded}`);
      } else {
        setMessage(t.cashMovementSaved);
      }
      setTimeout(() => { setOpen(false); setMessage(null); setPending(false); }, 2000);
    } catch {
      setMessage(t.somethingWrong);
      setPending(false);
    } finally {
      cashSubmittingRef.current = false;
    }
  }

  return (
    <Dialog open={open} onOpenChange={(v) => { if (!pending) { setOpen(v); if (!v) setMessage(null); } }}>
      {showTrigger ? (
        <DialogTrigger render={<Button type="button" variant="outline" className="h-11 px-4" />}>
          <Banknote className="h-4 w-4" />{t.cashBtn}
        </DialogTrigger>
      ) : null}
      <DialogContent>
        <DialogHeader><DialogTitle>{t.cashMovement}</DialogTitle></DialogHeader>
        <form action={handleCashMovement} className="space-y-3">
          <input type="hidden" name="session_id" value={sessionId ?? ""} />
          <input type="hidden" name="movement_type" value={movementType} />
          <div className="grid grid-cols-2 gap-2 rounded-lg bg-secondary p-1">
            <button type="button" onClick={() => { setMovementType("cash_in"); cashMovementKeyRef.current = null; }}
              className={`rounded-md px-3 py-2 text-sm font-medium transition-colors ${movementType === "cash_in" ? "bg-card text-foreground shadow-sm" : "text-muted-foreground"}`}>
              {t.cashIn}
            </button>
            <button type="button" onClick={() => { setMovementType("cash_out"); cashMovementKeyRef.current = null; }}
              className={`rounded-md px-3 py-2 text-sm font-medium transition-colors ${movementType === "cash_out" ? "bg-card text-foreground shadow-sm" : "text-muted-foreground"}`}>
              {t.cashOut}
            </button>
          </div>
          <div>
            <Label htmlFor="cash-movement-amount">{t.amount} ({currencySymbol})</Label>
            <Input id="cash-movement-amount" name="amount" type="number" step="0.01" min="0.01" required />
            <p className="mt-1 text-xs text-muted-foreground">{movementType === "cash_in" ? t.cashInHint : t.cashOutHint}</p>
          </div>
          <div><Label htmlFor="cash-movement-reason">{t.reason}</Label><Input id="cash-movement-reason" name="reason" required placeholder={movementType === "cash_in" ? t.extraFloatPlaceholder : t.supplierPaymentPlaceholder} /></div>
          {message && (
            <div className={`rounded-lg p-3 text-sm ${message.startsWith("✓") ? "border border-reconciled/25 bg-reconciled/10 text-reconciled" : "border border-attention/25 bg-attention/10 text-attention"}`}>
              <p>{message}</p>
              {lastTxt && (
                <button
                  type="button"
                  onClick={() => downloadFiscalNetTxt(lastTxt.filename, lastTxt.content)}
                  className="mt-2 rounded-md bg-brass px-3 py-1.5 text-xs font-semibold text-ink "
                >
                  {t.downloadTxtAgain}
                </button>
              )}
            </div>
          )}
          <DialogFooter>
            <DialogClose render={<Button type="button" variant="outline" />}>{t.cancel}</DialogClose>
            <Button type="submit" className="bg-brass hover:bg-primary/90 text-primary-foreground" disabled={pending}>
              {pending ? t.recording : t.confirm}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}

// ── Refund dialog ────────────────────────────────────────────────────────────
function RefundDialog({
  recentTransactions,
  currency = "EUR",
  open: controlledOpen,
  onOpenChange: controlledOnOpenChange,
  showTrigger = true,
}: {
  recentTransactions: Transaction[];
  currency?: string;
  open?: boolean;
  onOpenChange?: (open: boolean) => void;
  showTrigger?: boolean;
}) {
  const { t } = usePosI18n();
  const [internalOpen, setInternalOpen] = useState(false);
  const open = controlledOpen ?? internalOpen;
  const setOpen = controlledOnOpenChange ?? setInternalOpen;
  const [pending, setPending] = useState(false);
  const [done, setDone] = useState(false);

  async function handleVoid(formData: FormData) {
    setPending(true);
    try {
      await (voidTransaction as unknown as (fd: FormData) => Promise<void>)(formData);
      setDone(true);
      setTimeout(() => {
        setOpen(false);
        setDone(false);
        setPending(false);
      }, 1200);
    } catch {
      setPending(false);
    }
  }

  return (
    <Dialog open={open} onOpenChange={(v) => { if (!pending) setOpen(v); }}>
      {showTrigger ? (
        <DialogTrigger render={<Button type="button" variant="outline" className="h-11 px-4" />}>
          <RefreshCcw className="h-4 w-4" />{t.refund}
        </DialogTrigger>
      ) : null}
      <DialogContent className="sm:max-w-lg">
        <DialogHeader><DialogTitle>{t.refundVoid}</DialogTitle></DialogHeader>
        {done ? (
          <div className="py-6 text-center space-y-2">
            <div className="text-3xl">✅</div>
            <p className="font-semibold text-foreground">{t.transactionVoided}</p>
          </div>
        ) : (
          <form action={handleVoid} className="space-y-3">
            <select name="transaction_id" required className="h-10 w-full rounded-md border border-border bg-card px-3 text-sm">
              <option value="">{t.selectRecentTransaction}</option>
              {recentTransactions.filter((tx) => tx.status === "completed").map((tx) => (
                <option key={tx.id} value={tx.id}>{tx.transaction_number} · {money(Number(tx.total ?? 0), currency)}</option>
              ))}
            </select>
            <Input name="reason" required placeholder={t.reasonRequired} />
            <p className="text-xs text-muted-foreground">{t.fullRefundOnly}</p>
            <DialogFooter>
              <DialogClose render={<Button type="button" variant="outline" />}>{t.cancel}</DialogClose>
              <Button type="submit" variant="outline" className="border-attention/40 text-attention" disabled={pending}>
                {pending ? t.processing : t.refundVoid}
              </Button>
            </DialogFooter>
          </form>
        )}
      </DialogContent>
    </Dialog>
  );
}

// ── Close till dialog ────────────────────────────────────────────────────────
function CloseTillFormBody({
  t,
  summary,
  currency,
  intlLocale,
  sessionId,
}: {
  t: ReturnType<typeof usePosI18n>["t"];
  summary: PosSummary;
  currency: string;
  intlLocale: string;
  sessionId?: string | null;
}) {
  const { pending } = useFormStatus();
  const currencySymbol = currency === "RON" ? "lei" : "€";
  const isRon = currency === "RON";
  const [countedCashText, setCountedCashText] = useState("");
  const [cashBreakdown, setCashBreakdown] = useState<Record<number, number> | null>(null);
  const [cashCountModalOpen, setCashCountModalOpen] = useState(false);

  const handleManualCountedCash = (value: string) => {
    setCountedCashText(value);
    setCashBreakdown(null); // typed directly — any prior denomination breakdown no longer matches the total
  };

  const handleCashCountConfirm = (total: number, breakdown: Record<number, number>) => {
    setCountedCashText(total.toFixed(2));
    setCashBreakdown(breakdown);
  };

  const handleSetToExpected = () => {
    setCountedCashText(summary.expectedCash.toFixed(2));
    setCashBreakdown(null); // no denomination count behind this value — it's a direct match to expected
  };

  return (
    <>
      <input type="hidden" name="session_id" value={sessionId ?? ""} />
      <div className="grid gap-2 rounded-lg bg-secondary p-3 text-sm">
        <div className="flex justify-between"><span>{t.openingCash}</span><strong>{money(summary.openingCash, currency)}</strong></div>
        {summary.cashInTotal > 0 && (
          <div className="flex justify-between text-reconciled"><span>{t.cashInTotal}</span><strong>{money(summary.cashInTotal, currency)}</strong></div>
        )}
        {summary.cashOutTotal > 0 && (
          <div className="flex justify-between text-attention"><span>{t.cashOutTotal}</span><strong>{money(summary.cashOutTotal, currency)}</strong></div>
        )}
        <div className="flex justify-between"><span>{t.cashSales}</span><strong>{money(summary.cashSales, currency)}</strong></div>
        <div className="flex justify-between"><span>{t.cardSales}</span><strong>{money(summary.cardSales, currency)}</strong></div>
        <div className="flex justify-between border-t pt-2"><span className="font-medium">{t.expectedCash}</span><strong className="text-brass">{money(summary.expectedCash, currency)}</strong></div>
      </div>
      {summary.cashOperations.length > 0 && (
        <div className="space-y-2">
          <p className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">{t.cashOperations}</p>
          <div className="max-h-44 overflow-y-auto rounded-lg border border-border divide-y divide-border bg-card">
            {summary.cashOperations.map((op) => (
              <div key={op.id} className="flex items-start justify-between gap-3 px-3 py-2.5 text-sm">
                <div className="min-w-0 flex-1">
                  <p className={`font-medium ${op.movement_type === "cash_in" ? "text-reconciled" : "text-attention"}`}>
                    {op.movement_type === "cash_in" ? `+ ${t.cashIn}` : `− ${t.cashOut}`}
                  </p>
                  <p className="truncate text-xs text-muted-foreground">{op.reason || "—"}</p>
                </div>
                <div className="shrink-0 text-right">
                  <p className="font-semibold tabular-nums text-foreground">{money(op.amount, currency)}</p>
                  {op.performedAt && (
                    <p className="text-[10px] text-muted-foreground">
                      {new Intl.DateTimeFormat(intlLocale, { timeStyle: "short", timeZone: RO_TIME_ZONE }).format(new Date(op.performedAt))}
                    </p>
                  )}
                </div>
              </div>
            ))}
          </div>
        </div>
      )}
      <div>
        <Label>{t.countedCashLabel} ({currencySymbol})</Label>
        <div className="flex gap-2">
          <Input
            name="counted_cash"
            type="number"
            step="0.01"
            min="0"
            required
            disabled={pending}
            value={countedCashText}
            onChange={(e) => handleManualCountedCash(e.target.value)}
          />
          <button
            type="button"
            disabled={pending}
            onClick={handleSetToExpected}
            aria-label={t.setToExpected}
            title={t.setToExpected}
            className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg border border-border bg-card text-mid hover:border-brass/40 hover:text-brass disabled:opacity-50"
          >
            <Equal className="h-4 w-4" />
          </button>
          {isRon && (
            <button
              type="button"
              disabled={pending}
              onClick={() => setCashCountModalOpen(true)}
              aria-label={t.cashBreakdownLabel}
              title={t.cashBreakdownLabel}
              className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg border border-border bg-card text-mid hover:border-brass/40 hover:text-brass disabled:opacity-50"
            >
              <Banknote className="h-4 w-4" />
            </button>
          )}
        </div>
        <p className="mt-1 text-xs text-muted-foreground">
          {cashBreakdown ? t.cashBreakdownFromCounter : t.howMuchInDrawer}
        </p>
        <input type="hidden" name="cash_breakdown_json" value={cashBreakdown ? JSON.stringify(cashBreakdown) : ""} />
      </div>
      {isRon && (
        <CashCountModal
          open={cashCountModalOpen}
          onOpenChange={setCashCountModalOpen}
          initialBreakdown={cashBreakdown}
          onConfirm={handleCashCountConfirm}
          labels={{
            title: t.cashBreakdownLabel,
            total: t.cashBreakdownTotal,
            confirm: t.confirm,
            cancel: t.cancel,
            increaseDenom: t.increaseDenom,
            decreaseDenom: t.decreaseDenom,
          }}
        />
      )}
      <div><Label>{t.notes}</Label><Input name="notes" disabled={pending} /></div>
      {pending && (
        <div className="flex items-center gap-2 rounded-lg border border-brass/25 bg-accent px-3 py-2.5 text-sm text-foreground">
          <Loader2 className="h-4 w-4 shrink-0 animate-spin" aria-hidden />
          <span>{t.closingTill}</span>
        </div>
      )}
      <DialogFooter>
        <DialogClose render={<Button type="button" variant="outline" disabled={pending} />}>{t.cancel}</DialogClose>
        <Button
          type="submit"
          disabled={pending}
          className="gap-2 bg-brass hover:bg-primary/90 text-primary-foreground"
        >
          {pending && <Loader2 className="h-4 w-4 animate-spin" aria-hidden />}
          {pending ? t.closingTillShort : t.closeTill}
        </Button>
      </DialogFooter>
    </>
  );
}

function CloseTillDialog({
  sessionId,
  summary,
  fiscalNet,
  currency = "EUR",
  orgName = "",
  userName = "",
  open: controlledOpen,
  onOpenChange: controlledOnOpenChange,
  showTrigger = true,
}: {
  sessionId?: string | null;
  summary: PosSummary;
  fiscalNet?: BrowserFiscalConfig | null;
  currency?: string;
  orgName?: string;
  userName?: string;
  open?: boolean;
  onOpenChange?: (open: boolean) => void;
  showTrigger?: boolean;
}) {
  const { locale, t } = usePosI18n();
  const intlLocale = posIntlLocale(locale);
  const [internalOpen, setInternalOpen] = useState(false);
  const [isClosing, setIsClosing] = useState(false);
  const open = controlledOpen ?? internalOpen;
  const setOpen = (nextOpen: boolean) => {
    if (isClosing && !nextOpen) return;
    (controlledOnOpenChange ?? setInternalOpen)(nextOpen);
  };

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      {showTrigger ? (
        <DialogTrigger render={<Button type="button" variant="outline" className="h-11 px-4" />}>
          <LockKeyhole className="h-4 w-4" />{t.closeTill}
        </DialogTrigger>
      ) : null}
      <DialogContent className="sm:max-w-xl max-h-[90vh] overflow-y-auto">
        <DialogHeader><DialogTitle>{t.closeTill}</DialogTitle></DialogHeader>
        <form
          onSubmit={() => setIsClosing(true)}
          action={async (fd: FormData) => {
            try {
              await (closePosSession as unknown as (fd: FormData) => Promise<void>)(fd);
              setOpen(false);
            } finally {
              setIsClosing(false);
            }
          }}
          className="space-y-3"
        >
          <CloseTillFormBody t={t} summary={summary} currency={currency} intlLocale={intlLocale} sessionId={sessionId} />
        </form>
      </DialogContent>
    </Dialog>
  );
}

function orderTypeLabel(type: string, t: ReturnType<typeof usePosI18n>["t"]): string {
  if (type === "dine-in") return t.dineIn;
  if (type === "takeaway") return t.takeaway;
  if (type === "delivery") return t.delivery;
  return type;
}

// ── Main PosRegister ─────────────────────────────────────────────────────────
function PosRegisterInner({
  products, categories, paymentMethods, sessionId, customers = [], recentTransactions = [], summary, fiscalNet = null, currency = "EUR", orgName = "", userName = "", sgrEnabled = false, sgrProduct = null,
  isRO = false, fiscalZReportDone: initialZReportDone = false,
  staleSessionOpenedAt = null,
  vatRateGroupMap = {},
  features = {},
  activeTab = null,
  canManage = false,
  defaultVatRate = 0,
  catalogOffline = false,
  catalogCachedAt = null,
  browserOffline = false,
  trackActivationSale = false,
  redirectAfterSaleTo = null,
}: {
  products: Product[];
  categories: Category[];
  paymentMethods: PaymentMethod[];
  sessionId?: string | null;
  customers?: Customer[];
  recentTransactions?: Transaction[];
  summary: PosSummary;
  fiscalNet?: BrowserFiscalConfig | null;
  /** True when org country is Romania — enables txt slip downloads */
  isRO?: boolean;
  currency?: string;
  orgName?: string;
  userName?: string;
  /** Romania SGR: auto-add deposit product when SGR-applicable items are in cart */
  sgrEnabled?: boolean;
  /** The SGR deposit product for this org */
  sgrProduct?: Product | null;
  /** Whether Z report was already run in this POS session */
  fiscalZReportDone?: boolean;
  /** opened_at of the open session when it began in an earlier business day (lib/pos/stale-session.ts); null otherwise */
  staleSessionOpenedAt?: string | null;
  /** Romania FiscalNet: maps numeric VAT rate → fiscalnet_vat_group code from vat_rates table */
  vatRateGroupMap?: Record<number, number>;
  features?: {
    kitchenDisplay?: boolean;
    restaurantOrderFlow?: boolean;
    orderTypes?: boolean;
    tableService?: boolean;
    splitPayments?: boolean;
    tips?: boolean;
    loyalty?: boolean;
  };
  activeTab?: PosActiveTable | null;
  canManage?: boolean;
  defaultVatRate?: number;
  catalogOffline?: boolean;
  catalogCachedAt?: string | null;
  /** Verified server connectivity state owned by PosWithTour. */
  browserOffline?: boolean;
  /** Fire PostHog activation_first_sale on the next successful server save */
  trackActivationSale?: boolean;
  /** When set, the post-sale success screen's primary action navigates here
   *  instead of resetting to a new sale — used by the onboarding first-sale
   *  step to continue into /onboarding/result. Table-service flows are
   *  unaffected (a tab may need more sales before payment completes). */
  redirectAfterSaleTo?: string | null;
}) {
  const [activeCategory, setActiveCategory] = useState("all");
  const [search, setSearch] = useState("");
  const initialBackup = useMemo(() => readCartBackupFromStorage(sessionId), [sessionId]);
  const [cart, setCart] = useState<CartItem[]>(() =>
    normalizeCartLines(initialBackup?.cart ?? [], initialBackup?.discountPct ?? 0)
  );
  // One idempotency key per checkout attempt (see lib/pos-sale-attempt.ts).
  // Restored from the cart backup so a reload mid-request resends the same key.
  const saleAttemptRef = useRef<SaleAttempt | null>(initialBackup?.saleAttempt ?? null);
  // Synchronous double-submit lock: salePending is React state and two taps
  // can both read `false` before the re-render.
  const submittingRef = useRef(false);
  // completeSaleReturn no longer re-renders this page inside its response (that
  // made every sale wait for the full POS loader). Refresh the till summary and
  // recent transactions in the background instead, debounced across quick sales.
  const tillRefreshTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  // FiscalNet requests still waiting for the cash register's answer. The till
  // refresh must not run while one is in flight: router.refresh() turns into a
  // full page reload whenever the server answers with a new build, a redirect or
  // an error (Next's doMpaNavigation), and that reload cancels the receipt
  // request. Production 2026-10-27..2026-11-12: all 8 Dolce Nera sales left
  // without a confirmed receipt had a page leave about 1s after the sale; none
  // of the confirmed ones did.
  const fiscalPrintsInFlightRef = useRef<Set<Promise<unknown>>>(new Set());
  const [confirmedCashOperations, setConfirmedCashOperations] = useState<CashSummaryOperation[]>([]);
  const liveSummary = useMemo(
    () => reconcileCashSummary(summary, confirmedCashOperations),
    [summary, confirmedCashOperations],
  );
  const unmountedRef = useRef(false);
  useEffect(() => {
    unmountedRef.current = false;
    return () => {
      unmountedRef.current = true;
      if (tillRefreshTimerRef.current) clearTimeout(tillRefreshTimerRef.current);
    };
  }, []);
  const [paymentMethodId, setPaymentMethodId] = useState(() => pickDefaultPaymentId(paymentMethods));
  const { locale, t } = usePosI18n();
  const router = useRouter();
  const intlLocale = posIntlLocale(locale);
  const money = useCallback((v: number) =>
    new Intl.NumberFormat(intlLocale, { style: "currency", currency: currency || "EUR" }).format(v),
  [currency, intlLocale]);
  const chargeRef = useRef<HTMLButtonElement>(null);
  const activationTrackedRef = useRef(false);
  const [showActivationCelebrate, setShowActivationCelebrate] = useState(false);
  const [checkoutStep, setCheckoutStep] = useState<"order" | "payment" | "complete">("order");
  /** Frozen cart when entering payment — submit uses this so the sale is never sent with an empty cart. */
  const [paymentCartSnapshot, setPaymentCartSnapshot] = useState<CartItem[] | null>(null);
  const [optionsOpen, setOptionsOpen] = useState(false);
  const [customersSheetOpen, setCustomersSheetOpen] = useState(false);
  const [ordersSheetOpen, setOrdersSheetOpen] = useState(false);
  const [tillDialogOpen, setTillDialogOpen] = useState(false);
  const [refundDialogOpen, setRefundDialogOpen] = useState(false);
  const [closeTillDialogOpen, setCloseTillDialogOpen] = useState(false);
  const [lastCompletedSale, setLastCompletedSale] = useState<{
    amountLabel: string;
    transactionId?: string;
    status: "saving" | "saved" | "failed" | "queued";
    errorMsg?: string;
    retryPayload?: Record<string, string>;
  } | null>(null);
  const focusedCheckout = checkoutStep === "payment" || checkoutStep === "complete";
  const [discountEditId, setDiscountEditId] = useState<string | null>(null);
  const [discountEditValue, setDiscountEditValue] = useState<number | "">("");
  const [discountMode, setDiscountMode] = useState<"pct" | "lei">("pct");
  const [cartDiscountLei, setCartDiscountLei] = useState(0);
  const [saleStatus, setSaleStatus] = useState<{ ok: boolean; msg: string; transactionId?: string } | null>(null);
  // The fiscal reply arrives after the sale screen; the cashier may already be
  // on the next order, so a failed or unconfirmed receipt stays on screen
  // until someone confirms they checked the cash register.
  const [fiscalAlert, setFiscalAlert] = useState<{ kind: "failed" | "unconfirmed"; amountLabel: string; detail: string } | null>(null);
  const [lastFiscalTxt, setLastFiscalTxt] = useState<{ filename: string; content: string } | null>(null);
  const [salePending, setSalePending] = useState(false);
  const [selectedCustomer, setSelectedCustomer] = useState<Customer | null>(null);
  const [loyaltyStatus, setLoyaltyStatus] = useState<LoyaltyStampStatus | null>(null);
  /** Which customer id the reward was applied for — compared against the current
   * selection below, so switching customers clears it without a reset-effect. */
  const [loyaltyRewardAppliedForCustomerId, setLoyaltyRewardAppliedForCustomerId] = useState<string | null>(null);
  const loyaltyRewardApplied = Boolean(selectedCustomer?.id) && loyaltyRewardAppliedForCustomerId === selectedCustomer?.id;

  useEffect(() => {
    // No synchronous reset needed here — the badge below only renders when
    // selectedCustomer is set, so a stale loyaltyStatus for a deselected
    // customer is never shown.
    if (!features.loyalty || !selectedCustomer?.id) return;
    let cancelled = false;
    void getLoyaltyStampStatus(selectedCustomer.id).then((status) => {
      if (!cancelled) setLoyaltyStatus(status);
    });
    return () => {
      cancelled = true;
    };
  }, [features.loyalty, selectedCustomer?.id]);
  const [customerSearch, setCustomerSearch] = useState("");
  const [txSearch, setTxSearch] = useState("");
  const [zReportDone, setZReportDone] = useState(initialZReportDone);
  const [zReportPending, setZReportPending] = useState(false);
  const [zReportOpen, setZReportOpen] = useState(false);
  const [tipAmount, setTipAmount] = useState(0);
  const [orderType, setOrderType] = useState(() => (activeTab ? "dine-in" : "takeaway"));
  const [tableLabel, setTableLabel] = useState(() => activeTab?.tableName ?? "");
  const [kitchenNote, setKitchenNote] = useState("");
  const [customerNote, setCustomerNote] = useState("");
  const [splitPayments, setSplitPayments] = useState<SplitPayment[]>([]);
  // Smart-button modal open states
  const [notesOpen, setNotesOpen] = useState(false);
  const [orderTypeOpen, setOrderTypeOpen] = useState(false);
  const [tipOpen, setTipOpen] = useState(false);
  const [splitOpen, setSplitOpen] = useState(false);
  const [cashReceived, setCashReceived] = useState<number | "">("");
  const [heldSales, setHeldSales] = useState<HeldSale[]>(() => listHeldSales());
  const [pendingTabItems, setPendingTabItems] = useState<TabPendingItem[]>([]);
  const [pendingTabSubtotal, setPendingTabSubtotal] = useState(0);
  const [sendOrderPending, setSendOrderPending] = useState(false);
  const [orderSentMessage, setOrderSentMessage] = useState<string | null>(null);
  const [tabPaymentCompleted, setTabPaymentCompleted] = useState(false);
  const clientMounted = useSyncExternalStore(
    () => () => {},
    () => true,
    () => false,
  );

  const tableTabLocked = Boolean(
    features.tableService && activeTab?.status === "bill_requested" && !canManage
  );

  const tableTabMode = Boolean(features.tableService && activeTab);

  async function refreshPendingTabItems() {
    if (!activeTab?.id) {
      setPendingTabItems([]);
      setPendingTabSubtotal(0);
      return;
    }
    const data = await getTabPendingItems(activeTab.id);
    if (data) {
      setPendingTabItems(data.items);
      setPendingTabSubtotal(data.subtotal);
    } else {
      setPendingTabItems([]);
      setPendingTabSubtotal(0);
    }
  }

  function pendingItemsToCart(items: TabPendingItem[]): CartItem[] {
    return items.map((item) => ({
      product_id: item.product_id ?? "",
      product_name: item.product_name,
      quantity: item.quantity,
      unit_price: item.unit_price,
      vat_rate: item.vat_rate ?? defaultVatRate,
    }));
  }

  function mergeTabCheckoutCart(): CartItem[] {
    const pendingCart = pendingItemsToCart(pendingTabItems);
    if (!cart.length) return normalizeCartLines(pendingCart, txDiscountPct);
    if (!pendingCart.length) return normalizeCartLines(cart, txDiscountPct);
    const merged = [...pendingCart];
    for (const line of cart) {
      const existing = merged.find(
        (m) => m.product_id === line.product_id && m.unit_price === line.unit_price
      );
      if (existing) {
        existing.quantity += line.quantity;
      } else {
        merged.push({ ...line });
      }
    }
    return normalizeCartLines(merged, txDiscountPct);
  }

  async function handleSendTabOrder() {
    if (!activeTab?.id || !cart.length || sendOrderPending) return;
    setSendOrderPending(true);
    setOrderSentMessage(null);
    try {
      const result = await sendTabOrder(activeTab.id, JSON.stringify(cart), {
        orderType,
        kitchenNote,
      });
      if (!result.ok) {
        setSaleStatus({ ok: false, msg: result.error });
        return;
      }
      setCart([]);
      setKitchenNote("");
      clearCartBackupFromStorage();
      setOrderSentMessage(`Comanda ${result.roundNumber} trimisă la bucătărie.`);
      await refreshPendingTabItems();
    } finally {
      setSendOrderPending(false);
    }
  }

  function startTabCheckout() {
    const merged = mergeTabCheckoutCart();
    if (!merged.length) return;
    setPaymentCartSnapshot(merged);
    setCheckoutStep("payment");
  }

  const [heldOpen, setHeldOpen] = useState(false);
  const [offlineQueue, setOfflineQueue] = useState<QueuedSale[]>(() => listOfflineQueue());
  const showCatalogOfflineBanner = clientMounted && catalogOffline && !browserOffline;
  const [syncingOffline, setSyncingOffline] = useState(false);
  const [quickAccessOpen, setQuickAccessOpen] = useState(false);
  const [addProductOpen, setAddProductOpen] = useState(false);
  const syncingOfflineRef = useRef(false);
  // Seeded null (matches what the server renders) rather than reading
  // localStorage synchronously — same reason PosWithTour seeds offline=true
  // before probing: reading real client-only state during the render that
  // gets hydrated against server HTML risks a hydration mismatch. Upgraded
  // for real in the effect below, after mount.
  const [lastSyncedAt, setLastSyncedAtState] = useState<string | null>(null);
  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect -- runs once on mount (empty deps) to upgrade from the server-safe null seed; can't cascade
    setLastSyncedAtState(getLastSyncedAt());
  }, []);

  const pendingSyncSales = useMemo(
    () => offlineQueue.filter((q) => q.status === "pending_sync"),
    [offlineQueue]
  );
  const pendingFiscalSales = useMemo(
    () => offlineQueue.filter((q) => q.status === "pending_fiscal"),
    [offlineQueue]
  );
  const pendingAttentionSales = useMemo(
    () => offlineQueue.filter((q) => q.status === "needs_attention"),
    [offlineQueue]
  );

  // Offline probe removed — unreliable on slow connections and caused false offline detection.

  function scheduleTillRefresh() {
    if (tillRefreshTimerRef.current) clearTimeout(tillRefreshTimerRef.current);
    tillRefreshTimerRef.current = setTimeout(() => {
      tillRefreshTimerRef.current = null;
      const inFlight = [...fiscalPrintsInFlightRef.current];
      if (inFlight.length) {
        // Try again once every receipt in flight has its answer (and its log row).
        void Promise.allSettled(inFlight).then(() => {
          if (!unmountedRef.current) scheduleTillRefresh();
        });
        return;
      }
      startTransition(() => router.refresh());
    }, 1500);
  }

  function trackFiscalPrint<T>(print: Promise<T>): Promise<T> {
    fiscalPrintsInFlightRef.current.add(print);
    const done = () => { fiscalPrintsInFlightRef.current.delete(print); };
    print.then(done, done);
    return print;
  }

  function resetCartAfterSale() {
    setCart([]);
    setTipAmount(0);
    setSplitPayments([]);
    setSelectedCustomer(null);
    setCashReceived("");
    setCartDiscountLei(0);
    setDiscountMode("pct");
    setLoyaltyRewardAppliedForCustomerId(null);
    saleAttemptRef.current = null;
    clearCartBackupFromStorage();
  }

  const grossTotal = useMemo(() => cartGrossBefore(cart), [cart]);
  const discountAmount = useMemo(() => {
    if (discountMode === "lei" && cartDiscountLei > 0) {
      return cartLeiDiscountAmount(cart, cartDiscountLei);
    }
    return cartDiscountAmount(cart);
  }, [cart, discountMode, cartDiscountLei]);
  const afterDiscount = useMemo(() => {
    if (discountMode === "lei" && cartDiscountLei > 0) {
      return cartGrossAfterLei(cart, cartDiscountLei);
    }
    return cartGrossAfter(cart);
  }, [cart, discountMode, cartDiscountLei]);
  const safeTipAmount = features.tips ? Math.max(0, tipAmount) : 0;
  const totalDue = afterDiscount + safeTipAmount;
  const activeSplitPayments = splitPayments.filter((row) => row.amount > 0 && row.payment_method_id);
  const splitPaid = activeSplitPayments.reduce((sum, row) => sum + Number(row.amount || 0), 0);
  const splitRemaining = totalDue - splitPaid;
  const selectedPaymentType = paymentMethods.find((m) => m.id === paymentMethodId)?.type ?? "other";
  // The receipt's payment code comes from the method the sale was saved with.
  const fiscalPaymentCodeFor = (methodId: string | undefined) =>
    paymentMethods.find((m) => m.id === methodId)?.fiscalnet_code ?? null;
  const isCashSingle = selectedPaymentType === "cash" && activeSplitPayments.length === 0 && cart.length > 0;
  const cashUnderPaid = isCashSingle && typeof cashReceived === "number" && cashReceived > 0 && cashReceived < totalDue - 0.005;
  const txDiscountPct = transactionDiscountPct(cart);
  const checkoutCart = paymentCartSnapshot ?? cart;
  const checkoutTotalDue = useMemo(() => {
    const base =
      discountMode === "lei" && cartDiscountLei > 0
        ? cartGrossAfterLei(checkoutCart, cartDiscountLei)
        : cartGrossAfter(checkoutCart);
    return base + safeTipAmount;
  }, [checkoutCart, safeTipAmount, discountMode, cartDiscountLei]);

  function buildSaleFormData(saleCart: CartItem[], dueTotal: number): FormData {
    const fd = new FormData();
    saleAttemptRef.current = resolveSaleAttempt(
      saleAttemptRef.current,
      saleAttemptFingerprint(sessionId, saleCart, dueTotal),
    );
    fd.set("idempotency_key", saleAttemptRef.current.key);
    fd.set("cart_json", JSON.stringify(saleCart));
    fd.set("session_id", sessionId ?? "");
    fd.set("payment_method_id", paymentMethodId);
    fd.set("payment_type", selectedPaymentType);
    fd.set("customer_name", selectedCustomer?.name ?? "");
    fd.set("customer_id", selectedCustomer?.id ?? "");
    if (discountMode === "lei" && cartDiscountLei > 0) {
      fd.set("discount_lei", String(cartDiscountLei));
      fd.set("discount_pct", "0");
    } else {
      fd.set("discount_pct", String(txDiscountPct));
      fd.set("discount_lei", "0");
    }
    fd.set("tip_amount", String(safeTipAmount));
    fd.set("order_type", features.orderTypes || activeTab ? orderType : "");
    fd.set("table_label", features.tableService ? tableLabel : "");
    if (features.tableService && activeTab?.id) {
      fd.set("table_tab_id", activeTab.id);
    }
    fd.set("kitchen_note", (features.kitchenDisplay || features.restaurantOrderFlow) ? kitchenNote : "");
    fd.set("customer_note", features.restaurantOrderFlow ? customerNote : "");

    const cashSingle =
      selectedPaymentType === "cash" &&
      activeSplitPayments.length === 0 &&
      saleCart.length > 0;

    if (cashSingle) {
      const received =
        typeof cashReceived === "number" && cashReceived > 0
          ? Number(cashReceived.toFixed(2))
          : Number(dueTotal.toFixed(2));
      fd.set("cash_received", received.toFixed(2));
      fd.set("change_due", Math.max(0, received - dueTotal).toFixed(2));
    } else {
      fd.set("cash_received", "");
      fd.set("change_due", "");
    }

    if (features.splitPayments) {
      fd.set(
        "split_payments_json",
        JSON.stringify(
          activeSplitPayments.map((row) => {
            const method = paymentMethods.find((m) => m.id === row.payment_method_id);
            return {
              payment_method_id: row.payment_method_id,
              method: method?.type ?? "other",
              amount: row.amount,
              reference: row.reference ?? "",
            };
          })
        )
      );
    }

    return fd;
  }

  function queueCurrentSale(saleCart: CartItem[], dueTotal: number) {
    const fd = buildSaleFormData(saleCart, dueTotal);
    const payload = formDataToPayload(fd);
    const amountLabel = money(dueTotal);
    try {
      enqueueOfflineSale(payload, t.offlineQueueLabel(saleCart.length, amountLabel));
    } catch (queueErr) {
      if (queueErr instanceof OfflineQueueFullError) {
        // Queue is at capacity — block the sale instead of silently evicting an
        // older, still-unsynced one. Cart and retry payload are preserved so the
        // cashier can retry once the queue is synced or cleared.
        setSaleStatus({ ok: false, msg: t.offlineQueueFull });
        setSalePending(false);
        setLastCompletedSale((prev) =>
          prev
            ? { ...prev, status: "failed", retryPayload: payload, errorMsg: t.offlineQueueFull }
            : { amountLabel, status: "failed", retryPayload: payload, errorMsg: t.offlineQueueFull },
        );
        return;
      }
      throw queueErr;
    }
    resetCartAfterSale();
    setPaymentCartSnapshot(null);
    setOfflineQueue(listOfflineQueue());
    setLastCompletedSale({ amountLabel, status: "queued" });
    setCheckoutStep("complete");
    setSalePending(false);
  }

  async function persistSaleInBackground(
    fd: FormData,
    cartSnapshot: CartItem[],
    amountLabel: string,
  ) {
    const payload = formDataToPayload(fd);
    try {
      writeCartBackupToStorage({
        cart: cartSnapshot,
        sessionId: sessionId ?? "",
        paymentMethodId,
        cashReceived,
        discountPct: txDiscountPct,
        saleAttempt: saleAttemptRef.current,
      });
      const res = await completeSaleReturn(fd);
      if (!res.ok || !res.transactionId) {
        const errMsg = res.ok
          ? t.saleSaveFailed
          : friendlySaleErrorFromCode(res.code, res.error, locale);
        setSaleStatus({ ok: false, msg: errMsg });
        setSalePending(false);
        setLastCompletedSale((prev) =>
          prev
            ? { ...prev, status: "failed", errorMsg: errMsg, retryPayload: payload }
            : { amountLabel, status: "failed", errorMsg: errMsg, retryPayload: payload },
        );
        return;
      }
      if (loyaltyRewardApplied && payload.customer_id && loyaltyStatus?.enabled) {
        void recordLoyaltyRedemption({
          customerId: payload.customer_id,
          transactionId: res.transactionId,
          stampsUsed: loyaltyStatus.required,
          rewardDescription: loyaltyStatus.rewardDescription,
        });
      }
      clearCartBackupFromStorage();
      resetCartAfterSale();
      setPaymentCartSnapshot(null);
      setSaleStatus(null);
      setSalePending(false);
      scheduleTillRefresh();
      setLastCompletedSale({
        amountLabel: money(res.total),
        transactionId: res.transactionId,
        status: "saved",
      });
      if (trackActivationSale && !activationTrackedRef.current) {
        activationTrackedRef.current = true;
        setShowActivationCelebrate(true);
        captureClientEvent("activation_first_sale", { source: "pos" });
      }
      if (tableTabMode && activeTab?.id) {
        setTabPaymentCompleted(true);
        setPendingTabItems([]);
        setPendingTabSubtotal(0);
      }
      setCheckoutStep("complete");
      if (res.fiscalApiPending && fiscalActive && fiscalNet?.enabled && claimFiscalPrint(res.transactionId)) {
        void trackFiscalPrint(fiscalBrowserReceiptAndLog(fiscalNet, res.items, res.total, res.paymentType, {
          transactionId: res.transactionId,
          recordAttempt: recordFiscalAttempt,
          paymentCode: fiscalPaymentCodeFor(payload.payment_method_id),
        })).then((fnRes) => {
          if (fiscalActive && fnRes.filename && fnRes.content) {
            setLastFiscalTxt({ filename: fnRes.filename, content: fnRes.content });
          }
          console.info("[FiscalNet] receipt browser result", {
            ok: fnRes.ok,
            message: fnRes.message,
            mode: fiscalNet.connectionMode,
          });
          if (fnRes.ok) {
            // A simulated (mock) receipt is not a fiscal receipt: do not count it as issued.
            captureClientEvent(fiscalNet.mockMode ? "receipt_simulated" : "receipt_issued", { transaction_id: res.transactionId, source: "fiscalnet" });
          }
          const kind = !fnRes.ok ? "failed" : fnRes.confirmation === "unconfirmed" ? "unconfirmed" : null;
          if (kind) {
            setFiscalAlert({ kind, amountLabel: money(res.total), detail: fnRes.message });
            captureClientEvent("receipt_not_confirmed", { transaction_id: res.transactionId, kind });
          }
        });
      }
    } catch (err) {
      const errMsg = err instanceof Error ? err.message : t.saleSaveFailed;
      const action = classifySaleFailure(err);
      if (action === "reload") {
        const reloadMsg = "Programul a fost actualizat. Reîncărcăm POS-ul și păstrăm vânzarea.";
        setSaleStatus({ ok: false, msg: reloadMsg });
        setSalePending(false);
        setLastCompletedSale((prev) =>
          prev
            ? { ...prev, status: "failed", retryPayload: payload, errorMsg: reloadMsg }
            : { amountLabel, status: "failed", retryPayload: payload, errorMsg: reloadMsg },
        );
        window.setTimeout(() => window.location.reload(), 900);
        return;
      }
      if (action === "queue") {
        try {
          enqueueOfflineSale(payload, t.offlineQueueLabel(cartSnapshot.length, amountLabel));
        } catch (queueErr) {
          if (queueErr instanceof OfflineQueueFullError) {
            // Queue is at capacity — block the sale instead of silently evicting an
            // older, still-unsynced one. Cart and retry payload are preserved so the
            // cashier can retry once the queue is synced or cleared.
            setSaleStatus({ ok: false, msg: t.offlineQueueFull });
            setSalePending(false);
            setLastCompletedSale((prev) =>
              prev
                ? { ...prev, status: "failed", retryPayload: payload, errorMsg: t.offlineQueueFull }
                : { amountLabel, status: "failed", retryPayload: payload, errorMsg: t.offlineQueueFull },
            );
            return;
          }
          throw queueErr;
        }
        clearCartBackupFromStorage();
        resetCartAfterSale();
        setPaymentCartSnapshot(null);
        setOfflineQueue(listOfflineQueue());
        setLastCompletedSale({ amountLabel, status: "queued" });
        setCheckoutStep("complete");
        setSalePending(false);
        return;
      }
      setSaleStatus({ ok: false, msg: errMsg });
      setSalePending(false);
      setLastCompletedSale((prev) =>
        prev
          ? { ...prev, status: "failed", retryPayload: payload, errorMsg: errMsg }
          : { amountLabel, status: "failed", retryPayload: payload, errorMsg: errMsg },
      );
    }
  }

  async function retryFailedSale(payload: Record<string, string>, amountLabel: string) {
    setLastCompletedSale((prev) =>
      prev ? { ...prev, status: "saving", errorMsg: undefined } : null,
    );
    const cartSnapshot = (() => {
      try {
        return JSON.parse(payload.cart_json ?? "[]") as CartItem[];
      } catch {
        return [] as CartItem[];
      }
    })();
    await persistSaleInBackground(payloadToFormData(payload), cartSnapshot, amountLabel);
  }

  const posProducts = useMemo(() =>
    products.filter((p) => p.available_in_pos !== false && p.is_ingredient !== true), [products]);
  const productById = useMemo(() => indexProducts(products), [products]);
  const cartQtyByProductId = useMemo(() => indexCartQuantities(cart), [cart]);

  // Computed from the full sellable set, not the search/category-filtered
  // `filtered` list below — which category gets photo tiles shouldn't
  // change as the cashier types into the search box.
  const categoryTileModes = useMemo(() => computeCategoryTileMode(posProducts), [posProducts]);

  const filtered = useMemo(() =>
    posProducts.filter((p) => {
      const matchCat = search.trim() ? true : activeCategory === "all" || p.pos_category?.id === activeCategory;
      const matchSearch = p.name.toLowerCase().includes(search.toLowerCase());
      return matchCat && matchSearch;
    }), [posProducts, activeCategory, search]);

  const activeCategoryIds = useMemo(() => new Set(posProducts.map((p) => p.pos_category?.id).filter(Boolean)), [posProducts]);
  const visibleCategories = useMemo(
    () => sortCategoriesByName(categories.filter((c) => activeCategoryIds.has(c.id))),
    [categories, activeCategoryIds],
  );
  const shownTransactions = recentTransactions.filter((tx) =>
    [tx.transaction_number, tx.customer_name, tx.payment_methods?.name].filter(Boolean).join(" ").toLowerCase().includes(txSearch.toLowerCase())
  ).slice(0, 12);
  const shownCustomers = customers.filter((c) => {
    const q = customerSearch.toLowerCase();
    return c.name.toLowerCase().includes(q) || (c.phone ?? "").includes(q) || (c.email ?? "").toLowerCase().includes(q);
  }).slice(0, 12);
  const uniformCartDiscount = useMemo(() => {
    if (!cart.length) return 0;
    const pcts = cart.map((i) => i.discount_pct ?? 0);
    return pcts.every((p) => p === pcts[0]) ? pcts[0] : null;
  }, [cart]);

  function setItemDiscountPct(productId: string, pct: number) {
    setCart((items) =>
      syncSgr(items.map((i) =>
        i.product_id === productId ? { ...i, discount_pct: clampDiscountPct(pct) } : i
      ))
    );
  }

  function applyDiscountToAllCurrentItems(pct: number) {
    const clamped = clampDiscountPct(pct);
    setDiscountMode("pct");
    setCartDiscountLei(0);
    setCart((items) => syncSgr(items.map((i) => ({ ...i, discount_pct: clamped }))));
  }

  function applyCartDiscountLei(lei: number) {
    const clamped = clampDiscountLei(lei, cartGrossBefore(cart));
    setDiscountMode("lei");
    setCartDiscountLei(clamped);
    setCart((items) => syncSgr(items.map((i) => ({ ...i, discount_pct: 0 }))));
  }

  function switchDiscountMode(mode: "pct" | "lei") {
    if (mode === "pct") {
      setDiscountMode("pct");
      setCartDiscountLei(0);
    } else {
      applyCartDiscountLei(0);
    }
  }

  function openItemOptions(productId: string) {
    const item = cart.find((i) => i.product_id === productId);
    if (!item) return;
    setDiscountEditId(productId);
    setDiscountEditValue(item.discount_pct && item.discount_pct > 0 ? item.discount_pct : "");
  }

  /** Recalculates the SGR deposit line so its qty always equals sum of has_sgr product qtys */
  const syncSgr = useCallback((items: CartItem[]): CartItem[] => {
    if (!sgrEnabled || !sgrProduct) return items;
    const needed = items.reduce((sum, item) => {
      const prod = productById.get(item.product_id);
      return sum + (prod?.has_sgr ? item.quantity : 0);
    }, 0);
    const withoutSgr = items.filter((i) => i.product_id !== sgrProduct!.id);
    if (needed === 0) return withoutSgr;
    const sgrRate = Number(sgrProduct.vat_rate ?? 0);
    return [...withoutSgr, {
      product_id:           sgrProduct.id,
      product_name:         sgrProduct.name,
      quantity:             needed,
      unit_price:           Number(sgrProduct.sale_price),
      vat_rate:             sgrRate,
      fiscalnet_vat_group:  vatRateGroupMap[sgrRate] ?? null,
      discount_pct:         0,
    }];
  }, [productById, sgrEnabled, sgrProduct, vatRateGroupMap]);

  const addToCart = useCallback((productId: string) => {
    const p = productById.get(productId);
    if (!p) return;
    setCart((items) => {
      const ex = items.find((i) => i.product_id === p.id);
      const vatRate = Number(p.vat_rate ?? 0);
      const updated = ex
        ? items.map((i) => i.product_id === p.id ? { ...i, quantity: i.quantity + 1 } : i)
        : [...items, { product_id: p.id, product_name: p.name, quantity: 1, unit_price: Number(p.sale_price), vat_rate: vatRate, fiscalnet_vat_group: vatRateGroupMap[vatRate] ?? null, discount_pct: 0 }];
      return syncSgr(updated);
    });
  }, [productById, syncSgr, vatRateGroupMap]);

  const setQty = (id: string, qty: number) =>
    setCart((items) => {
      const updated = items.flatMap((i) => i.product_id === id ? qty <= 0 ? [] : [{ ...i, quantity: qty }] : [i]);
      return syncSgr(updated);
    });

  const chargeDisabled =
    !cart.length ||
    !paymentMethods.length ||
    salePending ||
    cashUnderPaid ||
    (features.splitPayments && activeSplitPayments.length > 0 && splitPaid + 0.0001 < totalDue);
  const cartItemCount = useMemo(() => cart.reduce((sum, item) => sum + item.quantity, 0), [cart]);
  const cashExactAmount = useMemo(() => Number(totalDue.toFixed(2)), [totalDue]);
  const displayedChangeDue = isCashSingle
    ? (typeof cashReceived === "number" && cashReceived > 0
        ? Number((cashReceived - totalDue).toFixed(2))
        : 0)
    : null;
  const fiscalActive = useFiscalNetActive(isRO, fiscalNet);

  async function syncQueuedEntry(entry: QueuedSale): Promise<boolean> {
    try {
      const syncPromise = completeSaleReturn(payloadToFormData(entry.payload));
      const timeoutPromise = new Promise<never>((_, reject) =>
        setTimeout(() => reject(new Error(t.saleSaveFailed)), 25_000)
      );
      const res = await Promise.race([syncPromise, timeoutPromise]);
      if (!res.ok || !res.transactionId) {
        // The server gave a definite answer (not a network/timeout exception), so retrying
        // the identical payload will fail again — mark it terminal so the 60s/reconnect
        // auto-sync stops hammering it. A human can still trigger a manual resend below.
        markOfflineSaleNeedsAttention(
          entry.id,
          !res.ok ? friendlySaleErrorFromCode(res.code, res.error, locale) : t.saleSaveFailed,
        );
        return false;
      }
      let fiscalDone = !res.fiscalApiPending;
      if (res.fiscalApiPending && fiscalActive && fiscalNet?.enabled && !claimFiscalPrint(res.transactionId)) {
        // Already sent from this browser (another tab or the online path) — do not print twice.
        fiscalDone = true;
      } else if (res.fiscalApiPending && fiscalActive && fiscalNet?.enabled) {
        try {
          const fnRes = await trackFiscalPrint(fiscalBrowserReceiptAndLog(fiscalNet, res.items, res.total, res.paymentType, {
            transactionId: res.transactionId,
            recordAttempt: recordFiscalAttempt,
            paymentCode: fiscalPaymentCodeFor(entry.payload.payment_method_id),
          }));
          if (fiscalActive && fnRes.filename && fnRes.content) {
            setLastFiscalTxt({ filename: fnRes.filename, content: fnRes.content });
          }
          fiscalDone = fnRes.ok;
          if (fnRes.ok) {
            captureClientEvent("receipt_issued", { transaction_id: res.transactionId, source: "fiscalnet_offline_sync" });
          }
        } catch {
          fiscalDone = false;
        }
      }
      if (fiscalDone) {
        removeOfflineSale(entry.id);
      } else {
        markOfflineSaleSynced(entry.id, res.transactionId);
      }
      scheduleTillRefresh();
      return true;
    } catch (err) {
      markOfflineSaleSyncFailed(
        entry.id,
        err instanceof Error ? err.message : t.saleSaveFailed,
      );
      return false;
    }
  }

  async function flushAllPending() {
    if (browserOffline || syncingOfflineRef.current) return;
    const pending = listPendingSync();
    if (!pending.length) {
      // Nothing to flush and we're confirmed online — that's a synced
      // moment worth recording for the connection indicator's last-sync time.
      setLastSyncedAt();
      setLastSyncedAtState(getLastSyncedAt());
      return;
    }
    syncingOfflineRef.current = true;
    setSyncingOffline(true);
    setSaleStatus({ ok: true, msg: t.offlineSyncing });
    const synced = await flushPendingSalesSequentially(browserOffline, pending, syncQueuedEntry);
    syncingOfflineRef.current = false;
    setSyncingOffline(false);
    setOfflineQueue(listOfflineQueue());
    if (synced > 0) {
      setSaleStatus({ ok: true, msg: t.offlineSyncDone(synced) });
      setLastSyncedAt();
      setLastSyncedAtState(getLastSyncedAt());
    } else {
      setSaleStatus(null);
    }
    setTimeout(() => setSaleStatus(null), 4000);
  }

  async function resendQueuedSale(id: string) {
    if (syncingOfflineRef.current) return;
    // Manual resend (unlike the automatic 60s/reconnect flush) is allowed for
    // needs_attention entries too — staff use it after fixing the underlying issue.
    const entry = listOfflineQueue().find(
      (q) => q.id === id && (q.status === "pending_sync" || q.status === "needs_attention"),
    );
    if (!entry) return;
    syncingOfflineRef.current = true;
    setSyncingOffline(true);
    await syncQueuedEntry(entry);
    syncingOfflineRef.current = false;
    setSyncingOffline(false);
    setOfflineQueue(listOfflineQueue());
  }

  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect -- async fn, setState runs after await, not synchronously in the effect body
    void flushAllPending();
    const timer = setInterval(() => { void flushAllPending(); }, 60_000);
    return () => {
      clearInterval(timer);
    };
  // eslint-disable-next-line react-hooks/exhaustive-deps -- flush uses stable sale/fiscal helpers
  }, [browserOffline, t.offlineSyncDone, t.offlineSyncing, fiscalActive, fiscalNet, locale]);

  useEffect(() => {
    // State changes occur after the server promise resolves; this is a tab refresh subscription.
    // eslint-disable-next-line react-hooks/set-state-in-effect
    void refreshPendingTabItems();
  }, [activeTab?.id]);

  const tabCheckoutTotal = tableTabMode
    ? Number((pendingTabSubtotal + totalDue).toFixed(2))
    : totalDue;
  const showTableOrderActions =
    tableTabMode && activeTab && checkoutStep === "order";
  const canSendTabOrder =
    showTableOrderActions &&
    activeTab.status === "open" &&
    cart.length > 0 &&
    !tableTabLocked;
  const canPayTabTotal =
    showTableOrderActions &&
    (pendingTabItems.length > 0 || cart.length > 0) &&
    (!tableTabLocked || canManage);

  const connectionStatus = computeConnectionStatus({
    browserOffline,
    syncing: syncingOffline,
    queuedCount: pendingSyncSales.length + pendingAttentionSales.length,
  });

  return (
    <div className="relative flex min-h-0 w-full flex-1 flex-col overflow-hidden bg-card">
      <PosConnectionIndicator
        t={t}
        locale={locale}
        state={connectionStatus.state}
        queuedCount={connectionStatus.queuedCount}
        lastSyncedAt={lastSyncedAt}
      />
      {features.tableService && activeTab && (
        <PosTableContextBar
          activeTab={activeTab}
          canManage={canManage}
          pendingSubtotal={pendingTabSubtotal}
          currency={currency}
        />
      )}
      <div className="relative grid min-h-0 w-full flex-1 grid-rows-[minmax(0,1fr)_auto] overflow-hidden lg:flex lg:flex-row">
      {/* Left: Products column — order step only */}
      {checkoutStep === "order" && (
      <div className="flex min-h-0 min-w-0 flex-1 flex-col overflow-hidden bg-background lg:min-h-0 lg:min-w-0">
        {/* Top bar: quick access + add product + new sale */}
        <div className="flex items-center gap-2 border-b border-border px-4 py-3 shrink-0">
          <Button
            type="button"
            variant="outline"
            className="h-11 px-3 shrink-0"
            onClick={() => setQuickAccessOpen(true)}
          >
            <LayoutGrid className="h-4 w-4" />
            <span className="hidden sm:inline">{t.quickAccess}</span>
          </Button>
          {canManage && (
            <Button
              type="button"
              variant="outline"
              className="h-11 px-3 shrink-0 border-brass/30 text-brass hover:bg-accent"
              onClick={() => setAddProductOpen(true)}
            >
              <Plus className="h-4 w-4" />
              <span className="hidden sm:inline">{t.addProduct}</span>
            </Button>
          )}
          {/* Everything Gate B moved out of the 4-item quick-access sheet
              (Customers, recent transactions, held orders, Z report) lives
              here instead — still one tap away, not crowding that sheet. */}
          <DropdownMenu>
            <DropdownMenuTrigger
              render={
                <Button type="button" variant="outline" className="h-11 px-3 shrink-0 relative">
                  <MoreHorizontal className="h-4 w-4" />
                  {heldSales.length > 0 && (
                    <span className="absolute -right-1 -top-1 flex h-4 min-w-4 items-center justify-center rounded-full bg-brass px-1 text-[10px] font-bold text-ink">
                      {heldSales.length}
                    </span>
                  )}
                </Button>
              }
            />
            <DropdownMenuContent align="start">
              <DropdownMenuItem onClick={() => setCustomersSheetOpen(true)}>
                <Users className="h-4 w-4" />
                {t.customers}
              </DropdownMenuItem>
              <DropdownMenuItem onClick={() => setOrdersSheetOpen(true)}>
                <ReceiptText className="h-4 w-4" />
                {t.ordersTransactions}
              </DropdownMenuItem>
              {heldSales.length > 0 && (
                <DropdownMenuItem onClick={() => setHeldOpen(true)}>
                  <ShoppingBag className="h-4 w-4" />
                  {`${t.heldOrders} (${heldSales.length})`}
                </DropdownMenuItem>
              )}
              {fiscalActive && (
                <>
                  <DropdownMenuSeparator />
                  <DropdownMenuItem
                    disabled={zReportDone || zReportPending}
                    onClick={() => setZReportOpen(true)}
                  >
                    <ReceiptText className="h-4 w-4" />
                    {zReportPending ? t.zReportProcessing : zReportDone ? t.zReportDone : t.zReport}
                  </DropdownMenuItem>
                </>
              )}
            </DropdownMenuContent>
          </DropdownMenu>
          <div className="flex-1" />
          <Button
            type="button"
            variant="outline"
            className="h-11 px-4 shrink-0"
            onClick={() => {
              setCart([]);
              setCheckoutStep("order");
              setLastCompletedSale(null);
              setSaleStatus(null);
            }}
          >
            {t.newSale}
          </Button>
        </div>
        {staleSessionOpenedAt && (
          <div role="alert" className="shrink-0 border-b border-attention/25 bg-attention/10 px-3 py-2 text-sm text-attention sm:px-4">
            <p className="font-medium">
              {`Casa este deschisă din ${new Intl.DateTimeFormat("ro-RO", { dateStyle: "long", timeZone: RO_TIME_ZONE }).format(new Date(staleSessionOpenedAt))}.`}
            </p>
            <p className="mt-0.5 text-xs">
              {canManage
                ? "Închideți casa zilei trecute înainte de vânzările de azi, ca totalul zilei să fie corect și raportul Z să poată fi făcut din nou."
                : "Rugați managerul să închidă casa zilei trecute înainte de vânzările de azi."}
            </p>
            {canManage && (
              <Button
                type="button"
                variant="outline"
                className="mt-2 h-10 gap-2 border-attention/30 bg-card text-attention"
                onClick={() => setCloseTillDialogOpen(true)}
              >
                <LockKeyhole className="h-4 w-4" />
                {t.closeTill}
              </Button>
            )}
          </div>
        )}
        {/* Products toolbar */}
        <div className="shrink-0 space-y-2 border-b border-border px-3 py-2 sm:px-4">
          {showCatalogOfflineBanner && (
            <p className="rounded-lg border border-amber-200 bg-amber-50 px-3 py-1.5 text-xs font-medium text-amber-900">
              {t.catalogOfflineMenu}
            </p>
          )}
          <div
            className="flex gap-1.5 overflow-x-auto overscroll-x-contain pb-0.5 [-ms-overflow-style:none] [scrollbar-width:none] [&::-webkit-scrollbar]:hidden"
            role="tablist"
            aria-label={t.allCategories}
          >
            <button
              type="button"
              role="tab"
              aria-selected={activeCategory === "all"}
              onClick={() => setActiveCategory("all")}
              className={cn(
                "shrink-0 rounded-full border px-3 py-1.5 text-xs font-semibold transition-colors sm:text-sm",
                activeCategory === "all"
                  ? "border-primary bg-primary text-primary-foreground"
                  : "border-border bg-card text-foreground hover:border-border",
              )}
            >
              {t.allCategories}
            </button>
            {visibleCategories.map((c) => (
              <button
                key={c.id}
                type="button"
                role="tab"
                aria-selected={activeCategory === c.id}
                onClick={() => setActiveCategory(c.id)}
                className={cn(
                  "flex shrink-0 items-center gap-1.5 rounded-full border px-3 py-1.5 text-xs font-semibold transition-colors sm:text-sm",
                  activeCategory === c.id
                    ? "border-brass bg-accent text-foreground"
                    : "border-border bg-card text-foreground hover:border-border",
                )}
              >
                {c.color ? (
                  <span
                    className="h-2 w-2 shrink-0 rounded-full"
                    style={{ backgroundColor: c.color }}
                    aria-hidden
                  />
                ) : null}
                {c.name}
              </button>
            ))}
          </div>
          <Input
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder={t.searchProducts}
            className="h-10 max-w-none"
            aria-label={t.searchProducts}
          />
        </div>
        {/* Scrollable product grid */}
        <div
          className="min-h-0 flex-1 overflow-y-auto overscroll-y-contain px-3 pb-6 pt-2 sm:px-4"
          style={{ WebkitOverflowScrolling: "touch" }}
          data-tour="pos-product"
        >
          <div className="grid grid-cols-2 gap-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-6">
          {filtered.map((p) => {
            const inCartQty = cartQtyByProductId.get(p.id) ?? 0;
            return (
              <ProductGridTile
                key={p.id}
                productId={p.id}
                name={p.name}
                imageUrl={p.image_url}
                placeholderType={p.placeholder_type}
                categoryName={p.pos_category?.name}
                categoryColor={p.pos_category?.color}
                tileMode={tileModeForProduct(categoryTileModes, p)}
                priceLabel={money(Number(p.sale_price))}
                inCartQty={inCartQty}
                selected={inCartQty > 0}
                onAdd={addToCart}
              />
            );
          })}
          {!filtered.length && (
            <div className="col-span-full rounded-xl border border-dashed p-8 text-center text-sm text-muted-foreground space-y-3">
              <p>{posProducts.length === 0 ? t.noProductsYet : t.noProductsMatch}</p>
              {canManage && posProducts.length === 0 && (
                <Button type="button" className="bg-primary text-primary-foreground hover:bg-primary/90" onClick={() => setAddProductOpen(true)}>
                  <Plus className="h-4 w-4" />
                  {t.addProduct}
                </Button>
              )}
            </div>
          )}
          </div>
        </div>
        <PosQuickAccessSheet
          open={quickAccessOpen}
          onOpenChange={setQuickAccessOpen}
          canManage={canManage}
          onRefund={() => setRefundDialogOpen(true)}
          onCashMovement={() => setTillDialogOpen(true)}
          onCloseTill={() => setCloseTillDialogOpen(true)}
          onHoldOrder={() => {
            const held = holdCurrentSale({ cart, customerName: selectedCustomer?.name });
            if (held) {
              setCart([]);
              setHeldSales(listHeldSales());
              setCheckoutStep("order");
            }
          }}
          cartHasItems={cart.length > 0}
        />
        {canManage && (
          <PosQuickAddProduct
            open={addProductOpen}
            onOpenChange={setAddProductOpen}
            categories={categories.map((c) => ({ id: c.id, name: c.name }))}
            defaultVatRate={defaultVatRate}
            currency={currency}
          />
        )}
        <Sheet open={customersSheetOpen} onOpenChange={setCustomersSheetOpen}>
          <SheetContent className="w-full sm:max-w-lg">
            <SheetHeader><SheetTitle>{t.customers}</SheetTitle></SheetHeader>
            <div className="space-y-4 overflow-y-auto px-4 pb-4">
              <Input value={customerSearch} onChange={(e) => setCustomerSearch(e.target.value)} placeholder={t.searchCustomer} aria-label={t.searchCustomer} />
              <div className="space-y-2">
                {shownCustomers.map((c) => (
                  <button
                    key={c.id}
                    type="button"
                    onClick={() => { setSelectedCustomer(c); setCustomersSheetOpen(false); }}
                    className="w-full rounded-lg border p-3 text-left hover:bg-secondary"
                  >
                    <p className="font-medium">{c.name}</p>
                    <p className="text-xs text-muted-foreground">{[c.phone, c.email].filter(Boolean).join(" · ") || t.noContact}</p>
                  </button>
                ))}
              </div>
              <form
                onSubmit={async (e) => {
                  e.preventDefault();
                  const form = e.currentTarget;
                  const result = await addCustomerFromPos(new FormData(form));
                  if (!result.ok) {
                    toast.error("Clientul nu a fost salvat. Încercați din nou.");
                    return;
                  }
                  form.reset();
                  router.refresh();
                }}
                className="space-y-3 rounded-lg border p-3"
              >
                <p className="text-sm font-medium">{t.quickAddCustomer}</p>
                <Input name="name" required placeholder={t.searchCustomer} />
                <Input name="phone" placeholder="Phone" />
                <Input name="email" type="email" placeholder="Email" />
                <Button type="submit" size="sm"><UserPlus className="h-4 w-4" />{t.addCustomer}</Button>
              </form>
            </div>
          </SheetContent>
        </Sheet>
        <Sheet open={ordersSheetOpen} onOpenChange={setOrdersSheetOpen}>
          <SheetContent className="w-full sm:max-w-2xl">
            <SheetHeader><SheetTitle>{t.ordersTransactions}</SheetTitle></SheetHeader>
            <div className="space-y-3 overflow-y-auto px-4 pb-4">
              <Input value={txSearch} onChange={(e) => setTxSearch(e.target.value)} placeholder={t.searchTransaction} aria-label={t.searchTransaction} />
              {shownTransactions.map((tx) => (
                <div key={tx.id} className="rounded-lg border p-3 text-sm">
                  <div className="flex items-center justify-between gap-3">
                    <strong>{tx.transaction_number}</strong>
                    <span className="font-medium">{money(Number(tx.total ?? 0))}</span>
                  </div>
                  {Number(tx.discount_total ?? 0) > 0 && (
                    <p className="text-xs text-brass font-medium mt-0.5">−{money(Number(tx.discount_total ?? 0))} discount</p>
                  )}
                  <p className="text-xs text-muted-foreground mt-0.5">{tx.customer_name || t.walkIn} · {tx.payment_methods?.name ? paymentTypeLabel(tx.payment_methods.type ?? "other", tx.payment_methods.name, locale) : t.paymentGeneric}</p>
                  <a className="text-brass hover:underline text-xs mt-2 inline-block" href={`/app/transactions/${tx.id}`}>{t.viewReceipt}</a>
                </div>
              ))}
            </div>
          </SheetContent>
        </Sheet>
        <RefundDialog recentTransactions={recentTransactions} currency={currency} open={refundDialogOpen} onOpenChange={setRefundDialogOpen} showTrigger={false} />
        <TillDialog
          sessionId={sessionId}
          fiscalNet={fiscalNet}
          fiscalActive={fiscalActive}
          isRO={isRO}
          currency={currency}
          orgName={orgName}
          userName={userName}
          open={tillDialogOpen}
          onOpenChange={setTillDialogOpen}
          showTrigger={false}
          onRecorded={(operation) => {
            setConfirmedCashOperations((current) => [operation, ...current]);
            scheduleTillRefresh();
          }}
        />
        <CloseTillDialog sessionId={sessionId} summary={liveSummary} fiscalNet={fiscalNet} currency={currency} orgName={orgName} userName={userName} open={closeTillDialogOpen} onOpenChange={setCloseTillDialogOpen} showTrigger={false} />
        {fiscalActive && (
          <Dialog open={zReportOpen} onOpenChange={setZReportOpen}>
            <DialogContent className="sm:max-w-sm">
              <DialogHeader><DialogTitle>{t.zReportConfirmTitle}</DialogTitle></DialogHeader>
              <p className="text-sm text-mid">{t.zReportConfirmBody}</p>
              {fiscalNet?.mockMode && (
                <p className="text-xs text-amber-700 bg-amber-50 rounded p-2">{t.zReportMockMode}</p>
              )}
              <DialogFooter>
                <DialogClose render={<Button type="button" variant="outline" />}>{t.cancel}</DialogClose>
                <Button type="button" className="bg-attention hover:bg-attention/90 text-paper" disabled={zReportPending} onClick={async () => {
                  setZReportPending(true);
                  setZReportOpen(false);
                  try {
                    const fd = new FormData();
                    if (sessionId) fd.set("session_id", sessionId);
                    const res = await (runZReport as unknown as (fd: FormData) => Promise<FiscalDownloadPayload>)(fd);
                    if (res.status === "browser_api_pending" && fiscalActive && fiscalNet?.enabled) {
                      const fnRes = await fiscalBrowserZReport(fiscalNet);
                      if (fnRes.ok) captureClientEvent("raport_z_generated", { source: "fiscalnet_browser" });
                      setZReportDone(true);
                      setSaleStatus({ ok: fnRes.ok, msg: fnRes.ok ? t.zReportSent(fnRes.message) : `FiscalNet: ${fnRes.message}` });
                      // The Z report ends the fiscal day; the app's till session must be closed too,
                      // or the next day's sales join this session and its Z item stays disabled.
                      if (fnRes.ok && canManage) setCloseTillDialogOpen(true);
                    } else {
                      const downloaded = res.ok && fiscalActive ? await downloadFiscalPayload(res, "z_report", fiscalActive) : false;
                      if (fiscalActive && res.filename && res.content) setLastFiscalTxt({ filename: res.filename, content: res.content });
                      if (res.ok) setZReportDone(true);
                      if (res.ok) captureClientEvent("raport_z_generated", { source: "fiscalnet_file_or_mock" });
                      if (res.ok && canManage) setCloseTillDialogOpen(true);
                      setSaleStatus({ ok: res.ok, msg: downloaded ? t.zReportDownloaded : res.message });
                    }
                    setTimeout(() => setSaleStatus(null), 4000);
                  } catch (e) {
                    setSaleStatus({ ok: false, msg: e instanceof Error ? e.message : t.zReportError });
                    setTimeout(() => setSaleStatus(null), 4000);
                  } finally {
                    setZReportPending(false);
                  }
                }}>{t.zReportConfirmBtn}</Button>
              </DialogFooter>
            </DialogContent>
          </Dialog>
        )}
      </div>
      )}

      {/* Cart / payment / complete */}
      <form onSubmit={(e) => {
        e.preventDefault();
        if (!checkoutCart.length || checkoutStep !== "payment" || salePending || submittingRef.current) return;
        if (browserOffline) {
          queueCurrentSale(checkoutCart, checkoutTotalDue);
          return;
        }
        submittingRef.current = true;
        const fd = buildSaleFormData(checkoutCart, checkoutTotalDue);
        const amountLabel = money(checkoutTotalDue);
        const cartSnapshot = checkoutCart;

        setLastFiscalTxt(null);
        setLastCompletedSale(null);
        setSaleStatus(null);
        setSalePending(true);
        void persistSaleInBackground(fd, cartSnapshot, amountLabel).finally(() => {
          submittingRef.current = false;
        });
      }} className={cn(
        "flex min-h-0 flex-col bg-card",
        focusedCheckout
          ? "fixed inset-0 z-[60] flex flex-col bg-card"
          : tableTabMode
            ? "w-full max-h-[min(58vh,34rem)] shrink-0 border-t border-border sm:max-h-[min(62vh,36rem)]"
            : "w-full max-h-[min(48vh,28rem)] shrink-0 border-t border-border sm:max-h-[min(52vh,32rem)]",
        !focusedCheckout && "lg:min-h-0 lg:max-h-none lg:w-[400px] lg:shrink-0 lg:overflow-hidden lg:border-t-0 lg:border-l lg:border-border",
      )} data-tour="pos-cart">
        {!focusedCheckout && (
        <PosOfflineBar
          t={t}
          browserOffline={browserOffline}
          pendingSync={pendingSyncSales}
          pendingFiscal={pendingFiscalSales}
          needsAttention={pendingAttentionSales}
          syncing={syncingOffline}
          onQueueChange={() => setOfflineQueue(listOfflineQueue())}
          onSyncAll={() => void flushAllPending()}
          onResend={(id) => void resendQueuedSale(id)}
          onDismiss={(id) => { removeOfflineSale(id); setOfflineQueue(listOfflineQueue()); }}
        />
        )}
        {fiscalAlert && (
          <div role="alert" className="shrink-0 border-b border-attention/30 bg-attention/10 px-3 py-2.5 text-sm text-attention sm:px-4">
            <p className="font-semibold">
              {fiscalAlert.kind === "failed"
                ? `Bonul fiscal pentru ${fiscalAlert.amountLabel} NU a fost confirmat de casa de marcat.`
                : `FiscalNet a primit bonul pentru ${fiscalAlert.amountLabel}, dar nu a confirmat că a fost emis.`}
            </p>
            <p className="mt-0.5">
              Vânzarea este salvată. Verificați pe casa de marcat dacă bonul a ieșit înainte de a-l emite din nou.
              {fiscalAlert.kind === "failed" && fiscalAlert.detail ? ` Motiv: ${fiscalAlert.detail}` : ""}
            </p>
            <button type="button" onClick={() => setFiscalAlert(null)} className="mt-1.5 text-sm font-semibold underline underline-offset-2">
              Am verificat
            </button>
          </div>
        )}
        <div className={cn(
          "flex min-h-0 flex-1 flex-col overflow-hidden",
          focusedCheckout && checkoutStep === "complete" && "w-full items-center justify-center px-4",
          focusedCheckout && checkoutStep === "payment" && "h-full w-full px-3 sm:px-4",
        )}>
        {checkoutStep === "complete" && lastCompletedSale ? (
          <div className="flex w-full max-w-sm flex-col items-center justify-center py-8 sm:py-10">
            <div className="w-full text-center">
              <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-full bg-reconciled/15 text-reconciled">
                <Check className="h-8 w-8" strokeWidth={2.5} aria-hidden />
              </div>
              <p className="mt-4 text-sm font-medium text-muted-foreground">{t.saleComplete}</p>
              <p className="mt-1 text-4xl font-bold tabular-nums text-foreground">{lastCompletedSale.amountLabel}</p>
              {fiscalActive && fiscalNet?.mockMode && lastCompletedSale.status === "saved" && (
                <p className="mx-auto mt-3 max-w-xs rounded-lg bg-amber-50 px-3 py-2 text-sm font-medium text-amber-800">{t.saleTestMode}</p>
              )}
              {showActivationCelebrate && lastCompletedSale.status === "saved" && (
                <div className="mx-auto mt-4 max-w-xs rounded-xl border border-reconciled/25 bg-reconciled/10 px-4 py-3 text-sm text-reconciled">
                  <p>{t.firstSaleCelebrate}</p>
                  {/* During onboarding, the primary button below already
                      routes through the result screen — no second, competing
                      exit straight to the dashboard that would skip it. */}
                  {!redirectAfterSaleTo && (
                    <Link
                      href="/app"
                      className="mt-2 inline-flex items-center text-sm font-semibold text-reconciled hover:text-reconciled/80"
                    >
                      {t.viewDashboard} →
                    </Link>
                  )}
                </div>
              )}
              {features.tableService && activeTab && (
                <p className="mt-2 text-sm font-medium text-foreground">Masa {activeTab.tableName}</p>
              )}
              {lastCompletedSale.status === "saving" && (
                <p className="mt-2 text-sm font-medium text-muted-foreground">{t.saleSaving}</p>
              )}
              {lastCompletedSale.status === "queued" && (
                <p className="mt-2 text-sm font-medium text-amber-700">{t.offlineQueued}</p>
              )}
              {lastCompletedSale.status === "failed" && (
                <div className="mt-3 space-y-2">
                  <p className="text-sm font-medium text-attention">
                    {lastCompletedSale.errorMsg ?? t.saleSaveFailed}
                  </p>
                  {lastCompletedSale.retryPayload && (
                    <Button
                      type="button"
                      variant="outline"
                      className="h-10 border-attention/30 text-attention"
                      onClick={() =>
                        void retryFailedSale(lastCompletedSale.retryPayload!, lastCompletedSale.amountLabel)
                      }
                    >
                      {t.saleRetry}
                    </Button>
                  )}
                </div>
              )}
              <div className="mt-8 grid grid-cols-2 gap-2">
                <Button
                  type="button"
                  className="h-12 bg-primary text-primary-foreground hover:bg-primary/90"
                  onClick={() => {
                    if (features.tableService && activeTab && tabPaymentCompleted) {
                      router.push("/app/pos");
                      return;
                    }
                    if (features.tableService && activeTab && !tabPaymentCompleted) {
                      setCheckoutStep("order");
                      setPaymentCartSnapshot(null);
                      setLastCompletedSale(null);
                      setSaleStatus(null);
                      setLastFiscalTxt(null);
                      setTabPaymentCompleted(false);
                      void refreshPendingTabItems();
                      return;
                    }
                    if (redirectAfterSaleTo) {
                      void markFirstSaleDoneForOnboarding()
                        .then((result) => {
                          // A failed step save would bounce the owner back here from the next
                          // screen, so stay and say so instead of redirecting into a loop.
                          if (result && "error" in result) {
                            toast.error(result.error);
                            return;
                          }
                          router.push(redirectAfterSaleTo);
                        })
                        .catch(() => toast.error("Pasul nu s-a salvat. Încercați din nou."));
                      return;
                    }
                    setCheckoutStep("order");
                    setPaymentCartSnapshot(null);
                    setLastCompletedSale(null);
                    setSaleStatus(null);
                    setLastFiscalTxt(null);
                  }}
                >
                  {features.tableService && activeTab && !tabPaymentCompleted
                    ? "Comandă nouă"
                    : features.tableService && activeTab
                      ? "Înapoi la sală"
                      : redirectAfterSaleTo
                        ? "Vezi rezultatul →"
                        : t.newSaleAfter}
                </Button>
                {features.tableService && activeTab && !tabPaymentCompleted && (
                  <Button
                    type="button"
                    variant="outline"
                    className="h-12"
                    onClick={() => router.push("/app/pos")}
                  >
                    Înapoi la sală
                  </Button>
                )}
                {(!features.tableService || !activeTab || tabPaymentCompleted) && (
                <Button
                  type="button"
                  variant="outline"
                  className="h-12"
                  disabled={!lastCompletedSale.transactionId}
                  render={
                    lastCompletedSale.transactionId ? (
                      <a href={`/app/transactions/${lastCompletedSale.transactionId}`} />
                    ) : undefined
                  }
                >
                  {lastCompletedSale.transactionId ? t.viewReceiptAfter : t.receiptPending}
                </Button>
                )}
              </div>
              {fiscalActive && lastFiscalTxt && (
                <button
                  type="button"
                  className="mt-4 text-sm font-medium text-brass hover:text-foreground"
                  onClick={() => downloadFiscalNetTxt(lastFiscalTxt.filename, lastFiscalTxt.content)}
                >
                  {t.printReceipt}
                </button>
              )}
            </div>
          </div>
        ) : checkoutStep === "payment" ? (
          <div className="mx-auto flex h-full min-h-0 w-full max-w-md flex-col">
            {features.splitPayments && activeSplitPayments.length > 0 && (
              <button
                type="button"
                onClick={() => setSplitOpen(true)}
                className={`mx-3 mb-2 mt-2 w-[calc(100%-1.5rem)] rounded-xl border px-3 py-2.5 text-left text-sm transition-colors sm:mx-0 sm:w-full ${splitRemaining > 0.01 ? "border-amber-300 bg-amber-50 text-amber-800" : "border-reconciled/30 bg-reconciled/10 text-reconciled"}`}
              >
                <span className="font-semibold">{t.splitPayment}</span>
                {" · "}{t.splitPaid(money(splitPaid))}
                {splitRemaining > 0.01 ? ` · ${t.splitRemaining(money(splitRemaining))}` : ` · ${t.splitFullyPaid}`}
              </button>
            )}
            <PosPaymentPanel
              t={t}
              locale={locale}
              money={money}
              currency={currency}
              intlLocale={posIntlLocale(locale)}
              totalDue={totalDue}
              paymentMethods={paymentMethods}
              paymentMethodId={paymentMethodId}
              onSelectMethod={(id, isCash) => {
                setPaymentMethodId(id);
                if (!isCash) {
                  setCashReceived("");
                } else if (cashReceived === "" || cashReceived === 0) {
                  setCashReceived(cashExactAmount);
                }
              }}
              cashExactAmount={cashExactAmount}
              cashReceived={cashReceived}
              setCashReceived={setCashReceived}
              cashUnderPaid={cashUnderPaid}
              displayedChangeDue={displayedChangeDue}
              chargeDisabled={Boolean(chargeDisabled)}
              salePending={salePending}
              saleError={saleStatus && !saleStatus.ok ? saleStatus.msg : null}
              onBack={() => {
                if (salePending) return;
                clearCartBackupFromStorage();
                setPaymentCartSnapshot(null);
                setSaleStatus(null);
                setLastCompletedSale(null);
                setCheckoutStep("order");
              }}
              onSplit={features.splitPayments ? () => setSplitOpen(true) : undefined}
              showSplitLink={features.splitPayments && activeSplitPayments.length === 0}
              chargeRef={chargeRef}
              isOffline={browserOffline}
            />
          </div>
        ) : (
        <>
        <div className="flex shrink-0 items-center justify-between gap-2 border-b border-border px-3 py-2.5 sm:px-4">
          <span className="text-sm font-semibold text-foreground">{t.currentSale(cartItemCount)}</span>
          <div className="flex min-w-0 items-center gap-2 sm:gap-3">
            <button
              type="button"
              onClick={() => setCustomersSheetOpen(true)}
              className={cn(
                "flex max-w-[9rem] items-center gap-1 truncate rounded-full text-xs font-medium sm:max-w-[12rem] sm:text-sm",
                !selectedCustomer && features.loyalty
                  ? "border border-amber-200 bg-amber-50 px-2.5 py-1 text-amber-800 hover:bg-amber-100"
                  : "text-brass hover:text-foreground",
              )}
            >
              {!selectedCustomer && features.loyalty ? (
                <Gift className="h-3.5 w-3.5 shrink-0" aria-hidden />
              ) : (
                <UserPlus className="h-3.5 w-3.5 shrink-0" aria-hidden />
              )}
              <span className="truncate">{selectedCustomer ? selectedCustomer.name : t.addCustomerBtn}</span>
            </button>
          {cart.length > 0 && (
              <button type="button" onClick={() => setCart([])} className="shrink-0 text-xs text-muted-foreground hover:text-attention">{t.clearAll}</button>
          )}
          </div>
        </div>
        {checkoutStep === "order" && (
        <div className="min-h-0 flex-1 space-y-2 overflow-y-auto px-3 py-2 sm:px-4" style={{WebkitOverflowScrolling: "touch"}}>
          {cart.map((item) => {
            const linePct = item.discount_pct ?? 0;
            const lineTotal = lineGrossAfter(item);
            const lineList = lineGrossBefore(item);
            return (
            <div key={item.product_id} className="border-b border-border bg-card py-3">
              <button type="button" onClick={() => openItemOptions(item.product_id)} className="mb-2 w-full text-left">
                <p className="line-clamp-2 break-words text-sm font-semibold leading-snug text-foreground sm:text-base">{item.product_name}</p>
                {linePct > 0 && (
                  <span className="mt-1 inline-flex rounded-md bg-accent px-1.5 py-0.5 text-[10px] font-semibold text-brass">{t.discountBadge(linePct)}</span>
                )}
              </button>
              <div className="flex items-center gap-2">
              {/* 44px is the minimum comfortable touch target (Apple HIG / Material) —
                  these were 36-40px, undersized for a tablet mounted at the counter and
                  tapped under time pressure; PostHog measured 162 rage-clicks here. */}
              <div className="flex shrink-0 items-center gap-1 rounded-lg border border-border bg-secondary/80 p-0.5">
                <button type="button" onClick={(e) => { e.stopPropagation(); setQty(item.product_id, item.quantity - 1); }} aria-label={t.decreaseQty} className="flex h-11 w-11 items-center justify-center rounded-md text-base font-bold text-mid hover:bg-card focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brass/40">−</button>
                <span className="w-7 text-center text-sm font-bold tabular-nums">{item.quantity}</span>
                <button type="button" onClick={(e) => { e.stopPropagation(); setQty(item.product_id, item.quantity + 1); }} aria-label={t.increaseQty} className="flex h-11 w-11 items-center justify-center rounded-md text-base font-bold text-mid hover:bg-card focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brass/40">+</button>
              </div>
              <div className="ml-auto shrink-0 text-right">
                {linePct > 0 && <p className="text-[10px] text-muted-foreground line-through tabular-nums">{money(lineList)}</p>}
                <p className="text-sm font-bold tabular-nums text-foreground sm:text-base">{money(lineTotal)}</p>
              </div>
              <button type="button" onClick={(e) => { e.stopPropagation(); setQty(item.product_id, 0); }} aria-label={t.removeItem} className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg text-muted-foreground hover:bg-attention/10 hover:text-attention focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-attention/30">×</button>
              </div>
            </div>
          );})}
          {!cart.length && <p className="py-8 text-center text-sm text-muted-foreground sm:py-10">{t.tapToAdd}</p>}
        </div>
        )}
        <div className="shrink-0 space-y-3 border-t border-border bg-card px-3 pt-3 pb-3 shadow-[0_-6px_16px_rgba(15,23,42,0.06)] sm:px-4 sm:pb-4 lg:shadow-none">
              {features.loyalty && selectedCustomer && loyaltyStatus?.enabled && (() => {
                const rewardReady = loyaltyStatus.rewardReady && !loyaltyRewardApplied;
                const progressPct = Math.min(100, (loyaltyStatus.stamps / loyaltyStatus.required) * 100);
                return (
                  <div className={cn(
                    "rounded-xl border p-3",
                    rewardReady || loyaltyRewardApplied ? "border-amber-200 bg-amber-50/50" : "border-border bg-secondary/40"
                  )}>
                    <div className="flex items-center justify-between gap-3">
                      <span className="flex items-center gap-1.5 text-sm font-semibold text-foreground">
                        <Gift className="h-4 w-4 text-amber-600" />
                        {t.loyaltyPanelTitle}
                      </span>
                      {loyaltyRewardApplied ? (
                        <button
                          type="button"
                          title={t.loyaltyRewardUndo}
                          onClick={() => {
                            if (loyaltyStatus.rewardType === "discount") setCartDiscountLei(0);
                            setLoyaltyRewardAppliedForCustomerId(null);
                          }}
                          className="shrink-0 rounded-full bg-reconciled/15 px-2.5 py-1 text-xs font-semibold text-reconciled hover:bg-reconciled/25"
                        >
                          ✓ {loyaltyStatus.rewardType === "free_item" ? t.loyaltyFreeItemHint : t.loyaltyRewardApplied}
                        </button>
                      ) : rewardReady ? (
                        <button
                          type="button"
                          title={loyaltyStatus.rewardType === "free_item" ? t.loyaltyFreeItemHint : undefined}
                          onClick={() => {
                            if (loyaltyStatus.rewardType === "discount" && loyaltyStatus.rewardDiscountLei) {
                              setDiscountMode("lei");
                              setCartDiscountLei(loyaltyStatus.rewardDiscountLei);
                              // Server ignores discount_lei entirely if any line still carries a
                              // leftover discount_pct (see buildPosItemCalcs' hasPctDiscount check
                              // in kitchenops.ts) — must clear per-line discounts here too, same as
                              // the existing manual applyCartDiscountLei path already does.
                              setCart((items) => syncSgr(items.map((i) => ({ ...i, discount_pct: 0 }))));
                            }
                            if (selectedCustomer?.id) setLoyaltyRewardAppliedForCustomerId(selectedCustomer.id);
                          }}
                          className="shrink-0 rounded-full bg-amber-500 px-3 py-1 text-xs font-semibold text-white hover:bg-amber-600"
                        >
                          🎁 {loyaltyStatus.rewardDescription || t.loyaltyRewardReady}
                        </button>
                      ) : (
                        <span className="shrink-0 text-xs font-semibold tabular-nums text-mid">
                          {loyaltyStatus.stamps}/{loyaltyStatus.required}
                        </span>
                      )}
                    </div>
                    {!loyaltyRewardApplied && !rewardReady && (
                      <div className="mt-2 h-1.5 w-full overflow-hidden rounded-full bg-secondary">
                        <div className="h-full rounded-full bg-amber-400 transition-all" style={{ width: `${progressPct}%` }} />
                      </div>
                    )}
                  </div>
                );
              })()}
              {cart.length > 0 && (() => {
                const loyaltyDiscountActive = loyaltyRewardApplied && discountMode === "lei" && loyaltyStatus?.enabled === true && loyaltyStatus.rewardType === "discount";
                return (
                <div className={cn(
                  "rounded-xl border p-3",
                  loyaltyDiscountActive ? "border-amber-200 bg-amber-50/40" : "border-brass/25 bg-accent/30"
                )}>
                  <div className="mb-2.5 flex items-center justify-between gap-3">
                    <span className="flex items-center gap-1.5 text-sm font-semibold text-foreground">
                      <Percent className="h-4 w-4 text-muted-foreground" />
                      {t.discount}
                      {loyaltyDiscountActive && (
                        <span className="rounded-full bg-amber-100 px-1.5 py-0.5 text-[10px] font-semibold text-amber-800">
                          🎁 {t.loyaltyRewardApplied}
                        </span>
                      )}
                    </span>
                    {discountAmount > 0 && (
                      <span className={cn("text-sm font-bold tabular-nums", loyaltyDiscountActive ? "text-amber-700" : "text-brass")}>−{money(discountAmount)}</span>
                    )}
                  </div>
                  <div className="mb-2 flex gap-1 rounded-lg bg-secondary p-0.5">
                    <button
                      type="button"
                      onClick={() => switchDiscountMode("pct")}
                      className={cn(
                        "flex-1 rounded-md px-2 py-1.5 text-xs font-semibold transition-colors",
                        discountMode === "pct" ? "bg-card text-foreground shadow-sm" : "text-muted-foreground hover:text-foreground"
                      )}
                    >
                      {t.discountModePct}
                    </button>
                    <button
                      type="button"
                      onClick={() => switchDiscountMode("lei")}
                      className={cn(
                        "flex-1 rounded-md px-2 py-1.5 text-xs font-semibold transition-colors",
                        discountMode === "lei" ? "bg-card text-foreground shadow-sm" : "text-muted-foreground hover:text-foreground"
                      )}
                    >
                      {t.discountModeLei}
                    </button>
                  </div>
                  {discountMode === "pct" ? (
                    <div className="flex items-center gap-2">
                      <Input
                        type="number"
                        min="0"
                        max="100"
                        step="1"
                        value={uniformCartDiscount === null ? "" : uniformCartDiscount || ""}
                        onChange={(e) => applyDiscountToAllCurrentItems(Number(e.target.value) || 0)}
                        placeholder="0"
                        aria-label={t.discountPctAria}
                        className="h-11 flex-1 text-center text-lg font-bold tabular-nums"
                      />
                      <span className="w-6 shrink-0 text-sm font-semibold text-muted-foreground">%</span>
                    </div>
                  ) : (
                    <div>
                      <div className="flex items-center gap-2">
                        <Input
                          type="number"
                          min="0"
                          step="0.01"
                          value={cartDiscountLei > 0 ? cartDiscountLei : ""}
                          onChange={(e) => applyCartDiscountLei(Number(e.target.value) || 0)}
                          placeholder="0"
                          aria-label={t.discountLeiAria}
                          className="h-11 flex-1 text-center text-lg font-bold tabular-nums"
                        />
                        <span className="w-10 shrink-0 text-right text-sm font-semibold text-muted-foreground">lei</span>
                      </div>
                      {cartDiscountLei > discountAmount && (
                        <p className="mt-1.5 text-xs text-muted-foreground">{t.discountCappedNote(money(discountAmount))}</p>
                      )}
                    </div>
                  )}
                </div>
                );
              })()}
              {cart.length > 0 && (
                <div className="space-y-2">
                <button
                  type="button"
                  onClick={() => setOptionsOpen((v) => !v)}
                  className="flex w-full items-center justify-between rounded-xl border border-border bg-secondary/50 px-3.5 py-2.5 text-sm font-medium text-foreground transition-colors hover:bg-secondary"
                >
                  <span>{t.moreOptions}</span>
                  <ChevronDown className={`h-4 w-4 shrink-0 text-muted-foreground transition-transform duration-200 ${optionsOpen ? "rotate-180" : ""}`} />
                </button>
              {optionsOpen && (
                <div className="space-y-3 rounded-xl border border-border bg-secondary/70 p-3">
                  {(features.kitchenDisplay || features.restaurantOrderFlow || features.tips || features.splitPayments) && (
                    <div className="grid grid-cols-2 gap-2 sm:grid-cols-3">
                    {(features.kitchenDisplay || features.restaurantOrderFlow) && (
                      <button type="button" onClick={() => setNotesOpen(true)}
                        className={`flex min-h-[3.5rem] flex-col justify-center rounded-xl border px-3 py-2.5 text-left transition-colors ${(kitchenNote || customerNote) ? "border-brass/40 bg-accent" : "border-border bg-card hover:border-border hover:bg-card"}`}>
                        <span className="flex items-center gap-1.5 text-xs font-semibold text-foreground">
                          <StickyNote className="h-3.5 w-3.5 shrink-0 text-muted-foreground" />
                          {t.notes}
                        </span>
                        {(kitchenNote || customerNote) && <span className="mt-1 text-[11px] font-medium text-brass">●</span>}
                      </button>
                    )}
                    {features.tips && (
                      <button type="button" onClick={() => setTipOpen(true)}
                        className={`flex min-h-[3.5rem] flex-col justify-center rounded-xl border px-3 py-2.5 text-left transition-colors ${safeTipAmount > 0 ? "border-reconciled/30 bg-reconciled/10" : "border-border bg-card hover:border-border hover:bg-card"}`}>
                        <span className="flex items-center gap-1.5 text-xs font-semibold text-foreground">
                          <Banknote className="h-3.5 w-3.5 shrink-0 text-muted-foreground" />
                          {t.tip}
                        </span>
                        {safeTipAmount > 0
                          ? <span className="mt-1 text-sm font-bold tabular-nums text-reconciled">{money(safeTipAmount)}</span>
                          : <span className="mt-1 text-[11px] text-muted-foreground">{t.addTip}</span>}
                      </button>
                    )}
                    {features.splitPayments && (
                      <button type="button" onClick={() => setSplitOpen(true)}
                        className={`flex min-h-[3.5rem] flex-col justify-center rounded-xl border px-3 py-2.5 text-left transition-colors ${activeSplitPayments.length > 0 ? "border-brass/30 bg-accent" : "border-border bg-card hover:border-border hover:bg-card"}`}>
                        <span className="flex items-center gap-1.5 text-xs font-semibold text-foreground">
                          <Zap className="h-3.5 w-3.5 shrink-0 text-muted-foreground" />
                          {t.splitPayment}
                        </span>
                        {activeSplitPayments.length > 0
                          ? <span className="mt-1 text-sm font-bold tabular-nums text-brass">{activeSplitPayments.length}×</span>
                          : <span className="mt-1 text-[11px] text-muted-foreground">{t.splitAmount}</span>}
                      </button>
                    )}
                    </div>
                  )}
                </div>
              )}
                </div>
              )}
              <div className="space-y-1.5 rounded-xl bg-secondary px-3.5 py-3">
              {showTableOrderActions && pendingTabSubtotal > 0 && (
                <div className="flex justify-between text-xs text-mid pb-1 border-b border-border/80">
                  <span>Deja pe masă</span>
                  <span className="font-semibold tabular-nums">{money(pendingTabSubtotal)}</span>
                </div>
              )}
              {discountAmount > 0 && <div className="flex justify-between text-xs text-muted-foreground"><span>{t.subtotal}</span><span className="tabular-nums">{money(grossTotal)}</span></div>}
              {discountAmount > 0 && <div className="flex justify-between text-xs text-brass"><span>{t.discount}</span><span className="font-medium tabular-nums">−{money(discountAmount)}</span></div>}
              {safeTipAmount > 0 && <div className="flex justify-between text-xs text-reconciled"><span>{t.tip}</span><span className="font-medium tabular-nums">{money(safeTipAmount)}</span></div>}
              <div className="flex items-baseline justify-between pt-1">
                <span className="text-sm font-semibold text-foreground sm:text-base">
                  {showTableOrderActions ? "Total de încasat" : t.total}
                </span>
                <span className="font-mono text-[34px] font-bold tracking-tight tabular-nums text-foreground">
                  {money(showTableOrderActions ? tabCheckoutTotal : totalDue)}
                </span>
              </div>
              </div>
              {orderSentMessage && showTableOrderActions && (
                <p className="text-xs font-medium text-reconciled text-center">{orderSentMessage}</p>
              )}
              {tableTabLocked && (
                <p className="text-sm text-foreground bg-accent border border-brass/30 rounded-lg px-3 py-2">
                  Masa este blocată — nota de plată a fost solicitată. Doar un manager poate încasa.
                </p>
              )}
              {showTableOrderActions ? (
                <div className="space-y-2">
                  <div className={`grid gap-2 ${activeTab!.status === "open" ? "grid-cols-2" : "grid-cols-1"}`}>
                    {activeTab!.status === "open" && (
                      <Button
                        type="button"
                        disabled={!canSendTabOrder || sendOrderPending}
                        className="h-12 w-full rounded-xl bg-reconciled text-sm font-bold text-paper hover:bg-reconciled/90 disabled:opacity-50 sm:text-base"
                        onClick={() => void handleSendTabOrder()}
                      >
                        {sendOrderPending ? "…" : "Trimite"}
                      </Button>
                    )}
                    <Button
                      type="button"
                      disabled={!canPayTabTotal || !paymentMethods.length || sendOrderPending}
                      data-tour="pos-charge"
                      className="h-12 w-full rounded-xl bg-brass text-sm font-bold text-ink  disabled:opacity-50 sm:text-base"
                      onClick={startTabCheckout}
                    >
                      {!paymentMethods.length
                        ? t.setupPaymentMethods
                        : "Încasează"}
                    </Button>
                  </div>
                  <PreBillPrintButton
                    tabId={activeTab!.id}
                    currency={currency}
                    requestBillFirst={activeTab!.status === "open"}
                    compact
                    disabled={tableTabLocked && !canManage}
                  />
                </div>
              ) : (
              <div className={features.tableService && activeTab ? "grid grid-cols-1 gap-2 sm:grid-cols-[minmax(0,38%)_1fr]" : ""}>
                {features.tableService && activeTab && (
                  <PreBillPrintButton
                    tabId={activeTab.id}
                    currency={currency}
                    requestBillFirst={activeTab.status === "open"}
                    compact
                    disabled={tableTabLocked && !canManage}
                  />
                )}
                <div className="grid grid-cols-1 gap-2.5">
                <Button
                  type="button"
                  disabled={!cart.length || !paymentMethods.length || tableTabLocked}
                  data-tour="pos-charge"
                  className="h-16 w-full rounded-[10px] bg-primary text-lg font-bold text-primary-foreground hover:bg-primary/90 disabled:opacity-40"
                  onClick={() => {
                    // One "Plată" entry point: the cashier picks Numerar/Card on
                    // the payment step. Default method and cash pre-fill match
                    // what tapping that method's tile used to do.
                    const primary = selectPrimaryPaymentMethods(paymentMethods);
                    const defaultId = pickDefaultPaymentId(primary);
                    const method = primary.find((m) => m.id === defaultId);
                    if (!method) return;
                    setPaymentMethodId(method.id);
                    setCashReceived(method.type === "cash" ? cashExactAmount : "");
                    setPaymentCartSnapshot(normalizeCartLines(cart, txDiscountPct));
                    setCheckoutStep("payment");
                  }}
                >
                  {t.payButton}
                </Button>
                {!paymentMethods.length && <p className="text-center text-sm text-amber-800">{t.setupPaymentMethods}</p>}
                </div>
              </div>
              )}
        </div>
        </>
        )}
        </div>

          <input type="hidden" name="customer_name" value={selectedCustomer?.name ?? ""} />
          <input type="hidden" name="payment_method_id" value={paymentMethodId} />
          <input type="hidden" name="cash_received" value={isCashSingle && typeof cashReceived === "number" && cashReceived > 0 ? cashReceived.toFixed(2) : ""} />
          <input type="hidden" name="change_due" value={isCashSingle && typeof cashReceived === "number" && cashReceived > 0 && !cashUnderPaid ? Math.max(0, displayedChangeDue ?? 0).toFixed(2) : ""} />
          <input type="hidden" name="cart_json" value={JSON.stringify(cart)} />
          <input type="hidden" name="session_id" value={sessionId ?? ""} />
          <input type="hidden" name="payment_type" value={selectedPaymentType} />
          <input type="hidden" name="discount_pct" value={discountMode === "lei" ? 0 : txDiscountPct} />
          <input type="hidden" name="discount_lei" value={discountMode === "lei" && cartDiscountLei > 0 ? cartDiscountLei : 0} />
          <input type="hidden" name="tip_amount" value={safeTipAmount} />
          <input type="hidden" name="order_type" value={features.orderTypes ? orderType : ""} />
          <input type="hidden" name="table_label" value={features.tableService ? tableLabel : ""} />
          {features.tableService && activeTab?.id && (
            <input type="hidden" name="table_tab_id" value={activeTab.id} />
          )}
          <input type="hidden" name="kitchen_note" value={(features.kitchenDisplay || features.restaurantOrderFlow) ? kitchenNote : ""} />
          <input type="hidden" name="customer_note" value={features.restaurantOrderFlow ? customerNote : ""} />

          {/* ── Notes modal ── */}
          <Dialog open={notesOpen} onOpenChange={setNotesOpen}>
            <DialogContent className="sm:max-w-sm">
              <DialogHeader><DialogTitle>{t.orderNotes}</DialogTitle></DialogHeader>
              <div className="space-y-3">
                {(features.kitchenDisplay || features.restaurantOrderFlow) && (
                  <div>
                    <label className="mb-1 block text-xs font-semibold text-mid">{t.kitchenNote}</label>
                    <textarea
                      value={kitchenNote}
                      onChange={(e) => setKitchenNote(e.target.value)}
                      placeholder={t.kitchenNotePlaceholder}
                      rows={2}
                      className="w-full rounded-lg border border-border px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-brass/30 resize-none"
                    />
                  </div>
                )}
                {features.restaurantOrderFlow && (
                  <div>
                    <label className="mb-1 block text-xs font-semibold text-mid">{t.customerNote}</label>
                    <textarea
                      value={customerNote}
                      onChange={(e) => setCustomerNote(e.target.value)}
                      placeholder={t.customerNotePlaceholder}
                      rows={2}
                      className="w-full rounded-lg border border-border px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-brass/30 resize-none"
                    />
                  </div>
                )}
              </div>
              <DialogFooter>
                <DialogClose render={<Button type="button" variant="outline">{t.cancel}</Button>} />
                <Button type="button" onClick={() => setNotesOpen(false)}>{t.saveNotes}</Button>
              </DialogFooter>
            </DialogContent>
          </Dialog>

          {/* ── Order type modal ── */}
          <Dialog open={orderTypeOpen} onOpenChange={setOrderTypeOpen}>
            <DialogContent className="sm:max-w-xs">
              <DialogHeader><DialogTitle>{t.orderType}</DialogTitle></DialogHeader>
              <div className="space-y-3">
                {features.orderTypes && (
                  <div className="grid grid-cols-3 gap-1 rounded-lg bg-secondary p-1">
                    {(["dine-in", "takeaway", "delivery"] as const).map((type) => (
                      <button key={type} type="button" onClick={() => setOrderType(type)}
                        className={`rounded-md px-2 py-2 text-xs font-semibold transition-colors ${orderType === type ? "bg-primary text-primary-foreground shadow-sm" : "text-mid hover:bg-card"}`}>
                        {orderTypeLabel(type, t)}
                      </button>
                    ))}
                  </div>
                )}
                {features.tableService && (
                  <div>
                    <label className="mb-1 block text-xs font-semibold text-mid">{t.tableSeat}</label>
                    <Input value={tableLabel} onChange={(e) => setTableLabel(e.target.value)} placeholder={t.tablePlaceholder} className="h-9" />
                  </div>
                )}
              </div>
              <DialogFooter>
                <DialogClose render={<Button type="button" variant="outline">{t.cancel}</Button>} />
                <Button type="button" onClick={() => setOrderTypeOpen(false)}>{t.confirm}</Button>
              </DialogFooter>
            </DialogContent>
          </Dialog>

          {/* ── Tip modal ── */}
          <Dialog open={tipOpen} onOpenChange={setTipOpen}>
            <DialogContent className="sm:max-w-xs">
              <DialogHeader><DialogTitle>{t.addTip}</DialogTitle></DialogHeader>
              <div className="space-y-3">
                <div className="grid grid-cols-4 gap-1.5">
                  {[0, 5, 10, 15].map((pct) => (
                    <button key={pct} type="button"
                      onClick={() => setTipAmount(pct === 0 ? 0 : Number((afterDiscount * pct / 100).toFixed(2)))}
                      className={`rounded-lg border py-2 text-xs font-semibold transition-colors ${(pct === 0 && safeTipAmount === 0) || (pct > 0 && Math.abs(safeTipAmount - afterDiscount * pct / 100) < 0.02) ? "border-primary bg-primary text-primary-foreground" : "border-border bg-card text-foreground hover:bg-secondary"}`}>
                      {pct === 0 ? t.noTip : `${pct}%`}
                    </button>
                  ))}
                </div>
                <div>
                  <label className="mb-1 block text-xs font-semibold text-mid">{t.customAmount}</label>
                  <Input type="number" min="0" step="0.01" value={tipAmount || ""} onChange={(e) => setTipAmount(Number(e.target.value) || 0)} placeholder="0.00" className="h-9" />
                </div>
                {safeTipAmount > 0 && (
                  <p className="text-center text-sm font-semibold text-reconciled">{t.tipAmountLabel(money(safeTipAmount))}</p>
                )}
              </div>
              <DialogFooter>
                <DialogClose render={<Button type="button" variant="outline">{t.cancel}</Button>} />
                <Button type="button" onClick={() => setTipOpen(false)}>{t.apply}</Button>
              </DialogFooter>
            </DialogContent>
          </Dialog>

          {/* ── Split payment sheet ── */}
          <Dialog open={splitOpen} onOpenChange={setSplitOpen}>
            <DialogContent className="sm:max-w-md">
              <DialogHeader><DialogTitle>{t.splitPayment}</DialogTitle></DialogHeader>
              <p className="text-xs text-muted-foreground">{t.splitVoucherHint}</p>
              <div className="space-y-3">
                {splitPayments.map((row) => (
                  <div key={row.id} className="grid grid-cols-[1fr_100px_32px] gap-2">
                    <select value={row.payment_method_id} onChange={(e) => setSplitPayments((rows) => rows.map((r) => r.id === row.id ? { ...r, payment_method_id: e.target.value } : r))}
                      className="h-9 rounded-md border border-border bg-card px-2 text-sm">
                      {paymentMethods.map((m) => <option key={m.id} value={m.id}>{paymentTypeLabel(m.type, m.name, locale)}</option>)}
                    </select>
                    <Input type="number" min="0" step="0.01" value={row.amount || ""} onChange={(e) => setSplitPayments((rows) => rows.map((r) => r.id === row.id ? { ...r, amount: Number(e.target.value) || 0 } : r))} className="h-9" />
                    <button type="button" onClick={() => setSplitPayments((rows) => rows.filter((r) => r.id !== row.id))} className="flex h-9 w-8 items-center justify-center rounded-md text-muted-foreground hover:bg-attention/10 hover:text-attention">×</button>
                  </div>
                ))}
                <Button type="button" variant="outline" size="sm" className="w-full" onClick={() => {
                  const first = paymentMethods[0]?.id ?? "";
                  setSplitPayments((rows) => [...rows, { id: (crypto?.randomUUID?.() ?? Math.random().toString(36).slice(2) + Date.now().toString(36)), payment_method_id: first, amount: Math.max(0, Number(splitRemaining.toFixed(2))) }]);
                }}>{t.addPaymentRow}</Button>
                <div className={`rounded-lg p-2.5 text-xs font-medium ${splitRemaining > 0.01 ? "bg-amber-50 text-amber-700" : "bg-reconciled/10 text-reconciled"}`}>
                  {t.totalDueLabel}: {money(totalDue)} · {t.paidLabel}: {money(splitPaid)} ·{" "}
                  {splitRemaining > 0.01 ? t.splitRemaining(money(splitRemaining)) : splitRemaining < -0.01 ? `${t.changeLabel} ${money(Math.abs(splitRemaining))}` : t.splitFullyPaid}
                </div>
              </div>
              <DialogFooter>
                <DialogClose render={<Button type="button" variant="outline">{t.cancel}</Button>} />
                <Button type="button" onClick={() => setSplitOpen(false)}>{t.done}</Button>
              </DialogFooter>
            </DialogContent>
          </Dialog>

          {/* ── Item options (qty + discount) ── */}
          <Dialog open={discountEditId !== null} onOpenChange={(open) => { if (!open) setDiscountEditId(null); }}>
            <DialogContent className="sm:max-w-xs">
              <DialogHeader><DialogTitle>{discountEditId ? cart.find((i) => i.product_id === discountEditId)?.product_name ?? t.itemDiscount : t.itemDiscount}</DialogTitle></DialogHeader>
              {discountEditId && (() => {
                const item = cart.find((i) => i.product_id === discountEditId);
                if (!item) return null;
                const preview = lineGrossAfter({ ...item, discount_pct: Number(discountEditValue) || 0 });
                return (
              <div className="space-y-4">
                <div>
                  <Label className="text-xs text-muted-foreground">Qty</Label>
                  <div className="mt-1 flex items-center gap-2">
                    <button type="button" onClick={() => setQty(item.product_id, item.quantity - 1)} className="flex h-10 w-10 items-center justify-center rounded-lg border text-sm font-bold">−</button>
                    <span className="w-10 text-center text-lg font-bold tabular-nums">{item.quantity}</span>
                    <button type="button" onClick={() => setQty(item.product_id, item.quantity + 1)} className="flex h-10 w-10 items-center justify-center rounded-lg border text-sm font-bold">+</button>
                  </div>
                </div>
                <div>
                  <Label htmlFor="item-discount-pct">{t.discountPct}</Label>
                  <Input
                    id="item-discount-pct"
                    type="number"
                    min="0"
                    max="100"
                    step="1"
                    value={discountEditValue}
                    onChange={(e) => {
                      const v = e.target.value === "" ? "" : Number(e.target.value) || 0;
                      setDiscountEditValue(v);
                      setItemDiscountPct(item.product_id, Number(v) || 0);
                    }}
                    className="mt-1 text-right text-lg font-bold"
                  />
                  <p className="mt-1 text-sm text-muted-foreground">{t.lineAfterDiscount}: {money(preview)}</p>
                </div>
              </div>
                );
              })()}
              <DialogFooter className="gap-2 sm:gap-0">
                <Button type="button" variant="outline" onClick={() => { if (discountEditId) setItemDiscountPct(discountEditId, 0); setDiscountEditId(null); }}>{t.clearDiscount}</Button>
                <Button type="button" variant="destructive" onClick={() => { if (discountEditId) setQty(discountEditId, 0); setDiscountEditId(null); }}>{t.removeItem}</Button>
                <Button type="button" onClick={() => setDiscountEditId(null)}>{t.done}</Button>
              </DialogFooter>
            </DialogContent>
          </Dialog>

          {/* ── Held orders ── */}
          <Dialog open={heldOpen} onOpenChange={setHeldOpen}>
            <DialogContent className="sm:max-w-md">
              <DialogHeader><DialogTitle>{t.heldOrders}</DialogTitle></DialogHeader>
              <div className="space-y-2 max-h-72 overflow-y-auto">
                {heldSales.length === 0 && (
                  <p className="text-sm text-muted-foreground py-4 text-center">{t.noHeldOrders}</p>
                )}
                {heldSales.map((held) => (
                  <div key={held.id} className="flex items-center justify-between gap-3 rounded-lg border p-3">
                    <div className="min-w-0">
                      <p className="font-medium text-foreground truncate">{held.label}</p>
                      <p className="text-xs text-muted-foreground">
                        {t.payItems(held.cart.reduce((s, i) => s + i.quantity, 0))}
                        {held.cart.some((i) => (i.discount_pct ?? 0) > 0)
                          ? ` · ${t.discountBadge(Math.max(...held.cart.map((i) => i.discount_pct ?? 0)))}`
                          : held.discountPct && held.discountPct > 0
                            ? ` · −${held.discountPct}%`
                            : ""}
                      </p>
                    </div>
                    <Button
                      type="button"
                      size="sm"
                      onClick={() => {
                        const resumed = resumeHeldSale(held.id);
                        if (resumed) {
                          setCart(resumed.cart);
                          setHeldSales(listHeldSales());
                          setHeldOpen(false);
                        }
                      }}
                    >
                      {t.resumeOrder}
                    </Button>
                  </div>
                ))}
              </div>
              {(pendingSyncSales.length > 0 || pendingFiscalSales.length > 0) && (
                <div className="mt-2 space-y-1.5 border-t pt-3">
                  {pendingSyncSales.map((entry) => (
                    <p key={entry.id} className="rounded bg-amber-50 p-2 text-xs text-amber-800">
                      {t.offlinePendingSyncRow}: {entry.label}
                    </p>
                  ))}
                  {pendingFiscalSales.map((entry) => (
                    <p key={entry.id} className="rounded bg-orange-50 p-2 text-xs text-orange-800">
                      {t.offlinePendingFiscalRow}: {entry.label}
                    </p>
                  ))}
                </div>
              )}
            </DialogContent>
          </Dialog>
      </form>
    </div>
    </div>
  );
}

export function PosRegister(props: Parameters<typeof PosRegisterInner>[0] & { appLocale?: PosLocale }) {
  const { appLocale, isRO, ...rest } = props;
  return (
    <PosI18nProvider orgIsRO={isRO ?? false} initialLocale={appLocale}>
      <PosRegisterInner {...rest} isRO={isRO} />
    </PosI18nProvider>
  );
}
