import type { Metadata } from "next";
import Link from "next/link";
import { ClaudeMarketingShellAuth } from "@/components/marketing/ClaudeMarketingShellAuth";
import { JsonLd } from "@/components/marketing/JsonLd";
import { ANSWER_PAGES, ANSWERS_HUB_PATH, answerPath } from "@/lib/marketing/ai-answers";
import { faqJsonLd, SITE_URL } from "@/lib/marketing/seo";

const TITLE = "Întrebări frecvente: POS cu FiscalNet, case de marcat, prețuri";
const DESCRIPTION =
  "Răspunsuri scurte despre franchisetech: POS în browser cu bon fiscal prin FiscalNet, case de marcat compatibile, configurare, prețuri, mod offline, SAGA și e-Factura.";

export const metadata: Metadata = {
  title: TITLE,
  description: DESCRIPTION,
  alternates: { canonical: ANSWERS_HUB_PATH },
  openGraph: { title: TITLE, description: DESCRIPTION, url: `${SITE_URL}${ANSWERS_HUB_PATH}`, locale: "ro_RO" },
};

export default function AnswersHubPage() {
  return (
    <ClaudeMarketingShellAuth>
      <JsonLd data={faqJsonLd(ANSWER_PAGES.map((p) => ({ question: p.question, answer: p.answer })))} />
      <div lang="ro" className="px-4 py-12 sm:px-6">
        <div className="mx-auto max-w-3xl">
          <p className="text-sm font-semibold uppercase tracking-wide text-slate-500">Întrebări frecvente</p>
          <h1 className="mt-3 text-3xl font-bold text-slate-950 sm:text-4xl">
            POS cu FiscalNet pentru cafenele și baruri: răspunsuri scurte
          </h1>
          <p className="mt-4 text-lg leading-8 text-slate-700">
            Întrebările pe care ni le pun cel mai des proprietarii de cafenele, baruri și crame, cu răspunsul direct. Fiecare
            are pagina ei, cu detalii.
          </p>
          <div className="mt-10 space-y-6">
            {ANSWER_PAGES.map((p) => (
              <section key={p.slug} className="rounded-xl border border-slate-200 p-5">
                <h2 className="text-xl font-semibold text-slate-950">
                  <Link href={answerPath(p.slug)} className="hover:text-blue-700">{p.question}</Link>
                </h2>
                <p className="mt-2 leading-7 text-slate-700">{p.answer}</p>
                <Link href={answerPath(p.slug)} className="mt-3 inline-block text-sm font-semibold text-blue-700 hover:underline">
                  Detalii: {p.label} →
                </Link>
              </section>
            ))}
          </div>
        </div>
      </div>
    </ClaudeMarketingShellAuth>
  );
}
