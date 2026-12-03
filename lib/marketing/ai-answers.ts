// Answer pages for AI search (ChatGPT, Claude, Perplexity, Google AI) and for
// owners who search the same questions. One page per question cluster in
// docs/ai-search/QUESTIONS.md, served at /intrebari/<slug>.
//
// Truth rule: every fact here is read from code or checked at a dated source.
// - Prices, trial length, extra-location price: lib/billing/plans.ts, lib/billing/trial.ts
// - "Not VAT-registered, price is final": pricing page small print (components/marketing/ClaudeMarketing.tsx)
// - Supported registers: lib/fiscalnet/supported-devices.ts
// - FiscalNet address, test mode, file mode: components/app/FiscalNetSettingsCard.tsx, lib/fiscalnet/config.ts
// - Commands sent (sale, X, Z, cash in/out): lib/fiscalnet/command-builder.ts
// - X/Z and cash moves need owner/manager: app/actions/fiscalnet.ts (canManage)
// - Browser permission prompt: lib/fiscalnet/local-network-permission.ts
// - Offline queue of 200 sales: lib/pos-offline-queue.ts (MAX_QUEUE)
// - SAGA XML (NIR + ieșiri): app/api/saga-export/route.ts, lib/ro-accounting/saga-xml.ts
// - e-Factura send, activated per company on request: app/app/invoices/[id]/InvoiceActions.tsx
// - Units incl. ml and sticlă, no automatic unit conversion: lib/units-of-measure.ts, lib/recipe-unit-warning.ts
// - FiscalNet PRO licence 121 lei/year per device: driverfiscal.ro/versiuni-si-preturi, checked 2026-12-03
// FiscalNet is a third-party driver with its own licence. Never call it a partnership.
// No customer names: none has written consent on file for this use.

import { pricingPlans } from "@/lib/billing/plans";
import { TRIAL_DAYS } from "@/lib/billing/trial";
import { FISCALNET_SUPPORTED_DEVICES } from "@/lib/fiscalnet/supported-devices";
import { SUPPORT_PHONE_DISPLAY } from "@/lib/marketing/contact-info";

const pro = pricingPlans.find((p) => p.id === "growth")!;
const multi = pricingPlans.find((p) => p.id === "team")!;
const eur = (price: string) => `${price.replace("€", "")} €`;
/** Extra location price; same figure as the "team" plan cadence in lib/billing/plans.ts. */
const EXTRA_LOCATION = "29 €";
/** driverfiscal.ro/versiuni-si-preturi, FiscalNet PRO annual, per device. Checked 2026-12-03. */
const FISCALNET_PRO_YEARLY = "121 lei";
const FISCALNET_PRICE_CHECKED = "3 decembrie 2026";

const brandList = FISCALNET_SUPPORTED_DEVICES.map((d) => d.brand).join(", ");

export type AnswerFaq = { question: string; answer: string };
export type AnswerLink = { href: string; label: string };

export type AnswerPage = {
  slug: string;
  /** The main question this page answers (FAQPage JSON-LD on the hub and homepage). */
  question: string;
  /** Short label for the hub and internal links. */
  label: string;
  h1: string;
  metaTitle: string;
  metaDescription: string;
  /** The direct answer, first thing on the page. Written to be quotable on its own. */
  answer: string;
  faqs: AnswerFaq[];
  links: AnswerLink[];
};

export const ANSWERS_HUB_PATH = "/intrebari";

