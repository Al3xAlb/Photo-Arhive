---
name: Arhivă foto
description: Organizarea și pregătirea albumelor foto pentru livrare către clienți.
colors:
  amber-label: "#e8a43d"
  ink-blue: "#202a31"
  archive-paper: "#f4eddc"
  bright-paper: "#faf7ef"
  workbench: "#e0e4df"
  studio-sage: "#53766e"
  muted-ink: "#617077"
  paper-rule: "#c9c9bd"
typography:
  display:
    fontFamily: "-apple-system, BlinkMacSystemFont, Segoe UI, sans-serif"
    fontSize: "clamp(26px, 2.3vw, 34px)"
    fontWeight: 680
    lineHeight: 1.1
    letterSpacing: "-0.035em"
  title:
    fontFamily: "-apple-system, BlinkMacSystemFont, Segoe UI, sans-serif"
    fontSize: "15px"
    fontWeight: 670
    lineHeight: 1.25
    letterSpacing: "-0.02em"
  body:
    fontFamily: "-apple-system, BlinkMacSystemFont, Segoe UI, sans-serif"
    fontSize: "15px"
    fontWeight: 400
    lineHeight: 1.5
  button:
    fontFamily: "-apple-system, BlinkMacSystemFont, Segoe UI, sans-serif"
    fontSize: "13px"
    fontWeight: 650
    lineHeight: 1.4
  field:
    fontFamily: "-apple-system, BlinkMacSystemFont, Segoe UI, sans-serif"
    fontSize: "12px"
    fontWeight: 400
    lineHeight: 1.4
  label:
    fontFamily: "ui-monospace, SFMono-Regular, Menlo, Consolas, monospace"
    fontSize: "10px"
    fontWeight: 400
    lineHeight: 1.4
    letterSpacing: "0.1em"
rounded:
  label: "2px"
  control: "3px"
  round: "50%"
spacing:
  xs: "4px"
  sm: "8px"
  md: "12px"
  lg: "18px"
  xl: "24px"
components:
  button-primary:
    backgroundColor: "{colors.amber-label}"
    textColor: "{colors.ink-blue}"
    rounded: "{rounded.control}"
    padding: "0 15px"
    height: "42px"
    typography: "{typography.button}"
  button-outline:
    backgroundColor: "transparent"
    textColor: "{colors.bright-paper}"
    rounded: "{rounded.control}"
    padding: "0 10px"
    height: "42px"
    typography: "{typography.button}"
  search-field:
    backgroundColor: "#f5f5ee"
    textColor: "{colors.ink-blue}"
    rounded: "{rounded.control}"
    padding: "0 11px"
    height: "42px"
    typography: "{typography.field}"
  jacket:
    backgroundColor: "{colors.archive-paper}"
    textColor: "{colors.ink-blue}"
    rounded: "{rounded.label}"
    padding: "12px 13px"
  navigation-active:
    backgroundColor: "{colors.archive-paper}"
    textColor: "{colors.ink-blue}"
    rounded: "{rounded.control}"
    padding: "11px"
    height: "42px"
  filter-selected:
    backgroundColor: "{colors.bright-paper}"
    textColor: "{colors.ink-blue}"
    rounded: "{rounded.label}"
    padding: "0 10px"
    height: "31px"
---

# Design System: Arhivă foto

## Overview

**Creative North Star: „Plicul de laborator”**

Interfața pornește de la plicul de comandă dintr-un laborator foto: fiecare eveniment are un dosar ușor de identificat, iar etichetele de arhivă păstrează clientul, data și starea aproape de fotografii. Titlul „Arhivă foto” descrie spațiul de lucru; nu stabilește un nume de brand.

Atmosfera este ordonată, tactilă și directă. Hârtia deschisă stă pe un banc albastru-cerneală, iar chihlimbarul marchează operațiile și reperele care cer atenție. Suprafețele se separă mai ales prin ton și contur. Fotografiile demonstrative sunt marcate ca exemple; nu reprezintă albume reale ale clienților.

**Key Characteristics:**
- Dosare de eveniment inspirate de plicuri de laborator și fișe de arhivă.
- Albastru-cerneală, hârtie de arhivă și chihlimbar de etichetă.
- Interfață utilitară, cu text de lucru și acțiuni lângă fiecare album.

## Colors

Paleta alătură tonuri de banc și hârtie, cu un accent chihlimbariu folosit pentru marcaje și acțiuni.

### Primary
- **Chihlimbar de etichetă**: evidențiază acțiunea principală, reperele de dosar și starea activă.

### Secondary
- **Salvie de studio**: susține indicii de stare și accentele secundare.

### Neutral
- **Albastru-cerneală**: navigație, text principal și suprafața de lucru închisă.
- **Hârtie de arhivă**: dosare, câmpuri de lucru și componente cu material de hârtie.
- **Hârtie luminoasă**: suprafețe de interfață, bară de navigare și controale active.
- **Banc de lucru**: fundalul principal, care separă dosarele de navigație.
- **Cerneală estompată**: metadate, explicații și text secundar.
- **Regulă de hârtie**: contururi și separatoare cu contrast redus.

**The Amber Mark Rule.** Folosește chihlimbarul pentru acțiuni și repere, nu ca fundal general al dosarelor.

## Typography

**Display Font:** sistem UI (`-apple-system`, `BlinkMacSystemFont`, `Segoe UI`, sans-serif)  
**Body Font:** aceeași familie sans-serif de sistem  
**Label/Mono Font:** `ui-monospace`, `SFMono-Regular`, `Menlo`, `Consolas`, monospace

