# Planweave — piano della Web App centralizzata

Base indipendente: Plannotator `0.29.64`, commit
`32ddff0953b399af52ca654871b0f03a486732ae`.
Documenti collegati: [analisi del sorgente](analisi-web-app.md) ·
[guida di sviluppo](planweave.md) · [stato](stato-planweave.md) ·
[matrice funzionale](functional-parity.md) · [prove di accettazione](acceptance-tests.md).

## Regola di direzione

Planweave **non è un secondo prodotto** e non ha un server parallelo. È
l'evoluzione del monorepo Plannotator: la Web App centrale nasce collegando e
completando i moduli nativi esistenti.

- Riusare `packages/server/` (Inbox, piano, Code Review, annotazione),
  `packages/inbox/`, `packages/editor/`, `packages/review-editor/`,
  `packages/ui/`, `packages/diagrams/`, `packages/guide-viewer/`,
  `packages/ai/`, gli store di `packages/shared/` e i plugin nativi.
- Non duplicare gestori o componenti. Un bisogno non coperto si risolve
  aggiungendo un seam documentato (per esempio `configurePlannotatorUI()`) o
  un'opzione ai moduli nativi.
- Ogni estensione mantiene funzionanti i flussi Plannotator esistenti e viene
  attivata dalla configurazione del nuovo host o da opzioni dedicate.
- Gli agenti usano solo plugin, tool, skill, comandi, hook ed eventi nativi.
  MCP è escluso dalla distribuzione e dalla configurazione della Web App.

## Esperienza da ottenere

Aprendo il dominio privato trovo la Inbox anche con OpenCode spento. Scelgo un
progetto e vedo piani, documenti, revisioni, conversazioni, diagrammi e
decisioni. Posso passare da una sezione all'altra e ritrovare selezione, bozza,
punto di lettura e filtri. I collegamenti salvati riaprono il contenuto giusto
dopo il login.

L'agente pubblica un piano, riceve un identificativo e un link dopo il
salvataggio, poi conclude il turno. Posso chiudere la chat, annotare dal
telefono, chiedere modifiche domani e confrontare la nuova versione con quella
letta. Una revisione in attesa blocca solo il lavoro che dipende da quella
decisione. Interrompere il turno, chiudere una scheda e annullare una revisione
sono azioni distinte: solo l'annullamento cambia lo stato.

## Funzioni native da collegare

| Area | Sorgente nativo | Estensione necessaria |
|---|---|---|
| Navigazione e Inbox | `packages/server/inbox.ts`, `packages/inbox/` | Usare la Inbox come ingresso multi-progetto. Conservare thread, Board, allegati, ricerca, notifiche, routine, computer collegati e azioni. Aggiungere collegamenti stabili a revisioni e documenti, senza duplicare i contenuti. |
| Plans, Annotate, Annotate Last | `packages/server/index.ts`, `packages/server/annotate.ts`, `packages/editor/` | Riaprire gli editor originali su versioni persistite dal server centrale. Sostituire porta di sessione e promessa in memoria con ID e stato durevoli. Conservare Markdown, Mermaid, disegni, commenti, anteprime e riferimenti. |
| Code Review e guide | `packages/server/review.ts`, `packages/review-editor/`, `packages/guide-viewer/` | Conservare diff, commenti per riga, guide, PR e azioni Git. Salvare base Git, risultato e contesto per riaprire il diff dopo un cambio di branch o senza plugin attivo. |
| Archive, Versioning, History, Decisions | `packages/shared/storage.ts`, store Inbox, `docs/agent-guides/server-and-storage.md` | Riutilizzare versioni, confronto, archivio feedback e decisioni. Aggiungere indice per progetto e cronologia unificata, senza due copie autorevoli dello stesso dato. |
| Diagrammi interattivi | `packages/diagrams/`, `packages/ui/components/diagram/`, `packages/system/`, `packages/core/guide-links.ts` | Riutilizzare viewer, caricamento su richiesta, modifica da sorgente e riferimenti. Aggiungere collegamenti stabili tra diagramma, codice, requisiti, test e decisioni. |
| Ask AI e Ask this session | `packages/ai/`, `packages/server/ai-runtime.ts`, `apps/opencode-plugin/opencode-session-bridge.ts` | Tenere distinto il provider AI configurato dalla sessione originale. Conservare la differenza tra domanda temporanea (`session.generate`) e turno in chat (`session.prompt`). |
| Agenti | `apps/opencode-plugin/`, `apps/hook/`, `apps/pi-extension/`, altri plugin nativi | Aggiungere il trasporto verso il server permanente con plugin nativi e socket privati. Conservare comandi, tool, skill, hook e modalità locale. |

## Architettura

### Un solo prodotto, un solo server centrale

