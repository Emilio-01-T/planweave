# Dal piano OpenCode alla revisione persistente

Analisi del sorgente `32ddff0953b399af52ca654871b0f03a486732ae`.
Il [piano generale](piano-web-app.md) descrive il prodotto. Qui distinguiamo
il comportamento osservato nel codice dalle modifiche proposte per il primo
flusso. Il collaudo del nuovo server resta da eseguire.

## Perché il piano resta in attesa

| Passaggio attuale | Dove si trova | Conseguenza |
|---|---|---|
| OpenCode V2 registra `submit_plan`, marca la sessione in attesa e crea il canale AI | `apps/opencode-plugin/server.ts:337–436` | Il blocco `finally` libera il canale e lo stato di attesa alla fine del tool. |
| L'esecutore applica gli edit, scrive il file e attende `host.reviewPlan` | `apps/opencode-plugin/submit-plan-executor.ts:85–166` | Una risposta priva di `approved: true` segue il ramo di richiesta modifiche. Un'approvazione può cancellare il file e cambiare agente. |
| Il runtime sceglie server incorporato o CLI | `apps/opencode-plugin/server.ts:557–605`, `cli-bridge.ts:794` | Entrambi devono restituire un esito. Cambiare runtime lascia il tool in attesa. |
| La CLI attende la decisione e ferma il server | `apps/hook/server/index.ts:2891–2943`, `packages/server/index.ts:369–404,973–1047` | Il file può sopravvivere, ma l'URL dipende dal processo e la promessa che riceve la decisione vive in memoria. |
| Il tool facoltativo `plannotator` può restituire il link durante l'esecuzione | `apps/opencode-plugin/plannotator-tool.ts:514–545,565–625` | Utile come modello di risposta rapida. Lo stato e la chiusura dipendono ancora dalla porta della sessione. |

**Correzione sulla cancellazione.** `cli-bridge.ts` gestisce un eventuale
`abortSignal`, ma il punto di chiamata V2 sopra non lo passa a `runPlanReview`.
Dal codice esaminato non si può dedurre che Esc uccida sempre il processo.
Registrare in ambiente isolato separatamente cancellazione del turno, chiusura
della scheda, arresto del plugin e riavvio del server. Verificare per ciascuno
la raggiungibilità della revisione e lo stato del tool.

## Cosa riusare e cosa separare

| Area | Riuso | Intervento e prova |
|---|---|---|
| Inbox | `packages/server/inbox.ts` (`startInboxServer`, `resolveProject`), `packages/inbox/App.tsx` | Conservare navigazione e thread. Risolvere l'identità dal plugin: il percorso del repository sul computer dell'agente può non esistere sul server. Testare due cartelle omonime. |
| Ritorno a OpenCode | `apps/opencode-plugin/server.ts:221–249`, `inbox.ts:245,638,893–900` | Il plugin cerca Inbox all'avvio e sa riconsegnare risposte. Riutilizzare la gestione della riconnessione, separando gli eventi informativi dalle risposte che avviano un turno. Provare anche l'avvio del plugin prima del server. |
| Storico | `packages/shared/storage.ts:260,372,449–483` | Conservare versioni e confronto. La finestra temporale di 48 ore usata per ricostruire lo storico non deve determinare l'identità di un piano riaperto settimane dopo. |
| Piani Inbox | `packages/shared/inbox/plan-reply.ts`, `store.ts:9639–9858` | Riutilizzare i controlli su versione superata, decisione già presa, sessione e commenti. La scheda `:::plan` prevede avvio o restituzione: distinguere l'approvazione senza avvio. Collegare il Markdown integrale della revisione senza imporre il formato della scheda. |
| Persistenza | `packages/shared/inbox/store-log/jsonl-log.ts` | Inbox scrive una riga per record e gestisce code di file incomplete. Mantenere i thread esistenti. Per la revisione salvare esito ed evento insieme e ricostruire la scheda Inbox dall'ID, anche dopo un arresto fra le due scritture. |
| Editor | `packages/ui/README.md`, `configure.ts:363`, `packages/editor/planDecision.ts` | Usare i componenti originali e i trasporti configurabili per bozze, allegati, commenti e AI. Conservare risposte alle domande e approvazioni con note. |
| Viste affiancate | `packages/editor/hooks/usePlanRevisions.ts:137,180`, `useLiveAnnotateVersion.ts:67` | Sostituire le chiamate assolute a `/api/plan` e varianti con un client legato alla vista. I setter di configurazione sono condivisi: evitare di cambiare globalmente la revisione attiva. Provare due pannelli con salvataggi simultanei. |
| Annotate e Code Review | `packages/server/annotate.ts:504–535,849`, `review.ts:2035–2105,4515`, `packages/review-editor/reviewDecision.ts` | Conservare i record di feedback già durevoli. Salvare anche il contenuto esaminato, il diff e le basi degli ancoraggi. Sostituire il completamento della promessa con una transizione persistente. |
| Ask this session | `apps/opencode-plugin/opencode-session-bridge.ts` | Separare durata del collegamento e durata del tool. Conservare `session.generate` per le domande temporanee e `session.prompt` per quelle destinate alla chat. Verificare le capacità alla riconnessione; nessun passaggio implicito da una modalità all'altra. |
| Solo plugin | `packages/ui/configure.ts:118,379`, `apps/zcode/.mcp.json`, `apps/gemini/commands/plannotator-inbox.toml` | Disattivare WebMCP prima del montaggio della UI e verificare che il browser non registri tool. Escludere MCP anche da manifest, installazione, CLI e istruzioni. Le integrazioni che oggi lo richiedono necessitano di un plugin dedicato prima di dichiarare la parità. |