**Character:** sans-serif-ul de sistem păstrează interfața familiară și ușor de parcurs; mono este rezervat codurilor de dosar, datelor și etichetelor de arhivă.

### Hierarchy
- **Display** (680, `clamp(26px, 2.3vw, 34px)`, 1.1): titlurile principale ale spațiului de lucru.
- **Headline** (640, 18–23px): titlurile panourilor și dialogurilor.
- **Title** (620–670, 12–18px): numele clientului, evenimentului și acțiunile.
- **Body** (400, 12–15px, 1.5): descrieri și instrucțiuni; explicațiile lungi se limitează la aproximativ 63ch.
- **Label** (400–700, 9–10px, mono, spațiere 0.1em): coduri, date, categorii și marcaje demonstrative.

**The Data Has a Voice Rule.** Folosește mono pentru informații indexate și sans-serif pentru instrucțiuni și conținut de citit.

## Layout

Pe ecrane late, o șină de navigație de 238px încadrează indexul; zona principală împarte albumele și starea conexiunii în coloane. Sub 1280px, coloana de stare trece sub lista de albume pentru a păstra loc pentru metadate și acțiuni. Sub 820px, navigația devine o bară deasupra conținutului; sub 680px, fiecare dosar devine o compoziție în două coloane, iar navigația se așază pe două rânduri.

Ritmul folosește pași scurți de 4–12px în controale și grupuri, 18–24px între grupuri și margini mai largi în jurul secțiunilor. Rândurile de album rămân dense, dar păstrează previzualizarea, clientul, evenimentul, starea și acțiunile în aceeași unitate.

**The Album Stays Together Rule.** La responsive, rearanjează detaliile dintr-un dosar fără să separi fotografia de client, eveniment și acțiuni.

## Elevation & Depth

Sistemul este în principal plat, diferențiat prin tonuri de hârtie, contururi și forma pliului din colțul dosarului. Umbrele sunt rare: o elevare discretă pentru selecția filtrului, intrarea unui dosar nou și mesajele temporare.

### Shadow Vocabulary
- **Filtru selectat** (`0 1px 2px rgba(32, 42, 49, 0.12)`) și **dosar nou** (`0 1px 2px rgba(32, 42, 49, 0.08)`): separare minimă de pe suprafața bancului.
- **Mesaj temporar** (`0 8px 24px rgba(23, 32, 36, 0.2)`): ține toastul deasupra conținutului fără să îl confunde cu un dosar.

**The Paper, Not Glass Rule.** Arată adâncimea prin contrastul dintre hârtie și banc; nu folosi blur decorativ.

## Shapes

Butoanele, câmpurile și marginile dosarelor folosesc colțuri aproape drepte (2–3px). Punctele de stare și monogramele sunt circulare; colțul pliat al dosarului și banda perforată a fotografiei furnizează geometria specifică arhivei. Contururile subțiri definesc marginile fără rame decorative groase.

## Components

### Buttons
- **Shape:** dreptunghiuri cu colțuri discret rotunjite (3px).
- **Primary:** chihlimbar cu text albastru-cerneală; înălțime de 42px și spațiere orizontală de 15px.
- **Hover / Focus:** schimbare tonală scurtă; contur de focus vizibil de 3px în chihlimbar.
- **Secondary:** contur transparent pe suprafața închisă sau hârtie, în funcție de context.

### Chips
- **Style:** etichete de hârtie sau linii subțiri; statusurile combină textul cu un punct colorat.
- **State:** filtrul selectat capătă o suprafață deschisă; stările „În lucru” și „Pregătit” păstrează text explicit și nu se bazează doar pe culoare.

### Cards / Containers
- **Corner Style:** 2px pentru dosarele de arhivă.
- **Background:** hârtie de arhivă pe bancul de lucru; panoul de conexiune folosește albastru-cerneală.
- **Shadow Strategy:** aproape plat; vezi Elevation & Depth.
- **Border:** contur fin de hârtie pentru separarea dosarelor.
- **Internal Padding:** 12–13px pentru rândurile de album; 18–24px pentru panouri și dialoguri.

### Inputs / Fields
- **Style:** câmp deschis cu contur subțire și colț de 3px.
- **Focus:** schimbă conturul și afișează un indicator de focus de 2–3px.
- **Error / Disabled:** stările pentru integrarea reală nu sunt încă implementate; demo-ul explică explicit când stocarea nu este conectată.

### Navigation

Navigația folosește text sans-serif de 12–13px și pictograme lineare de 18px. Elementul activ devine o etichetă de hârtie deschisă pe fundalul închis. Pe mobil, șina laterală se transformă într-o bară compactă deasupra conținutului.

### Dosar de eveniment

Fiecare dosar reunește fotografia demonstrativă, codul de arhivă, clientul, evenimentul, data, starea și acțiunile. Colțul pliat, banda perforată de sub fotografie și eticheta „EXEMPLU” definesc componenta; la ecrane mici, acțiunile ocupă o bandă proprie.

## Do's and Don'ts

### Do:
- **Do** păstrează clientul, evenimentul și acțiunile în același dosar de album.
- **Do** folosește chihlimbarul pentru repere și acțiuni, iar hârtia pentru suprafețele de lucru.
- **Do** etichetează vizibil orice conținut demonstrativ.
- **Do** menține vizibile starea Google Drive și limitele funcționale ale demo-ului.

### Don't:
- **Don't** prezenta albume demonstrative ca date reale ale clienților.
- **Don't** sugera că fotografiile au fost încărcate sau linkurile private au fost create când Drive nu este conectat.
- **Don't** separa metadatele și acțiunile unui album de fotografia care îl identifică.
