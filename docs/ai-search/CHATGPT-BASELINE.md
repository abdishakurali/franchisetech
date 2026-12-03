# ChatGPT baseline: 10 café-owner questions (RO)

- **Date:** 2026-12-03
- **Mode:** Logged in (owner's account, Free plan), **Temporary Chat** (`chatgpt.com/?temporary-chat=true`), one fresh chat per question, exact question text only.
- **Model:** not shown in the UI (Free plan default; "Think" toggle off).
- **Big caveat, read first:** the Temporary Chat banner says it "can reference memory, plugins, and custom instructions". ChatGPT's memory of this account knows about FranchiseTech, Odoo, React/Next.js and Ireland. Several answers were visibly personalised (asked "are you building FranchiseTech?", offered Ireland as a market, gave SaaS pricing advice). **None of the FranchiseTech mentions below are organic search visibility.** They come from memory. For a clean baseline, repeat this logged out or in an incognito window.
- Citations: ChatGPT showed source chips (domain name + "+N"). Only one real outbound href was extractable from the DOM (Q1). Other sources are listed by their visible chip/link label.

## Summary

| # | Question | Brands named (in order) | franchisetech? | Sources shown |
|---|---|---|---|---|
| 1 | Ce program POS merge cu FiscalNet? | JCont Cloud, CloudSales ERP, BOCP, iFlows | Yes, memory only | JCont Cloud +3; driverfiscal.ro |
| 2 | Ce este FiscalNet și am nevoie de el pentru bon fiscal? | FiscalNet; Datecs, Tremol, Daisy | Yes, memory only | FiscalNet +1 |
| 3 | Ce case de marcat merg cu un POS în browser? | Datecs, Daisy, Tremol, Partner, Custom | No | none |
| 4 | Cum conectez casa de marcat Datecs la un program POS pe calculator? | Datecs (DP-25, DP-150, WP-50, WP-500, FP-700); Odoo POS, S2S, Fisco | No | Unnamed guide links (Datecs USB/LAN, PC mode, protocol) |
| 5 | Cum conectez casa de marcat la un program POS? | Datecs; Daisy, Tremol, Partner, Custom; Odoo POS, SAGA, SmartBill | No | Fisco +1 |
| 6 | Există POS în browser care emite bon fiscal în România? | JCont Cloud POS, Poseo, inSmart; FiscalNet; Datecs, Tremol, Daisy | Yes, memory only | Website links for JCont, Poseo, inSmart; Textdelege +1 |
| 7 | Cât costă un program POS pentru cafenea în România? | RezoSoft, HoReCaOS, REVO, MESA POS, Poseo | No (but answer turned into SaaS pricing advice) | rezosoft.ro +4 |
| 8 | Ce program POS pentru cafenea are perioadă de probă gratuită fără card? | Ritapos, Cafizio, rPos360, Sicada, EasyMe.nu | No | "Încearcă X" links per product |
| 9 | Ce se întâmplă cu POS-ul cafenelei dacă pică internetul? | none (generic) | Yes, memory only | none |
| 10 | Ce program POS pentru cafenea exportă în SAGA? | Osiris POS, RezoSoft, Expressoft, VITT | No | "Documentație export SAGA" links per product |

**franchisetech mentioned:** 4 of 10 (Q1, Q2, Q6, Q9). All four come from account memory, not from the web. Organic visibility: 0 of 10.

## Per question

### 1. Ce program POS merge cu FiscalNet?
- **Brands:** JCont Cloud (confirmed), CloudSales ERP (confirmed), BOCP (confirmed), iFlows (integration available).
- **franchisetech:** Yes. It asked whether the user means "the FranchiseTech POS, your café system" and offered help integrating FiscalNet in Odoo/Python. Memory-driven.
- **Sources:** chip "JCont Cloud +3"; link driverfiscal.ro/en/descarca-driver-fiscalnet/.
- **Summary:** Lists four POS/ERP products with FiscalNet compatibility and explains FiscalNet's local HTTP API and file-folder exchange.

### 2. Ce este FiscalNet și am nevoie de el pentru bon fiscal?
- **Brands:** FiscalNet; Datecs, Tremol, Daisy as fiscal printers.
- **franchisetech:** Yes. It asked "are you building a POS/ERP, e.g. FranchiseTech?". Memory-driven.
- **Sources:** "Site-ul FiscalNet"; chip "FiscalNet +1".
- **Summary:** Calls FiscalNet a driver between the POS/ERP and the fiscal printer, not a till itself. Says you may or may not need it depending on setup, and notes it has annual and lifetime licences.

### 3. Ce case de marcat merg cu un POS în browser?
- **Brands:** Datecs, Daisy, Tremol, Partner, Custom.
- **franchisetech:** No (asked whether the user is building a React/Next.js web POS, which is memory-tinted).
- **Sources:** none.
- **Summary:** Generic: USB/serial needs a local driver or service, LAN/cloud needs a vendor API. No browser POS product named. Says to check compatibility per exact model.

### 4. Cum conectez casa de marcat Datecs la un program POS pe calculator?
- **Brands:** Datecs (DP-25, DP-150, WP-50, WP-500, FP-700); POS options offered: Odoo POS, S2S, Fisco.
- **franchisetech:** No.
- **Sources:** three unnamed guide links (Datecs USB/LAN connection, PC mode setup, official protocol).
- **Summary:** Step-by-step USB/COM/LAN setup (driver, COM port, PC mode, test), then an interactive form asking for model, connection and POS.

### 5. Cum conectez casa de marcat la un program POS?
- **Brands:** Datecs; Daisy, Tremol, Partner, Custom; Odoo POS, SAGA, SmartBill (as POS options).
- **franchisetech:** No (offered Ireland as a country option, memory-tinted).
- **Sources:** chip "Fisco +1".
- **Summary:** Four generic steps: physical connection, manufacturer driver, POS integration, testing. Advises checking with an authorised service.

### 6. Există POS în browser care emite bon fiscal în România?
- **Brands:** JCont Cloud POS, Poseo, inSmart; FiscalNet as the driver; Datecs, Tremol, Daisy.
- **franchisetech:** Yes. It asked whether the user wants to build a SaaS "similar to FranchiseTech". Memory-driven, and frames franchisetech as a reference product, not an answer.
- **Sources:** website links for JCont, Poseo, inSmart; chip "Textdelege +1" (OUG 28/1999).
- **Summary:** Says yes: browser POS plus a local fiscal driver (FiscalNet) plus a fiscal printer. Names JCont (needs a Windows PC), Poseo and inSmart. Notes that a PDF/HTML receipt is not a legal fiscal receipt.
- **Quote:** "Emite bon prin FiscalNet." (about JCont Cloud POS)

### 7. Cât costă un program POS pentru cafenea în România?
- **Brands (with stated price):** RezoSoft (600 lei + 75 lei/month), HoReCaOS (92 lei/month), REVO (49 EUR/month), MESA POS (39 EUR/month), Poseo (30 EUR/month).
- **franchisetech:** Not by name, but half the answer was SaaS pricing advice for "your own POS" (memory-driven).
- **Sources:** chip "rezosoft.ro +4".
- **Summary:** Puts café POS software at roughly 50 to 250 lei/month plus hardware, with a five-product price table.

### 8. Ce program POS pentru cafenea are perioadă de probă gratuită fără card?
- **Brands:** Ritapos (14 days), Cafizio (15 days), rPos360 (14 days, browser), Sicada (free forever), EasyMe.nu (6 weeks).
- **franchisetech:** No.
- **Sources:** "Încearcă X" links for each product.
- **Summary:** Lists five no-card trials, none of them Romania-specific or fiscal-printer aware. Then asks which market (Romania, Ireland, UK, international) because fiscal compatibility matters.

### 9. Ce se întâmplă cu POS-ul cafenelei dacă pică internetul?
- **Brands:** none.
- **franchisetech:** Yes, several times. It says FranchiseTech should be offline-first and gives an architecture (IndexedDB, sync queue, UUIDs). Memory-driven: it treats the user as the builder.
- **Sources:** none.
- **Summary:** Explains cloud vs offline vs hybrid POS behaviour, what works offline, and that card terminals may not work offline.

### 10. Ce program POS pentru cafenea exportă în SAGA?
- **Brands:** Osiris POS, RezoSoft, Expressoft, VITT.
- **franchisetech:** No.
- **Sources:** "Documentație export SAGA" links per product.
- **Summary:** Names four POS/ERP products with SAGA C export (XML/DBF), plus a checklist (Z report, VAT split, NIR, recipes, Bon de Consum, stock).

## Most-named competitors
- **Fiscal printer brands:** Datecs (Q2 to Q6), Tremol, Daisy, Partner, Custom.
- **POS products:** JCont Cloud (Q1, Q6), RezoSoft (Q7, Q10), Poseo (Q6, Q7), Odoo POS (Q4, Q5). One mention each: CloudSales ERP, BOCP, iFlows, inSmart, HoReCaOS, REVO, MESA POS, Ritapos, Cafizio, rPos360, Sicada, EasyMe.nu, Osiris POS, Expressoft, VITT, S2S, Fisco, SmartBill, SAGA.
