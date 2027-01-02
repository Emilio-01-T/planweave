# Analisi del sorgente e punti di estensione

Analisi della base `32ddff0953b399af52ca654871b0f03a486732ae` (`0.29.64`).
Il [piano generale](piano-web-app.md) descrive il prodotto e la regola di
direzione: **estendere Plannotator senza riscrivere né duplicare i suoi moduli**.

La precedente impostazione Planweave, con server e frontend paralleli, è stata
eliminata con il reset alla base originale. Questo documento descrive solo il
codice nativo e come collegarlo al server centrale.

## Mappa dei moduli nativi

| Area | File e moduli | Cosa esiste già | Cosa collegare al server centrale |
|---|---|---|---|
| Server piano | `packages/server/index.ts` (`startPlannotatorServer`), `apps/pi-extension/server/` | API `/api/plan`, versioni, draft, decisione, annotazioni esterne, Ask AI, upload, archivio | Contesto progetto/revisione persistente, ID e link stabili, decisione e consegna durevoli, mount su URL del nuovo host |
| Server review | `packages/server/review.ts` (`startReviewServer`) | Diff Git/PR, snapshot, commenti per riga, guide, azioni Git, draft, external annotations | Persistenza del diff e della base, mount per progetto, riapertura senza plugin attivo e dopo cambio branch |
| Server annotate | `packages/server/annotate.ts` (`startAnnotateServer`) | Documenti, bundle, HTML, diagrammi, versioni, draft, feedback, gate | Documenti e versioni persistiti nel progetto, mount centrale, collegamento documenti multipli |
| Server Inbox | `packages/server/inbox.ts` (`startInboxServer`) | Inbox Bun loopback, thread, Board, allegati, ricerca, notifiche, progetti, sessione server, canali agenti, linked machines | Base del server centrale multi-progetto: ingressi stabili, mount dei gestori piano/review/annotate, gateway/socket separati |
| Inbox UI | `packages/inbox/`, `apps/inbox/` | App Inbox completa, temi, layout desktop/mobile, impostazioni, thread, Board | Ingresso della Web App, collegamenti a revisioni/documenti con ID stabili |
| Editor piano e documenti | `packages/editor/`, `packages/ui/` | Viewer Markdown/HTML/diagrammi, annotazioni, commenti, decisioni, draft, version browser, Ask AI | Riuso tramite `configurePlannotatorUI()` e trasporti host; contesto per vista, niente stato globale condiviso tra pannelli |
| Code Review UI | `packages/review-editor/`, `packages/guide-viewer/` | Diff, file tree, commenti per riga, guide, PR, dockview, navigazione codice | Riuso con i trasporti previsti; conservazione di base/diff e selezioni per riapertura |
| UI condivisa e seam | `packages/ui/configure.ts`, `packages/ui/README.md` | `configurePlannotatorUI()` per storage, identity, draft, upload, AI, external annotations, file tree, skill, WebMCP | Aggiungere soltanto seam mancanti, con default invariato per Plannotator; disattivare WebMCP nell'host Web App |
| Store e tipi | `packages/shared/`, `packages/core/`, `packages/shared/inbox/` | JSONL Inbox, storage versioni/archivio, draft, tipi condivisi, server-session nonce | Introdurre identità progetto e indici centrali senza duplicare lo store Inbox; valutare SQLite solo per nuove transazioni |
| Diagrammi | `packages/diagrams/`, `packages/system/`, `packages/core/guide-links.ts` | Renderer, viewer, composer, formato System, riferimenti | Collegamenti stabili a codice/requisiti/test/decisioni e confronto versioni |
| AI | `packages/ai/`, `packages/server/ai-runtime.ts`, `apps/opencode-plugin/opencode-session-bridge.ts` | Provider AI, sessioni, streaming SSE, Ask this session (generate vs prompt) | Separare provider da sessione originale, mantenere domanda temporanea e turno in chat distinti |
| Plugin agenti | `apps/opencode-plugin/`, `apps/hook/`, `apps/pi-extension/`, altri `apps/*-plugin/` | `submit_plan`, tool `plannotator`, comandi, skill, hook, Inbox, bridge di sessione | Trasporto verso il server centrale con socket privato, ID richiesta stabile, ricezione e conferma eventi |

## Perché serve il server centrale

Oggi i server piano, review e annotate nascono per una singola sessione:

- scelgono una porta locale (o fissa in remote) e servono la pagina compilata;
- il plugin o la CLI attendono la decisione da una promessa in memoria;
- la revisione è raggiungibile finché il processo resta vivo e l'URL dipende da
  porta e processo;
- la history usa una finestra temporale per ricostruire una sessione e la
  Inbox conosce progetti e thread ma non monta i tre server di revisione.

Il server centrale **non riscrive queste logiche**: estende `packages/server/`
per aggiungere contesto persistente (progetto, revisione, versione, origine,
base Git), monta gli stessi gestori e serve le stesse pagine/asset. I plugin
continano a usare i loro flussi nativi, cambiando il trasporto verso il server
permanente.

## Primo flusso: piano persistente con OpenCode

```mermaid
sequenceDiagram
    participant P as Plugin OpenCode (nativo)
    participant S as Server centrale (moduli Plannotator estesi)
    participant D as Store nativo + transazioni
    participant U as Editor piano nativo
    P->>S: submit_plan con ID richiesta stabile
    S->>D: salva revisione e versione (stato in attesa)
    D-->>S: scrittura confermata
    S-->>P: ID revisione, versione e URL
    Note over P: Il tool termina; OpenCode può spegnersi
    U->>S: apre /projects/:id/reviews/:rev (editor nativo)
    U->>S: salva bozze e annotazioni
    U->>S: decide sulla versione letta
    S->>D: decisione + evento consegna nella stessa transazione
    S-->>U: decisione salvata, consegna in attesa
    P->>S: alla riconnessione recupera gli eventi
    S-->>P: evento per progetto/sessione
    P->>S: conferma dopo registrazione locale
```

Punti da estendere nel codice nativo:

1. **Pubblicazione.** Il plugin OpenCode V2 (`apps/opencode-plugin/server.ts`,
   `submit-plan-executor.ts`) aggiunge un esito di pubblicazione distinto da
   approvato/rifiutato e conserva l'ID richiesta prima dell'invio. Il server
   salva testo, origine e stato; l'editor nativo si apre sull'URL permanente.
2. **Decisione.** I gestori `/api/approve` e `/api/deny` esistenti vengono
   collegati a una transizione persistente che verifica versione attesa e stato
   in attesa. Il primo esito valido prevale; una bozza o una scheda chiusa non
   decidono.
3. **Consegna.** Gli eventi per sessione vengono conservati e confermati dal
   plugin. Una ritrasmissione non produce doppie notifiche.
4. **Accesso.** Il server resta su loopback; il gateway usa un socket Unix e i
   plugin un socket separato con autorizzazione per progetto. L'autenticazione
   resta a Tinyauth dedicato tramite Traefik e NetBird.

## Regole per estendere i moduli nativi

- Rispettare `packages/ui/README.md`: la UI si collega con
  `configurePlannotatorUI()` e seam documentati; non si ricostruisce
  `packages/ui` né si crea un `packages/document-ui`.
- Server piano, review e annotate hanno due runtime (Bun in `packages/server/`,
  Node in `apps/pi-extension/server/`): una modifica di endpoint va fatta in
  entrambi; la logica condivisa va in `packages/shared/`. Inbox è solo Bun.
- Conservare le guardie esistenti: same-origin, `serverSession`, allowlist host,
  draft generation, limiti di dimensione, CSP per HTML e immagini, permessi di
  lettura file.
- Disattivare WebMCP nell'host Web App (`configurePlannotatorUI({ webmcp: {
  enabled: false } })` o opzione equivalente) e non aggiungere MCP a comandi,
  manifest o configurazione.
- Evitare stato globale condiviso tra viste affiancate: i setter di
  configurazione e le chiamate assolute `/api/plan` vanno resi legati alla vista
  o al contesto quando si aggiunge lo Split View.
- Non introdurre una seconda copia autorevole di alcun dato. Riutilizzare gli
  store esistenti; per transazioni nuove documentare schema, migrazioni e
  backup.

## Verifica della base

Sulla base `32ddff09` sono stati osservati in precedenza:

- installazione con lockfile e `postinstall`;
- build nell'ordine `build:review`, `build:hook` (include Inbox),
  `build:opencode`;
- test nativi, tra cui i test di regressione Code Review.

Prima di ogni modifica ripetere build e test dell'area in una sandbox con
`PLANNOTATOR_DATA_DIR` temporaneo. I dati reali, l'Inbox di produzione e gli
otto slot esistenti non vanno toccati.