Il nuovo host web vive nel monorepo Plannotator e **importa i moduli nativi**:
avvia il server Inbox Bun e monta i gestori dei server piano, review e annotate
sugli URL per progetto, riusando `openPackedApp` e le pagine già compilate. Non
reimplementa route, store o rendering.

Il contesto di una revisione (progetto, repository, sessione, revisione,
versione, bozza, stato AI) non dipende più da una porta effimera, da un processo
figlio per sessione, da `cwd` globale o da una promessa in memoria. I moduli
nativi vengono estesi per accettare questo contesto dal server centrale.

### Dati e identità

Prima di creare nuovi formati si inventariano e si riusano gli store nativi:
JSONL di Inbox, history e archive, draft, allegati. Per le nuove operazioni
atomiche (decisione + evento di consegna) si valuta SQLite con transazioni e
migrazioni, senza duplicare i dati già posseduti dallo store Inbox. Backup e
ripristino devono includere tutti i file: database, Inbox, allegati, bozze e
chiavi.

Un progetto ha un ID stabile indipendente dal percorso locale. Il plugin
identifica repository, worktree, branch, commit e sessione; due repository
omonimi restano distinti e un cambio di percorso non perde la cronologia.
La cartella progetto è logica: si acquisiscono documenti e snapshot necessari
senza copiare l'intero repository. Comandi, scritture e azioni Git restano sul
computer proprietario ed eseguiti dal plugin nel progetto autorizzato.

### URL e viste

URL stabili e condivisibili, ad esempio
`/projects/:projectId/reviews/:id` e
`/projects/:projectId/documents/:id/versions/:version`.
Navigazione con cronologia del browser e scambio di vista. Verificare chiamate
assolute `/api`, service worker, cache, storage locale, eventi e più schede
simultanee. Nessun dato di un progetto deve comparire in un altro.

### Accesso privato

NetBird → Traefik → Tinyauth dedicato → Web App. Server in ascolto solo su
`127.0.0.1`; gateway e plugin su socket Unix separati. Nessuna rotta browser
serve i plugin, nessuna porta pubblicata, nessun socket Docker montato.
Credenziali revocabili per plugin e progetto, permessi granulari e audit senza
credenziali o contenuti sensibili superflui. Le funzioni locali della Inbox
(comandi, segreti, computer collegati) mantengono i controlli originali e
vengono indirizzate al computer proprietario. Anteprime HTML isolate.

## Decisioni e feedback asincroni

1. **Pubblicazione.** Il plugin invia con un ID richiesta stabile; una
   ripetizione dopo un timeout restituisce la stessa revisione. Il server
   conferma solo dopo che i dati sono recuperabili. Senza conferma il plugin
   mostra un errore e permette di riprovare senza dichiarare il lavoro
   pubblicato.
2. **Stato distinto dalla consegna.** Lo stato della revisione (in attesa,
   modifiche richieste, approvata, annullata, superata) è separato dalla
   consegna del feedback (da consegnare, ricevuto, errore). Commenti e disegni
   sono legati alla versione letta; se il testo cambia si segnalano le
   annotazioni da ricollocare, senza spostarle in silenzio.
3. **Decisione per versione e ambito.** Approvare una proposta non autorizza
   sviluppo o deploy. Una scheda obsoleta non approva la versione successiva.
   Due approvazioni simultanee producono una sola decisione e una sola notifica
   logica.
4. **Consegna durevole.** Decisione ed evento di consegna sono salvati nella
   stessa transazione. Alla riconnessione il plugin recupera gli eventi
   mancanti, deduplica e conferma. Il riavvio del server funziona anche senza
   eventi in memoria.
5. **Ripresa controllata.** Il feedback resta visibile e la ripresa del turno è
   esplicita (o automatica solo se autorizzata per progetto). Se la sessione è
   eliminata il feedback resta e si propone un nuovo collegamento; nessuna
   domanda viene inviata a un altro agente senza scelta dell'operatore.

## Funzioni evolutive

Vanno aggiunte dopo il primo flusso completo, riusando i componenti nativi e
senza compromettere le funzioni di base:

- **Project Knowledge:** indice per progetto di documentazione, codice,
  diagrammi e decisioni, con fonti e versioni e distinzione tra proposte,
  decisioni approvate e informazioni superate.
- **Context Manager:** mostra file, estratti, commenti e versioni inviati
  all'agente, con stima token, inclusione/esclusione e verifica permessi.
- **Requirements & Traceability:** collega requisito, documento, architettura,
  piano, attività, codice, test, revisione e approvazione. Un link a un test non
  dimostra che sia passato.
- **Split View:** affianca due viste originali (per esempio diff e diagramma)
  con selezioni collegate e passaggio conservato su schermi piccoli.
- **Global Search e Command Palette:** ricerca autorizzata tra progetti,
  documenti, diff, diagrammi, annotazioni e decisioni; scorciatoie verificate
  nel registry nativo.
