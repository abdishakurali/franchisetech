import { existsSync, readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { pricingPlans } from "@/lib/billing/plans";
import { TRIAL_DAYS } from "@/lib/billing/trial";
import { FISCALNET_SUPPORTED_DEVICES } from "@/lib/fiscalnet/supported-devices";
import { ANSWER_PAGES, ANSWERS_HUB_PATH, answerPath, homeFaqPages } from "./ai-answers";
import { allSitemapPaths } from "./sitemap-paths";

const all = JSON.stringify(ANSWER_PAGES);
const publicFiles = [
  "public/llms.txt",
  "public/llms-full.txt",
  "app/help/romania-fiscalnet/page.tsx",
].map((f) => [f, readFileSync(f, "utf8")] as const);

describe("AI answer pages", () => {
  it("never claim a FiscalNet partnership", () => {
    // Only the plain negation is allowed ("nu este partener", "not a FiscalNet partner").
    const claim = /(?<!nu este |not a |nu suntem )(partener(ul)? (oficial|FiscalNet)|official partner|FiscalNet partner|partener oficial)/i;
    // The FAQ may ask the question; its answer must be "Nu".
    const asked = "Este franchisetech partener oficial FiscalNet?";
    expect(all).toContain(`"question":"${asked}","answer":"Nu.`);
    expect(all.replace(asked, "")).not.toMatch(claim);
    for (const [file, text] of publicFiles) expect(text, file).not.toMatch(claim);
    expect(all).toContain("nu este partener");
  });

  it("name no customer (no written consent on file)", () => {
    const names = /Dolce Nera|FRANK 93|Emerald Bites|Abi Flowers/i;
    expect(all).not.toMatch(names);
    for (const [file, text] of publicFiles) expect(text, file).not.toMatch(names);
  });

  it("prices and trial match the billing source", () => {
    const pro = pricingPlans.find((p) => p.id === "growth")!;
    const multi = pricingPlans.find((p) => p.id === "team")!;
    expect(all).toContain(`${pro.price.replace("€", "")} €`);
    expect(all).toContain(`${multi.price.replace("€", "")} €`);
    expect(all).toContain(`${TRIAL_DAYS} zile`);
    expect(all).not.toMatch(/€1|1 € card|verificare card/);
  });

  it("list every supported FiscalNet brand on the compatibility page", () => {
    const page = ANSWER_PAGES.find((p) => p.slug === "case-de-marcat-compatibile")!;
    for (const d of FISCALNET_SUPPORTED_DEVICES) expect(JSON.stringify(page), d.brand).toContain(d.brand);
  });

  it("say the FiscalNet licence is bought separately", () => {
    expect(all).toMatch(/se cumpără separat/);
  });

  it("are all in the sitemap and in llms.txt", () => {
    const paths = allSitemapPaths().map((e) => e.path);
    expect(paths).toContain(ANSWERS_HUB_PATH);
    const llms = readFileSync("public/llms.txt", "utf8");
    for (const page of ANSWER_PAGES) {
      expect(paths, page.slug).toContain(answerPath(page.slug));
      expect(llms, page.slug).toContain(answerPath(page.slug));
    }
  });

  it("have unique slugs and questions, and link only to pages that exist", () => {
    expect(new Set(ANSWER_PAGES.map((p) => p.slug)).size).toBe(ANSWER_PAGES.length);
    expect(new Set(ANSWER_PAGES.map((p) => p.question)).size).toBe(ANSWER_PAGES.length);
    const sitemap = new Set(allSitemapPaths().map((e) => e.path));
    for (const page of ANSWER_PAGES) {
      for (const link of page.links) {
        const path = link.href.split(/[?#]/)[0];
        const exists = sitemap.has(path) || existsSync(`app${path}/page.tsx`) || path === "/signup";
        expect(exists, `${page.slug} → ${link.href}`).toBe(true);
      }
    }
  });

  it("homepage FAQ uses existing answer pages", () => {
    expect(homeFaqPages().length).toBeGreaterThanOrEqual(5);
  });
});