## Base di confronto locale

Con Bun 1.5.0 e lockfile invariato sono riusciti `postinstall`, `build:review`,
`build:hook` (compresa Inbox) e `build:opencode`, in quest'ordine. Le tre
pagine HTML autonome prodotte in `apps/hook/dist` occupano circa 29 MiB
per il piano, 43 MiB per Inbox e 18 MiB per la revisione del codice su disco.
Sono valori locali, prima della compressione HTTP. Per la Web App caricare
gli editor su richiesta e condividere le dipendenze comuni. Misurare il primo
accesso e il passaggio da Inbox alla revisione su telefono e desktop.

## Primo percorso da implementare

```mermaid
sequenceDiagram
    participant P as Plugin OpenCode
    participant S as Server permanente
    participant D as Archivio revisioni
    participant U as Inbox ed editor
    P->>S: Pubblica versione con ID richiesta stabile
    S->>D: Salva testo, origine e stato in attesa
    D-->>S: Scrittura confermata
    S-->>P: ID revisione, versione e URL
    Note over P: Il tool termina. OpenCode può spegnersi.
    U->>S: Riapri versione e salva annotazioni
    U->>S: Decidi sulla versione letta
    S->>D: Registra decisione ed evento insieme
    D-->>S: Scrittura confermata
    S-->>U: Decisione salvata, consegna in attesa
    P->>S: Recupera eventi alla riconnessione
    S-->>P: Evento con destinatario e versione
    P->>S: Conferma dopo registrazione locale
    Note over P: Ripresa assistita su richiesta esplicita
```

1. **Pubblicazione.** Introdurre un esito separato `published` prima della
   logica approvato/rifiutato. Conservare il file per gli edit successivi.
   Persistenza dell'ID richiesta nel plugin prima dell'invio: se manca la
   risposta, ripetere con lo stesso ID. Rifiutare il riuso con testo differente.
   Aggiornare le istruzioni di pianificazione e verificare che il modello termini
   il turno senza ripubblicare né iniziare a implementare.
2. **Accesso.** Tenere il server su loopback. Il gateway accede alle viste
   tramite socket Unix; il plugin usa un socket separato, con autorizzazione
   per progetto e sessione. Conservare NetBird, Traefik e Tinyauth dedicato.
   Accettare dal browser solo le operazioni dell'operatore. Nessun accesso
   diretto ai canali di controllo, alle credenziali o al filesystem dell'agente.
3. **Decisione.** Verificare in un'unica operazione versione attesa e stato
   pendente. Il primo esito valido prevale; un tentativo concorrente riceve
   lo stato aggiornato. Una bozza, un tab chiuso o una domanda AI non decidono
   il piano. Conservare autore, annotazioni e versione effettivamente letta.
4. **Consegna.** Ammettere ritrasmissioni. Conservare nel plugin gli ID
   ricevuti insieme al feedback prima di confermare. Un riavvio dopo la ricezione
   e prima della conferma deve mostrare una sola notifica logica. Evitare di
   usare `session.prompt` come semplice notifica: avvierebbe un turno.
5. **Scelta dell'archivio.** Provare SQLite per le sole nuove revisioni,
   con decisione ed evento nella stessa transazione. Confrontare con un record
   unico nel registro nativo. Verificare due scrittori, arresto durante il
   salvataggio, ricostruzione delle viste e ripristino degli allegati.
   Rimandare la scelta definitiva ai risultati. Nessuna migrazione di Inbox
   necessaria per la prova.

## Criterio di uscita dalla prima fase applicativa

Pubblicare da OpenCode, chiudere la chat, spegnere OpenCode e riavviare il
server. Dallo stesso link autenticato ritrovare testo e bozze nell'editor
originale. Richiedere modifiche, ricollegare il plugin e recuperare il feedback
una sola volta anche perdendo la prima conferma. Ripetere approvando senza
avviare lo sviluppo. Verificare che un secondo progetto non possa leggere,
decidere o ricevere la revisione. Eseguire senza MCP e senza dipendere dagli
otto slot del deployment operativo.
