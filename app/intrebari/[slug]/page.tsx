import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { ClaudeMarketingShellAuth } from "@/components/marketing/ClaudeMarketingShellAuth";
import { JsonLd } from "@/components/marketing/JsonLd";
import { SupportContactLink } from "@/components/marketing/SupportContactLink";
import { ANSWER_PAGES, ANSWERS_HUB_PATH, answerPath, getAnswerPage } from "@/lib/marketing/ai-answers";
import { breadcrumbSchema, faqJsonLd, SITE_URL } from "@/lib/marketing/seo";
import { TRIAL_DAYS } from "@/lib/billing/trial";
import { SUPPORT_PHONE_DISPLAY } from "@/lib/marketing/contact-info";

type Props = { params: Promise<{ slug: string }> };

export function generateStaticParams() {
  return ANSWER_PAGES.map((p) => ({ slug: p.slug }));
}

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { slug } = await params;
  const page = getAnswerPage(slug);
  if (!page) return {};
  const path = answerPath(page.slug);
  return {
    title: page.metaTitle,
    description: page.metaDescription,
    alternates: { canonical: path },
    openGraph: { title: page.metaTitle, description: page.metaDescription, url: `${SITE_URL}${path}`, locale: "ro_RO", type: "article" },
  };
}

export default async function AnswerPageRoute({ params }: Props) {
  const { slug } = await params;
  const page = getAnswerPage(slug);
  if (!page) notFound();
  const others = ANSWER_PAGES.filter((p) => p.slug !== page.slug);

  return (
    <ClaudeMarketingShellAuth>
      <JsonLd data={faqJsonLd([{ question: page.question, answer: page.answer }, ...page.faqs])} />
      <JsonLd
        data={breadcrumbSchema([
          { name: "Acasă", path: "/" },
          { name: "Întrebări frecvente", path: ANSWERS_HUB_PATH },
          { name: page.label, path: answerPath(page.slug) },
        ])}
      />
      <article lang="ro" className="px-4 py-12 sm:px-6">
        <div className="mx-auto max-w-3xl">
          <nav aria-label="Breadcrumb" className="text-sm text-slate-500">
            <Link href={ANSWERS_HUB_PATH} className="hover:text-slate-800">Întrebări frecvente</Link>
            <span className="mx-2">›</span>
            <span className="text-slate-900">{page.label}</span>
          </nav>
          <h1 className="mt-4 text-3xl font-bold text-slate-950 sm:text-4xl">{page.h1}</h1>
          <section aria-label="Răspuns pe scurt" className="mt-6 rounded-xl border border-slate-200 bg-slate-50 p-5">
            <p className="text-sm font-semibold uppercase tracking-wide text-slate-500">Pe scurt</p>
            <p className="mt-2 text-lg leading-8 text-slate-800">{page.answer}</p>
          </section>

          <div className="mt-10 space-y-8">
            {page.faqs.map((faq) => (
              <section key={faq.question}>
                <h2 className="text-xl font-semibold text-slate-950">{faq.question}</h2>
                <p className="mt-2 leading-7 text-slate-700">{faq.answer}</p>
              </section>
            ))}
          </div>

          <section className="mt-12 border-t border-slate-200 pt-8">
            <h2 className="text-lg font-semibold text-slate-950">Citiți mai departe</h2>
            <ul className="mt-3 space-y-2">
              {page.links.map((link) => (
                <li key={link.href}>
                  <Link href={link.href} className="font-medium text-blue-700 hover:underline">{link.label} →</Link>
                </li>
              ))}
            </ul>
          </section>

          <section className="mt-10 rounded-xl border border-slate-200 p-5">
            <h2 className="text-lg font-semibold text-slate-950">Aveți altă întrebare?</h2>
            <p className="mt-2 text-slate-700">
              Sunați la{" "}
              <SupportContactLink channel="phone" location={`answer_${page.slug}`} className="font-semibold text-blue-700 hover:underline">{SUPPORT_PHONE_DISPLAY}</SupportContactLink>{" "}
              sau{" "}
              <SupportContactLink channel="whatsapp" location={`answer_${page.slug}`} className="font-semibold text-blue-700 hover:underline">scrieți-ne pe WhatsApp</SupportContactLink>. Sau încercați franchisetech {TRIAL_DAYS} zile gratuit, fără card.
            </p>
            <Link href="/signup?plan=growth" className="mt-4 inline-block rounded-lg bg-slate-950 px-5 py-3 text-sm font-semibold text-white hover:bg-slate-800">
              Începeți perioada de probă
            </Link>
          </section>

          <section className="mt-12">
            <h2 className="text-lg font-semibold text-slate-950">Alte întrebări</h2>
            <ul className="mt-3 grid gap-2 sm:grid-cols-2">
              {others.map((p) => (
                <li key={p.slug}>
                  <Link href={answerPath(p.slug)} className="text-blue-700 hover:underline">{p.label}</Link>
                </li>
              ))}
            </ul>
          </section>
        </div>
      </article>
    </ClaudeMarketingShellAuth>
  );
}