- **Project Timeline, Bookmarks, Workspace Restore:** cronologia filtrabile,
  preferiti e ripristino di schede, pannelli e posizioni con segnalazione dei
  riferimenti obsoleti.
- **Templates, Task e Checklist:** modelli riutilizzabili e conversione di
  commenti in attività con criterio di completamento e verifica.
- **Collaborazione tra agenti:** autore e sessione di ogni contributo, handoff
  con obiettivi, fonti, decisioni, lavoro incompleto e verifiche pendenti,
  seconda revisione AI indipendente confrontabile e attribuita.
- **Affidabilità:** autosalvataggio con stato, annulla/ripristina, recupero dopo
  crash, gestione conflitti tra schede/dispositivi/agenti, ripristino di una
  versione come nuova voce, permessi, audit, backup coerenti, migrazioni
  provate su copie, import/export aperti (Markdown, JSON, patch Git, allegati),
  responsive, PWA e notifiche.

## Diagrammi interattivi collegati

Nella vista **Architettura** di ogni progetto si esplora il sistema, si propone
un cambiamento e lo si segue fino al codice. Lo stesso diagramma può comparire
in piano, documento, guida, thread Inbox e Code Review. Ogni inserimento punta
al diagramma e alla versione esaminata; aggiornamenti successivi non cambiano
ciò che è stato approvato.

- Livelli facoltativi e collegati, ispirati a C4: contesto, alto livello, basso
  livello (moduli, API, funzioni, tabelle), comportamento (sequenza, flusso,
  stato).
- Riuso del visualizzatore originale con ricerca, breadcrumb, filtro
  dipendenze, vista testuale accessibile e dettaglio leggibile su telefono.
- Conservazione di Mermaid, Graphviz e `.diagram.json`; modifiche visuali e da
  sorgente con anteprima, annulla e ripristina; in caso di perdita si propone il
  diff sul sorgente.
- Riferimenti a file, simboli, altri diagrammi, decisioni e test, marcati come
  verificati, ipotizzati dall'agente o superati. Un semplice riordino grafico
  non produce false modifiche comportamentali.
- Chiedere all'agente dal diagramma usando Ask AI o Ask this session, con
  contesto di versione, selezione, relazioni e commenti; salvare la risposta
  come decisione. Approvare il disegno non autorizza modifiche al repository.

## Ordine di lavoro

Le fasi non sono un nuovo prodotto: ciascuna estende il modulo nativo indicato.
Il dettaglio operativo è in [ROADMAP.md](../ROADMAP.md).

1. **Base e seams.** Base pulita `32ddff09`, build e test originali in sandbox,
   inventario di gestori e client nativi. Individuare i punti in cui il server
   centrale compone i moduli esistenti (server Inbox + gestori piano/review/
   annotate + `openPackedApp`).
2. **Host centrale e primo flusso piano.** Server permanente nel monorepo con
   progetto e revisione persistenti; URL stabile; editor nativo; decisione e
   consegna durevoli; plugin OpenCode V2 su socket privato. Verificare
   pubblicazione, arresto di OpenCode, riapertura, modifica richiesta e recupero
   unico del feedback.
3. **Progetti, documenti e Code Review.** Due repository omonimi, worktree e
   sessioni simultanee; Annotate Last, bundle, bozze, versioni, confronto,
   archivio, allegati; Code Review nativa persistente con commenti, guide, PR e
   azioni Git.
4. **Inbox completo e AI.** Thread, Board, domande, allegati, notifiche,
   routine, computer collegati e integrazioni native. Ask this session distinto
   da Ask AI; nessun MCP. Verificare sessioni attive, occupate, offline ed
   eliminate.
5. **Funzioni evolutive e diagrammi.** Knowledge, Context Manager, requisiti e
   tracciabilità, Split View, ricerca/command palette, timeline, preferiti,
   checklist, handoff, seconde revisioni AI e diagrammi collegati.
6. **Affidabilità e accesso privato.** Backup e recupero completo, conflitti,
   permessi, audit, import/export, responsive/PWA, NetBird/Traefik/Tinyauth e
   socket separati in ambiente isolato.
7. **Parità e rilascio.** Confronto desktop/telefono con il comportamento
   originale, importazione di una copia dei dati, aggiornamento e rollback in
   ambiente isolato. Gli otto slot esistenti restano operativi finché il nuovo
   percorso non è validato e il passaggio non è esplicitamente autorizzato.

## Criterio di completamento

Il risultato è pronto quando le funzioni native e quelle nuove sono verificate
nella matrice, i dati sopravvivono a riavvii e aggiornamenti, la revisione resta
utilizzabile ad agente spento e un feedback raggiunge il progetto e la sessione
previsti una sola volta. Le funzioni che richiedono un agente vivo indicano
chiaramente la disponibilità. La sola apertura della pagina web non dimostra
questi requisiti.
