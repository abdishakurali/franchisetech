import type { Metadata } from "next";
import Link from "next/link";
import { CheckCircle2, AlertCircle } from "lucide-react";
import { CTASection } from "@/components/marketing/MarketingShell";
import { ClaudeMarketingShellAuth } from "@/components/marketing/ClaudeMarketingShellAuth";
import { JsonLd } from "@/components/marketing/JsonLd";
import { FISCALNET_SUPPORTED_DEVICES } from "@/lib/fiscalnet/supported-devices";
import { answerPath } from "@/lib/marketing/ai-answers";
import { breadcrumbSchema, faqJsonLd } from "@/lib/marketing/seo";

// Every fact on this page is backed by the product code:
// - setup path, test/live mode, address, "Verifică FiscalNet": components/onboarding/FiscalOnboardingCard.tsx,
//   components/app/FiscalNetSettingsCard.tsx, app/app/settings/page.tsx
// - default address http://localhost:65400: lib/fiscalnet/probe.ts, app/app/settings/page.tsx
// - X/Z/cash in-out need owner or manager: app/actions/fiscalnet.ts (canManage)
// - payment codes and VAT groups: lib/fiscalnet/*, lib/vat-rates.ts
// - supported brands: lib/fiscalnet/supported-devices.ts
// - licence price checked on driverfiscal.ro on 2026-12-03

export const metadata: Metadata = {
  title: "Ghid FiscalNet: conectarea casei de marcat la franchisetech",
  description:
    "Cum conectați casa de marcat la franchisetech prin FiscalNet: instalare, mod test, cote TVA, coduri de plată, raport X și Z. Licența FiscalNet se cumpără separat.",
  alternates: { canonical: "/help/romania-fiscalnet" },
  openGraph: { locale: "ro_RO" },
};

const steps = [
  {
    title: "Cumpărați și instalați FiscalNet",
    body: "FiscalNet este un driver fiscal al altei firme, nu al nostru. Licența se cumpără separat, de la driverfiscal.ro, pentru fiecare casă de marcat. Instalați FiscalNet pe calculatorul de la casă și conectați-l la casa de marcat sau la imprimanta fiscală, după instrucțiunile lor.",
  },
  {
    title: "Activați integrarea în franchisetech",
    body: "La pasul „Conectează casa fiscală” din configurarea contului, porniți integrarea, alegeți modelul casei și lăsați adresa http://localhost:65400 (sau adresa calculatorului din rețea pe care rulează FiscalNet). După activare, aceleași setări sunt în Setări → Fiscal → Bonuri fiscale (FiscalNet).",
  },
  {
    title: "Exersați în modul test",
    body: "În modul test nu se trimite niciun bon fiscal real. Faceți câteva vânzări de probă ca să vă obișnuiți cu ecranul.",
  },
  {
    title: "Verificați legătura și treceți pe modul live",
    body: "Pe modul live, apăsați „Verifică FiscalNet”. Browserul (Chrome sau Edge) vă poate cere permisiunea de a accesa dispozitive din rețeaua locală: alegeți „Permite”. Dacă FiscalNet răspunde, bonurile pleacă de acum pe casa de marcat.",
  },
  {
    title: "Verificați cotele TVA ale produselor",
    body: "Fiecare produs are o cotă TVA. Implicit, 21% merge pe grupa 1, 11% pe grupa 2, 5% pe grupa 3 și 0% pe grupa 4. Confirmați cu contabilul cota corectă pentru fiecare produs.",
  },
  {
    title: "Raportul X și raportul Z",
    body: "Raportul X, raportul Z și intrările sau ieșirile de numerar pleacă prin FiscalNet doar de la proprietar sau manager. Raportul Z nu se face automat și nu se poate trimite de două ori pentru aceeași sesiune de casă.",
  },
];

const paymentCodes = [
  { code: "1", label: "Numerar" },
  { code: "2", label: "Card" },
  { code: "3", label: "Credit" },
  { code: "4", label: "Tichete de masă" },
  { code: "6", label: "Voucher" },
  { code: "8", label: "Alte metode" },
];

const checklist = [
  "Licența FiscalNet este cumpărată și FiscalNet rulează pe calculatorul de la casă",
  "„Verifică FiscalNet” arată că legătura funcționează",
  "Fiecare produs are cota TVA corectă",
  "Ați făcut cel puțin o vânzare de probă în modul test",
  "Contabilul a văzut configurarea",
  "Știți ce faceți dacă FiscalNet nu răspunde (vânzarea rămâne salvată și vedeți ce bon este de emis)",
];