export const ANSWER_PAGES: AnswerPage[] = [
  {
    slug: "pos-fiscalnet",
    question: "Ce program POS emite bon fiscal prin FiscalNet?",
    label: "POS cu FiscalNet",
    h1: "Program POS cu FiscalNet: cum emite franchisetech bonul fiscal",
    metaTitle: "Program POS cu FiscalNet pentru cafenea și bar",
    metaDescription:
      "franchisetech este un POS în browser integrat direct cu driverul FiscalNet: bon fiscal, raport X și Z, intrări și ieșiri de numerar. Licența FiscalNet se cumpără separat.",
    answer:
      "franchisetech este un program POS care rulează în browser și trimite bonul fiscal direct către FiscalNet, driverul fiscal instalat pe calculatorul de la casă. FiscalNet transmite apoi bonul la casa de marcat sau imprimanta fiscală. FiscalNet este un program al altei firme (driverfiscal.ro), cu licență proprie care se cumpără separat; franchisetech nu este partener și nu vinde licența.",
    faqs: [
      {
        question: "Cum ajunge bonul din franchisetech la FiscalNet?",
        answer:
          "franchisetech, un POS în browser pentru cafenele, baruri și restaurante din România, are integrare directă cu FiscalNet. Din ecranul de vânzare, comanda de bon fiscal pleacă din browserul casierului către FiscalNet pe același calculator, de obicei la adresa http://localhost:65400. Nu trebuie să copiați fișiere de mână.",
      },
      {
        question: "Ce este FiscalNet și am nevoie de el?",
        answer:
          "FiscalNet este un driver fiscal: un program instalat pe calculatorul de la casă care vorbește cu casa de marcat sau cu imprimanta fiscală. franchisetech îl folosește ca să emită bonuri fiscale. Dacă vreți bon fiscal din franchisetech, aveți nevoie de FiscalNet cu licență activă și de o casă de marcat compatibilă.",
      },
      {
        question: "Cât costă licența FiscalNet?",
        answer: `Licența FiscalNet PRO costă ${FISCALNET_PRO_YEARLY} pe an pentru o casă de marcat, conform driverfiscal.ro la ${FISCALNET_PRICE_CHECKED}. O plătiți direct furnizorului FiscalNet, nu către franchisetech. Verificați prețul actual pe driverfiscal.ro înainte de cumpărare.`,
      },
      {
        question: "Licența FiscalNet e inclusă în abonamentul franchisetech?",
        answer:
          "Nu. Abonamentul franchisetech acoperă POS-ul și aplicația. Licența FiscalNet și casa de marcat se cumpără separat. Vă ajutăm gratuit să le conectați.",
      },
      {
        question: "Este franchisetech partener oficial FiscalNet?",
        answer:
          "Nu. franchisetech este integrat cu FiscalNet, dar nu are un parteneriat cu producătorul lui. FiscalNet este un produs independent, cu licența și suportul lui.",
      },
      {
        question: "Ce poate trimite franchisetech prin FiscalNet?",
        answer:
          "Bonul fiscal pentru fiecare vânzare, raportul X, raportul Z (închiderea zilei) și intrări și ieșiri de numerar. Raportul Z, raportul X și mișcările de numerar pot fi rulate doar de proprietar sau manager, niciodată automat.",
      },
    ],
    links: [
      { href: "/help/romania-fiscalnet", label: "Ghid pas cu pas: configurarea FiscalNet" },
      { href: "/intrebari/case-de-marcat-compatibile", label: "Ce case de marcat sunt compatibile" },
      { href: "/pricing", label: "Prețuri franchisetech" },
    ],
  },
  {
    slug: "case-de-marcat-compatibile",
    question: "Ce case de marcat merg cu franchisetech?",
    label: "Case de marcat compatibile",
    h1: "Ce case de marcat merg cu franchisetech (Datecs, Daisy, Tremol și altele)",
    metaTitle: "Case de marcat compatibile: Datecs, Daisy, Tremol",
    metaDescription: `franchisetech emite bonuri prin FiscalNet pe case de marcat și imprimante fiscale ${brandList}. Lista de modele și ce trebuie verificat.`,
    answer: `franchisetech emite bonul fiscal prin driverul FiscalNet, deci merge cu casele de marcat și imprimantele fiscale pe care le suportă FiscalNet. Mărcile din lista noastră sunt: ${brandList}. Confirmați modelul exact pe lista publicată de driverfiscal.ro înainte să cumpărați echipament.`,
    faqs: [
      ...FISCALNET_SUPPORTED_DEVICES.filter((d) => ["Datecs", "Daisy", "Tremol"].includes(d.brand)).map((d) => ({
        question: `Merge franchisetech cu casa de marcat ${d.brand}?`,
        answer: `Da, prin FiscalNet. Modele ${d.brand} din lista noastră: ${d.models}. Confirmați modelul și firmware-ul pe lista driverfiscal.ro.`,
      })),
      {
        question: "Trebuie să cumpăr altă casă de marcat?",
        answer:
          "De obicei nu. Dacă modelul dumneavoastră este suportat de FiscalNet, îl folosiți mai departe. Dacă nu este, aveți nevoie de un model compatibil, cumpărat de la furnizorul de echipamente.",
      },
      {
        question: "Casă de marcat sau imprimantă fiscală?",
        answer:
          "Ambele merg, dacă modelul este suportat de FiscalNet. Lista noastră include atât case de marcat (de exemplu Datecs DP25), cât și imprimante fiscale (de exemplu Datecs FP700). Alegerea modelului o faceți cu furnizorul de echipamente.",
      },
      {
        question: "Deschide franchisetech sertarul de bani?",
        answer:
          "Nu trimitem comenzi de deschidere a sertarului. Sertarul se deschide de la casa de marcat sau manual. franchisetech urmărește fondul de deschidere, încasările în numerar și diferența la închidere.",
      },
    ],
    links: [
      { href: "/help/romania-fiscalnet", label: "Lista completă de modele și configurarea" },
      { href: "/features/echipamente", label: "Echipamente: calculator, tabletă, telefon" },
      { href: "/intrebari/conectare-casa-de-marcat", label: "Cum conectați casa de marcat" },
    ],
  },
  {
    slug: "conectare-casa-de-marcat",
    question: "Cum conectez casa de marcat la franchisetech?",
    label: "Conectarea casei de marcat",
    h1: "Cum conectați casa de marcat la franchisetech",
    metaTitle: "Cum conectez casa de marcat la programul POS",
    metaDescription:
      "Pașii pentru a conecta casa de marcat la franchisetech prin FiscalNet: instalare, adresa FiscalNet, test, apoi mod live. Configurarea este gratuită.",
    answer:
      "Instalați FiscalNet pe calculatorul de la casă și conectați-l la casa de marcat. În franchisetech, la pasul „Conectează casa fiscală” din configurarea contului, activați integrarea, alegeți modelul casei, lăsați adresa http://localhost:65400 (sau adresa calculatorului din rețea unde rulează FiscalNet) și apăsați „Verifică FiscalNet”. Exersați în modul test, apoi treceți pe modul live. După activare, aceleași setări sunt în Setări → Fiscal. Vă ajutăm gratuit la fiecare pas.",
    faqs: [
      {
        question: "Cât durează până la primul bon fiscal?",
        answer:
          "Garanția noastră: primul bon fiscal în 2 zile de la momentul în care ne dați meniul și acces la calculatorul la care este conectată casa de marcat, sau nu plătiți nimic. Garanția acoperă casele de marcat compatibile cu FiscalNet, cu licența FiscalNet activă. Dacă întârzierea ține de casa de marcat, licență sau internet, termenul se oprește până se rezolvă.",
      },
      {
        question: "Mă ajutați cu configurarea? Cât costă?",
        answer: `Configurarea este gratuită. Vă ajutăm să importați meniul, să verificați casa de marcat și licența FiscalNet și să faceți prima vânzare. Telefon și WhatsApp: ${SUPPORT_PHONE_DISPLAY}.`,
      },
      {
        question: "Pot testa fără să emit bonuri fiscale reale?",
        answer:
          "Da. Integrarea FiscalNet are un mod test în care nu se trimit bonuri reale. Treceți pe modul live doar când sunteți gata.",
      },
      {
        question: "Ce se întâmplă dacă FiscalNet nu răspunde?",
        answer:
          "Vânzarea se înregistrează oricum în franchisetech. În POS vedeți ce bonuri au rămas de emis, ca să le emiteți după ce FiscalNet răspunde din nou.",
      },
      {
        question: "Există și o variantă fără conexiune directă?",
        answer:
          "Da, modul fișier: franchisetech descarcă un fișier TXT pentru fiecare vânzare, mișcare de numerar sau închidere de zi, iar dumneavoastră îl salvați în folderul Bonuri al FiscalNet. Conexiunea directă este varianta recomandată.",
      },
    ],
    links: [
      { href: "/help/romania-fiscalnet", label: "Ghid complet FiscalNet" },
      { href: "/features/setup-onboarding", label: "Cum decurge configurarea" },
      { href: "/intrebari/pos-in-browser-bon-fiscal", label: "De ce cere browserul permisiune" },
    ],
  },
  {
    slug: "pos-in-browser-bon-fiscal",
    question: "Există un POS în browser care emite bon fiscal?",
    label: "POS în browser cu bon fiscal",
    h1: "POS în browser care emite bon fiscal",
    metaTitle: "POS în browser cu bon fiscal în România",
    metaDescription:
      "franchisetech rulează în browser pe calculatorul de la casă și emite bonul fiscal prin FiscalNet. Ce instalați, ce echipament folosiți și ce vedeți de pe telefon.",
    answer:
      "Da. franchisetech este un POS care rulează în browser (de exemplu Chrome sau Edge) pe calculatorul de la casă. Singurul program instalat local este driverul FiscalNet, care emite bonul pe casa de marcat. Stocul, rețetele și rapoartele le deschideți din orice browser, iar cifrele zilei și de pe telefon.",
    faqs: [
      {
        question: "Pe ce rulează franchisetech?",
        answer:
          "Vânzarea cu bon fiscal: pe calculatorul de la casă, cu FiscalNet instalat. Pe tabletă rulează POS-ul în browser, dar bonul fiscal are nevoie de FiscalNet și de casa de marcat configurate local. Back-office-ul (stoc, recepții, rețete, rapoarte) merge pe orice laptop sau desktop. Pe telefon vedeți rapoartele, nu vindeți la tejghea.",
      },
      {
        question: "Trebuie să instalez ceva?",
        answer:
          "Doar FiscalNet, dacă emiteți bonuri fiscale. franchisetech în sine se deschide în browser, fără instalare.",
      },
      {
        question: "De ce browserul îmi cere „permisiune” pentru casa de marcat?",
        answer:
          "Chrome și Edge cer acordul când un site vrea să vorbească cu un program de pe același calculator, cum este FiscalNet. Apăsați „Permite” în fereastra de lângă bara de adrese. Dacă ați blocat din greșeală, permisiunea se schimbă din iconița din stânga adresei site-ului.",
      },
      {
        question: "Unde sunt datele mele?",
        answer:
          "Vânzările, produsele și rapoartele sunt în cloud, în contul firmei. Serverul franchisetech nu vorbește direct cu casa de marcat; bonul pleacă din browserul casierului către FiscalNet.",
      },
    ],
    links: [
      { href: "/features/pos", label: "Ecranul de vânzare" },
      { href: "/features/echipamente", label: "Echipamente" },
      { href: "/intrebari/pos-fara-internet", label: "Ce se întâmplă fără internet" },
    ],
  },
  {
    slug: "pret-pos-cafenea",
    question: "Cât costă franchisetech?",
    label: "Preț și perioadă de probă",
    h1: "Cât costă franchisetech",
    metaTitle: "Cât costă un program POS pentru cafenea",
    metaDescription: `Pro ${eur(pro.price)}/lună pentru o locație, Multi ${eur(multi.price)}/lună. ${TRIAL_DAYS} zile de probă fără card, configurare gratuită. Licența FiscalNet se plătește separat.`,
    answer: `Planul Pro costă ${eur(pro.price)} pe lună pentru o locație (${eur(pro.annualPrice)} pe lună cu plata anuală). Planul Multi costă ${eur(multi.price)} pe lună cu prima locație inclusă (${eur(multi.annualPrice)} pe lună anual), plus ${EXTRA_LOCATION} pe lună pentru fiecare locație în plus. Începeți cu ${TRIAL_DAYS} zile de Pro gratuit, fără card. Configurarea este gratuită. Separat plătiți licența FiscalNet, direct furnizorului ei.`,
    faqs: [
      {
        question: "Există perioadă de probă gratuită? Cereți card?",
        answer: `Da: ${TRIAL_DAYS} zile cu toate funcțiile Pro, fără card.`,
      },
      {
        question: "Ce se întâmplă după perioada de probă?",
        answer:
          "Puteți vinde și emite bonuri fiscale în continuare. Stocul, rețetele și exporturile pentru contabil cer un abonament Pro sau Multi.",
      },
      {
        question: "Prețul include TVA?",
        answer:
          "SALUT TECH SRL, firma care operează franchisetech, nu este plătitoare de TVA, deci prețul afișat este prețul final.",
      },
      {
        question: "Există contract pe termen lung?",
        answer: "Nu. Plată lunară sau anuală, anulare oricând. Utilizatori nelimitați pe planurile plătite.",
      },
      {
        question: "Cât costă pentru două locații?",
        answer: `Pe planul Multi: ${eur(multi.price)} pe lună pentru prima locație plus ${EXTRA_LOCATION} pe lună pentru a doua. Locațiile în plus se adaugă la cerere.`,
      },
      {
        question: "Ce alte costuri am în afară de abonament?",
        answer: `Licența FiscalNet: ${FISCALNET_PRO_YEARLY} pe an pentru o casă de marcat (FiscalNet PRO, driverfiscal.ro, verificat la ${FISCALNET_PRICE_CHECKED}), plătită furnizorului FiscalNet. Casa de marcat compatibilă o aveți deja sau o cumpărați separat. Nu există taxă de configurare.`,
      },
    ],
    links: [
      { href: "/pricing", label: "Pagina de prețuri" },
      { href: "/signup?plan=growth", label: `Începeți ${TRIAL_DAYS} zile gratuit` },
      { href: "/compare", label: "Comparații cu alte programe" },
    ],
  },
  {
    slug: "pos-fara-internet",
    question: "Ce se întâmplă cu POS-ul dacă pică internetul?",
    label: "Fără internet",
    h1: "Ce se întâmplă dacă pică internetul",
    metaTitle: "POS cafenea fără internet: ce se întâmplă",
    metaDescription:
      "Cu POS-ul deja deschis, franchisetech vinde mai departe fără internet: până la 200 de vânzări într-o coadă locală, trimise automat când revine conexiunea.",
    answer:
      "Dacă POS-ul era deja deschis, vindeți mai departe. Vânzările intră într-o coadă locală în browser, de maximum 200 de vânzări, și se trimit automat când revine internetul. Înregistrarea vânzării și emiterea bonului fiscal sunt pași separați: bonul depinde de FiscalNet și de casa de marcat de pe calculatorul local, iar în POS vedeți ce a rămas de emis.",
    faqs: [
      {
        question: "Se emite bonul fiscal fără internet?",
        answer:
          "Bonul pleacă din browser către FiscalNet pe același calculator, deci nu trece prin serverul nostru. Dacă FiscalNet sau casa de marcat nu răspund, vânzarea rămâne înregistrată și o vedeți în POS ca bon rămas de emis.",
      },
      {
        question: "Ce se întâmplă când coada locală e plină?",
        answer:
          "La 200 de vânzări în așteptare, POS-ul refuză vânzări noi în coadă și vă spune, în loc să piardă vânzări pe ascuns.",
      },
      {
        question: "Pot deschide POS-ul dacă nu am internet de la început?",
        answer:
          "Modul offline este pentru întreruperi scurte, cu POS-ul deja deschis. Pentru a porni ziua aveți nevoie de conexiune.",
      },
    ],
    links: [
      { href: "/features/offline", label: "Modul offline pe larg" },
      { href: "/intrebari/pos-in-browser-bon-fiscal", label: "Cum funcționează POS-ul în browser" },
    ],
  },
  {
    slug: "e-factura-saga-contabil",
    question: "Cum ajung datele din POS la contabil, în SAGA și în e-Factura?",
    label: "e-Factura, SAGA și contabil",
    h1: "e-Factura, export SAGA și datele pentru contabil",
    metaTitle: "POS cu export SAGA și e-Factura pentru cafenea",
    metaDescription:
      "franchisetech exportă recepțiile (NIR) și ieșirile în XML pentru SAGA, generează facturi XML CIUS-RO pentru e-Factura și îi dă contabilului acces gratuit, doar citire.",
    answer:
      "franchisetech exportă recepțiile (NIR) și ieșirile în formatul XML pe care îl importă SAGA. Facturile emise din aplicație se generează ca XML CIUS-RO validat; trimiterea directă în e-Factura (SPV) se activează la cerere, pe firmă, după conectarea la ANAF. Contabilul primește acces gratuit, doar pentru citire, într-un portal separat.",
    faqs: [
      {
        question: "Programul exportă în SAGA?",
        answer:
          "Da. Exportul pentru SAGA produce fișiere XML separate pentru intrări (NIR) și ieșiri. Exporturile pentru contabil fac parte din planurile Pro și Multi.",
      },
      {
        question: "Pot trimite facturi în e-Factura?",
        answer:
          "Facturile emise din franchisetech se pot genera ca XML validat conform CIUS-RO. Trimiterea directă la ANAF se activează la cerere pentru firma dumneavoastră și cere conectarea contului ANAF (SPV) din Setări.",
      },
      {
        question: "Ce vede contabilul?",
        answer:
          "Îl invitați din aplicație cu emailul lui. Contabilul are acces gratuit, doar pentru citire, nu ocupă un loc plătit și nu poate modifica vânzări, stoc sau setări.",
      },
      {
        question: "Ce este raportul Z și cine îl poate face?",
        answer:
          "Raportul Z închide ziua fiscală pe casa de marcat și arată totalurile pe metode de plată și cote de TVA. În franchisetech îl rulează proprietarul sau managerul, niciodată automat, iar aplicația împiedică rularea lui de două ori pentru aceeași sesiune de casă.",
      },
    ],
    links: [
      { href: "/pentru-contabili", label: "Pentru contabili" },
      { href: "/help/romania-efactura", label: "Ghid e-Factura" },
      { href: "/features/z-report", label: "Raportul Z și închiderea casei" },
    ],
  },
  {
    slug: "pos-cafenea-bar-crama",
    question: "Pentru ce fel de local este franchisetech?",
    label: "Cafenea, bar, cramă",
    h1: "POS pentru cafenea, bar sau cramă",
    metaTitle: "POS pentru cafenea, bar și cramă (wine bar)",
    metaDescription:
      "Pentru cine e franchisetech: cafenele, baruri, crame, restaurante și cofetării mici din România, cu 1–3 locații. Ce face și ce nu face.",
    answer:
      "franchisetech este făcut pentru localuri mici din România care vând ce prepară sau toarnă: cafenele, baruri, crame (wine bar), restaurante, cofetării și take-away, cu una până la trei locații. Aveți într-un singur loc vânzarea cu bon fiscal prin FiscalNet, stocul, rețetele cu cost, închiderea casei și rapoartele pentru contabil.",
    faqs: [
      {
        question: "Merge pentru o cramă sau un wine bar cu vin la pahar?",
        answer:
          "Da. Stocul se ține în unitatea aleasă (de exemplu ml, litru, sticlă sau bucată), iar un vin vândut la pahar poate avea o rețetă cu cantitatea turnată. Aplicația nu convertește automat între unități: dacă vinul e în stoc în ml, rețeta paharului se scrie tot în ml (de exemplu 150 ml).",
      },
      {
        question: "Ce nu face franchisetech?",
        answer:
          "Nu este casă de marcat: bonul fiscal îl emite casa de marcat prin FiscalNet. Nu include terminal de plată cu cardul. Nu ține contabilitatea și nu înlocuiește contabilul sau consultanța fiscală.",
      },
      {
        question: "Care e diferența față de Ebriza sau Boogit?",
        answer:
          "Am scris comparații separate, cu ce oferă fiecare în plus, la franchisetech.ro/compare/ebriza și franchisetech.ro/compare/boogit.",
      },
    ],
    links: [
      { href: "/industries/cafes", label: "Pentru cafenele" },
      { href: "/industries", label: "Toate tipurile de local" },
      { href: "/industries/patisserie-bakery", label: "Pentru cofetării" },
      { href: "/compare", label: "Comparații" },
    ],
  },
];

export function getAnswerPage(slug: string): AnswerPage | undefined {
  return ANSWER_PAGES.find((p) => p.slug === slug);
}

export function answerPath(slug: string): string {
  return `${ANSWERS_HUB_PATH}/${slug}`;
}

/** Answer pages shown as the Romanian homepage FAQ; app/page.tsx emits the same set as FAQPage JSON-LD. */
const HOME_FAQ_SLUGS = [
  "pos-fiscalnet",
  "case-de-marcat-compatibile",
  "conectare-casa-de-marcat",
  "pret-pos-cafenea",
  "pos-fara-internet",
  "e-factura-saga-contabil",
];

export function homeFaqPages(): AnswerPage[] {
  return HOME_FAQ_SLUGS.map((slug) => getAnswerPage(slug)!);
}
