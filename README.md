# Vaktlag på huset

Interaktivt verktøy for å visualisere sykehusets vaktlag: kompetanse, oppgaver,
tidsdekning gjennom døgnet og sårbarhet. Bygget for planlegging og diskusjon av
løsningsmodeller (leder, tillitsvalgt/verneombud, sårbarhetsanalyse).

Klientside-app — all tilstand lagres lokalt i nettleseren (`localStorage`).
Ingen server, innlogging eller pasientdata.

## Funksjonalitet

- **Tavle** — hvert vaktlag er et kort. Dra oppgaver fra oppgavebiblioteket inn
  på riktig vaktlag, flytt dem mellom vaktlag, rediger kompetanse
  (OL, LiS2/3, LiS1, AKS, sykepleier, helsesekretær, helsefagarbeider, egendefinert),
  sett tidsdekning pr. time (ikke dekket → til stede → hjemmevakt), og se vektet
  vaktlengde (hjemmevakt teller 1:4).
- **Tidslinje** — døgnmatrise 0–23 i to moduser: *Vaktlinjer* (fargelagt etter
  kompetanse) og *Oppgaver* (antall til stede som dekker hver oppgave pr. time).
  Sumrader nederst: leger til stede, på hjemmevakt, og en valgbar yrkesgruppe.
- **Sammenlign** — to scenarier (eller «Nåværende») side ved side med nøkkeltall
  og differanse: bemanning, natt-bemanning, tariff-vakttimer (hverdag 17–07 og
  helg), timer pr. kompetansenivå, sårbarheter, og hvem som jobber etter kl 20.
  Kan filtreres på gruppe og kompetanse.
- **Oppgavebibliotek** — redigerbart oppgaveregister (navn, beskrivelse, kategori,
  kritisk-flagg, krav). Forberedt for fremtidig synk mot en nasjonal oppgavemodell.
- **Dagtyper** — Hverdag / Helg / egendefinerte, hver med egen bemanning. Kan
  eventuelt ha helt forskjellige vaktlag pr. dagtype («egne vaktlag pr. dag»).
- **Sårbarhet** — regelbasert, tidfestet analyse (belastning, minimumsbemanning,
  LiS1 alene om kritisk oppgave, manglende backup, manglende dekning). Reglene
  kan skrus av/på og justeres, og lagres med scenariet.
- **Utgangspunkt** — innebygde maler som kan hentes fra verktøylinjen og erstatter
  gjeldende oppsett (kan angres): *Utgangspunkt 1* (dagens skisse) og *Utgangspunkt 2*
  — sistnevnte modellerer et felles AMM + generell indremedisin-vaktlag, der
  døgnkontinuerlige vaktlag er delt i to tilstedeværelses-segmenter (dag 08–20 + natt
  19–09) på både hverdag og helg. Definisjonene ligger i `src/App.tsx`
  (`defaultLines()` / `justert1bLines()`) og kan endres og redeployes.
- **Kompakt visning** — valg i både Tavle og Tidslinje (Full / Kompakt) som
  komprimerer hver vaktlinje til bare navn + farge og skjuler kompetanse, oppgaver
  og dekningstekst under. Nyttig for oversikt over mange linjer på prosjektor.
- Angre/gjenta, navngitte scenarier, og lagring i nettleseren.

## Kjøre lokalt

```bash
npm install
npm run dev      # utviklingsserver på http://localhost:5173
```

Andre kommandoer:

```bash
npm run build     # typecheck + produksjonsbygg til dist/
npm run preview   # forhåndsvis produksjonsbygget
npm run typecheck # kun typesjekk
```

## Deploy til Vercel

Appen er et statisk Vite-bygg og deployes uten konfigurasjon:

- Framework preset: **Vite** (autodetekteres)
- Build command: `npm run build`
- Output directory: `dist`

Koble repoet til Vercel, eller kjør `vercel` fra rotmappen. Ettersom alt kjører i
nettleseren trengs ingen miljøvariabler. (Backend, HelseID-innlogging og sentral
lagring kan senere legges til som Vercel-serverless-funksjoner uten å bytte hosting.)

## Teknologi & struktur

- **React 18 + TypeScript + Vite**.
- `src/App.tsx` — hele applikasjonen (én komponent). Inneholder datamodellen,
  mutasjoner (med angre/gjenta), `computeVulns` (sårbarhetsregler),
  `metricsFor` (nøkkeltall for sammenligning) og `renderVals` (utleder alle
  visningsverdier), samt JSX for de fire visningene.
- `src/css.ts` — liten hjelper som gjør inline CSS-tekst om til React-stilobjekter.
- Standarddata (vaktlag, oppgaver, kompetansenivåer, grupper) ligger som
  konstanter i `App.tsx`.

Designet ble prototypet i Claude Design. Den opprinnelige prototypen og
samtale-loggen finnes under `project/` og `chats/` for referanse.