const faqs = [
  {
    question: "Licența FiscalNet este inclusă în abonamentul franchisetech?",
    answer:
      "Nu. FiscalNet este al altei firme și se cumpără separat, de la driverfiscal.ro. La 3 decembrie 2026, licența FiscalNet PRO costa 121 lei pe an pentru un dispozitiv. franchisetech nu este partener FiscalNet și nu vinde licența.",
  },
  {
    question: "Trece bonul prin serverul franchisetech?",
    answer:
      "Nu. Comanda de bon pleacă din browserul de pe calculatorul de la casă direct către FiscalNet, pe același calculator sau în aceeași rețea locală.",
  },
  {
    question: "Ce se întâmplă dacă FiscalNet nu răspunde?",
    answer:
      "Vânzarea rămâne salvată în franchisetech. Vedeți că bonul nu a fost confirmat și îl puteți emite după ce FiscalNet răspunde din nou.",
  },
  {
    question: "Cine poate face raportul Z?",
    answer: "Doar proprietarul sau un manager. Casierii nu pot trimite raportul X, raportul Z sau mișcări de numerar.",
  },
];

export default function RomaniaFiscalNetPage() {
  return (
    <ClaudeMarketingShellAuth>
      <JsonLd data={faqJsonLd(faqs)} />
      <JsonLd
        data={breadcrumbSchema([
          { name: "Ajutor", path: "/help" },
          { name: "Ghid FiscalNet", path: "/help/romania-fiscalnet" },
        ])}
      />
      <div lang="ro">
        <div className="border-b border-slate-100 px-4 py-3 sm:px-6">
          <div className="mx-auto max-w-4xl text-sm text-slate-500">
            <Link href="/help" className="hover:text-slate-700">Ajutor</Link>
            <span className="mx-2">›</span>
            <span className="text-slate-900">Ghid FiscalNet</span>
          </div>
        </div>

        <section className="px-4 py-12 sm:px-6">
          <div className="mx-auto max-w-4xl">
            <p className="text-sm font-semibold uppercase tracking-wide text-blue-600">Ghid de configurare</p>
            <h1 className="mt-3 text-3xl font-bold text-slate-950 sm:text-4xl">
              Cum conectați casa de marcat la franchisetech prin FiscalNet
            </h1>
            <p className="mt-4 max-w-2xl text-lg text-slate-600">
              franchisetech are integrare directă cu FiscalNet: bonul fiscal pleacă din browserul de la casă către
              FiscalNet, care îl tipărește pe casa de marcat. Vă ajutăm gratuit la configurare.
            </p>

            <div className="mt-6 flex gap-3 rounded-xl border border-amber-200 bg-amber-50 p-4">
              <AlertCircle className="mt-0.5 h-5 w-5 shrink-0 text-amber-600" />
              <p className="text-sm text-amber-800">
                FiscalNet este un driver fiscal al altei firme, cu licența lui, cumpărată separat de la{" "}
                <a href="https://driverfiscal.ro/" target="_blank" rel="noopener noreferrer" className="font-medium underline">
                  driverfiscal.ro
                </a>
                . franchisetech nu este partener FiscalNet. Răspunderea fiscală rămâne a firmei dumneavoastră:
                verificați configurarea cu contabilul înainte de primul bon real.
              </p>
            </div>
          </div>
        </section>

        <section className="px-4 pb-12 sm:px-6">
          <div className="mx-auto max-w-4xl space-y-8">
            {steps.map((step, i) => (
              <div key={step.title} className="flex gap-5">
                <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-blue-600 text-sm font-bold text-white">
                  {i + 1}
                </div>
                <div className="pt-1">
                  <h2 className="font-semibold text-slate-950">{step.title}</h2>
                  <p className="mt-2 text-sm leading-6 text-slate-600">{step.body}</p>
                </div>
              </div>
            ))}
          </div>
        </section>

        <section className="border-t border-slate-100 px-4 py-12 sm:px-6">
          <div className="mx-auto max-w-4xl">
            <h2 className="text-xl font-bold text-slate-950">Case de marcat și imprimante fiscale suportate</h2>
            <p className="mt-3 text-sm leading-6 text-slate-600">
              FiscalNet rulează pe calculatorul de la casă și se conectează la casa de marcat pe care o aveți deja.
              Înainte să cumpărați echipament, confirmați modelul exact pe{" "}
              <a
                href="https://driverfiscal.ro/echipamente-implementate/"
                target="_blank"
                rel="noopener noreferrer"
                className="font-medium text-blue-700 hover:underline"
              >
                lista publicată de FiscalNet
              </a>
              .
            </p>
            <div className="mt-6 overflow-hidden rounded-xl border border-slate-200">
              <table className="w-full text-left text-sm">
                <thead className="bg-slate-50 text-xs font-semibold uppercase tracking-wide text-slate-500">
                  <tr>
                    <th className="px-4 py-3">Marcă</th>
                    <th className="px-4 py-3">Modele</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {FISCALNET_SUPPORTED_DEVICES.map((device) => (
                    <tr key={device.brand}>
                      <td className="px-4 py-3 font-medium text-slate-900">{device.brand}</td>
                      <td className="px-4 py-3 text-slate-600">{device.models}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </section>

        <section className="border-t border-slate-100 px-4 py-12 sm:px-6">
          <div className="mx-auto max-w-4xl">
            <h2 className="text-xl font-bold text-slate-950">Coduri de plată trimise către FiscalNet</h2>
            <p className="mt-3 text-sm leading-6 text-slate-600">
              Fiecare plată din bon pleacă cu codul ei. Dacă furnizorul casei de marcat cere alt cod, spuneți-ne.
            </p>
            <ul className="mt-4 grid gap-2 sm:grid-cols-3">
              {paymentCodes.map((p) => (
                <li key={p.code} className="rounded-lg border border-slate-200 px-3 py-2 text-sm text-slate-700">
                  <span className="font-semibold text-slate-950">{p.code}</span> · {p.label}
                </li>
              ))}
            </ul>
          </div>
        </section>

        <section className="border-t border-slate-100 bg-slate-50 px-4 py-12 sm:px-6">
          <div className="mx-auto max-w-4xl">
            <h2 className="text-xl font-bold text-slate-950">Înainte de primul bon fiscal real</h2>
            <ul className="mt-6 space-y-3">
              {checklist.map((item) => (
                <li key={item} className="flex items-start gap-3 text-sm text-slate-700">
                  <CheckCircle2 className="mt-0.5 h-5 w-5 shrink-0 text-green-600" />
                  {item}
                </li>
              ))}
            </ul>
          </div>
        </section>

        <section className="border-t border-slate-100 px-4 py-12 sm:px-6">
          <div className="mx-auto max-w-4xl">
            <h2 className="text-xl font-bold text-slate-950">Întrebări frecvente</h2>
            <div className="mt-6 space-y-6">
              {faqs.map((f) => (
                <div key={f.question}>
                  <h3 className="font-semibold text-slate-950">{f.question}</h3>
                  <p className="mt-2 text-sm leading-6 text-slate-600">{f.answer}</p>
                </div>
              ))}
            </div>
          </div>
        </section>

        <section className="border-t border-slate-100 px-4 py-12 sm:px-6">
          <div className="mx-auto max-w-4xl">
            <h2 className="text-xl font-bold text-slate-950">Ce nu face franchisetech</h2>
            <ul className="mt-3 list-inside list-disc space-y-1 text-sm text-slate-600">
              <li>Nu vinde și nu instalează licența FiscalNet</li>
              <li>Nu înlocuiește contabilul sau consultantul fiscal</li>
              <li>Nu depune declarații fiscale în numele firmei</li>
              <li>Nu repară și nu configurează hardware-ul casei de marcat</li>
            </ul>
          </div>
        </section>

        <section className="border-t border-slate-100 px-4 py-10 sm:px-6">
          <div className="mx-auto max-w-4xl">
            <h2 className="text-lg font-semibold text-slate-950">Citiți și</h2>
            <div className="mt-4 flex flex-wrap gap-3">
              {[
                { href: answerPath("pos-fiscalnet"), label: "Ce POS emite bon prin FiscalNet" },
                { href: answerPath("case-de-marcat-compatibile"), label: "Case de marcat compatibile" },
                { href: answerPath("pos-fara-internet"), label: "Dacă pică internetul" },
                { href: "/features/z-report", label: "Raportul Z" },
                { href: "/help/romania-efactura", label: "Ghid e-Factura" },
                { href: "/intrebari", label: "Toate întrebările" },
              ].map((l) => (
                <Link
                  key={l.href}
                  href={l.href}
                  className="rounded-lg border border-slate-200 bg-white px-4 py-2 text-sm text-slate-700 hover:border-blue-300 hover:text-blue-700"
                >
                  {l.label} →
                </Link>
              ))}
            </div>
          </div>
        </section>
      </div>

      <CTASection />
    </ClaudeMarketingShellAuth>
  );
}
