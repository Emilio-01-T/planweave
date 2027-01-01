# Plannotator — piano della Web App centralizzata

Base indipendente: `main` di `backnotprop/plannotator`, commit
`32ddff0953b399af52ca654871b0f03a486732ae`, versione `0.29.64`.
Conserviamo il sorgente, la storia Git, le attribuzioni e le licenze MIT e
Apache-2.0. Il repository locale non ha remote. La provenienza è documentata
per poter riprodurre i confronti, senza sincronizzazioni automatiche.

Vedi [analisi del sorgente e primo flusso di revisione](analisi-web-app.md).

## Esperienza da ottenere

Aprendo il dominio privato della Web App trovo Inbox anche con
OpenCode spento. Scelgo un progetto, vedo i suoi piani, documenti, revisioni,
conversazioni e decisioni. Posso passare da una sezione all'altra e tornare
alla stessa selezione, con la bozza, il punto di lettura e i filtri intatti.
I collegamenti salvati aprono direttamente il contenuto giusto dopo il login.

L'agente pubblica un piano, riceve un identificativo e il link dopo il
salvataggio e conclude il turno. Posso chiudere la chat, annotare dal telefono,
chiedere modifiche domani e confrontare la nuova versione con quella letta.
Una revisione in attesa blocca solo il lavoro che richiede quella decisione.
Interrompere il turno, chiudere una scheda e annullare una revisione sono tre
azioni distinte. Solo l'ultima cambia lo stato della revisione.

## Codice da riutilizzare

| Area | Base esistente | Adattamento |
|---|---|---|
| Navigazione | `apps/inbox/index.tsx`, `packages/inbox/App.tsx`, `packages/ui` | Usare Inbox come ingresso e il selettore progetti esistente. Conservare temi, scorciatoie, interazioni, layout mobile e desktop. |
| Inbox | `packages/server/inbox.ts`, `packages/inbox`, `docs/agent-guides/inbox*.md` | Mantenere conversazioni, decisioni, allegati, ricerca, Board, notifiche, routine, azioni pianificate, computer collegati e integrazioni. Collegare i contenuti tramite ID, senza duplicare i thread. |
| Plans, Annotate e Annotate Last | `packages/editor`, `packages/server/index.ts`, `packages/server/annotate.ts` | Riaprire l'editor originale su una versione persistente. Conservare Markdown, Mermaid, disegni, commenti, anteprime, bundle e riferimenti. |
| Code Review e guide | `apps/review`, `packages/review-editor`, `packages/server/review.ts`, `packages/guide-viewer` | Conservare navigazione dei file, diff, commenti per riga, revisioni guidate, PR e azioni Git. Registrare la base, il risultato e il contesto necessari a riaprire il diff anche dopo un cambio di branch. |
| Diagrammi interattivi | `packages/diagrams`, `packages/ui/components/diagram`, `packages/core/guide-links.ts` | Collegare viste di architettura, sorgenti, revisioni e domande agli agenti con riferimenti stabili. |
| Archive, Versioning e History | `packages/shared/storage.ts`, `docs/agent-guides/server-and-storage.md` | Riutilizzare versioni, confronto e archivio feedback esistenti. Aggiungere indice per progetto, collegamento tra revisioni e cronologia delle decisioni. |
| Ask AI e Ask this session | `packages/ai`, `packages/server/ai-runtime.ts`, `apps/opencode-plugin/opencode-session-bridge.ts` | Distinguere il provider scelto dalla sessione originale. Conservare la differenza tra domanda temporanea e turno in chat. |
| OpenCode, CLI e altri agenti | `apps/opencode-plugin`, `apps/hook`, `apps/skills`, integrazioni esistenti | Aggiungere il trasporto verso il server permanente. Conservare comandi, tool, skill, hook e modalità locale durante la verifica di compatibilità. |

Questa tabella è una mappa iniziale. Prima di ogni migrazione censire le
azioni nello specifico editor, comprese quelle dietro impostazioni opzionali.
Per ciascuna registrare scenario originale, dipendenze, prova sul nuovo server
ed eventuali differenze. Inbox resta incluso. Per gli agenti la parità riguarda
le funzionalità offerte tramite plugin nativi; MCP è escluso anche da Inbox.
Il codice esistente rimane disponibile fino alla verifica di parità nel browser.

## Diagrammi interattivi per progettare e revisionare

Nella vista **Architettura** di ogni progetto posso esplorare il sistema,
proporre un cambiamento e seguirlo fino al codice. Lo stesso diagramma può
comparire in un piano, un documento, una guida, un thread Inbox e una Code
Review. Ogni inserimento punta al diagramma e alla versione esaminata. Un
aggiornamento successivo non cambia ciò che ho approvato. Un collegamento
diretto riapre la vista con il componente o la relazione selezionata.

### Dalla panoramica al dettaglio

- **Contesto:** chi usa il sistema, servizi esterni e confini di fiducia.
- **Alto livello:** applicazioni, servizi, code, archivi e connessioni.
- **Basso livello:** moduli, API, funzioni, tabelle e contratti. Aprire il
  file, il simbolo o il diff al commit di riferimento e tornare alla mappa
  conservando posizione, zoom e selezione.
- **Comportamento:** seguire uno scenario passo per passo con diagrammi di
  sequenza, flusso o stato. Evidenziare sul diagramma generale gli elementi
  coinvolti, compresi errori, tentativi e percorsi alternativi.

I livelli sono facoltativi e collegati, ispirati a C4. Il livello di dettaglio
è indipendente dalla fase: a ogni livello si possono confrontare lo stato
osservato a un commit, la proposta di un piano e il risultato di una revisione.
Anche un progetto senza codice può iniziare da una proposta.

### Interazione e versioni

1. Riusare il visualizzatore originale, i temi, lo zoom, la vista espansa e
   i commenti su nodi, gruppi e relazioni. Aggiungere ricerca, percorso di
   navigazione, filtro delle dipendenze in ingresso/uscita e vista testuale
   accessibile da tastiera. Mantenere leggibile il dettaglio su telefono.
2. Conservare i sorgenti Mermaid, Graphviz e `.diagram.json`. Per il formato
   nativo riusare identificatori e `refs` del renderer. Permettere modifiche
   visuali e da sorgente con anteprima, annulla e ripristina. Se un formato
   non consente una modifica visuale senza perdita, proporre il diff sul
   sorgente originale. Un errore di sintassi conserva bozza e ultima vista valida.
3. Collegare ogni elemento a file, simboli, altri diagrammi, decisioni e test.
   Mostrare quali riferimenti sono verificati, ipotizzati dall'agente o
   superati. Non attribuire al codice esistente una relazione solo progettata.
4. Confrontare versioni per elementi e relazioni aggiunti, rimossi o modificati.
   Separare gli spostamenti grafici dai cambiamenti di comportamento. Mantenere
   i commenti sugli ID stabili; richiedere ricollocazione se l'identità è ambigua.
   Le revisioni precedenti restano consultabili anche senza repository collegato.

### Lavorare con gli agenti

- **Dal repository alla mappa.** Il plugin esamina il perimetro scelto e
  propone una prima vista con riferimenti a codice, manifest e configurazioni.
  Distinguere le prove dalle deduzioni e mostrare le parti non analizzate.
- **Dal diagramma alla domanda.** Seleziono un nodo, una freccia o più elementi
  e uso Ask AI oppure Ask this session. Il contesto include progetto, versione,
  selezione, relazioni vicine, commenti e soli riferimenti pertinenti autorizzati.
  Mostrare le fonti della risposta e permettere di salvarla come decisione.
  Se la sessione è offline, conservare la domanda con la selezione originale.
- **Dalla domanda alla proposta.** L'agente può spiegare un flusso, confrontare
  alternative, stimare l'impatto e proporre una modifica come diff visuale e
  testuale. Posso modificarla, approvarla o rimandarla con commenti. Il plugin
  verifica la versione di partenza prima di applicarla. Approvare il disegno
  non autorizza modifiche al repository.
- **Dal piano alla verifica.** Trasformare le modifiche concordate in attività
  collegate ai componenti e ai criteri di verifica. In Code Review evidenziare
  le parti toccate dal diff e segnalare eventuali divergenze dal piano con
  prove consultabili. Inviare in Inbox solo le questioni da decidere, senza
  duplicati e senza riscrivere automaticamente una vista approvata.
- **Plugin, skill e hook.** Offrire agli agenti operazioni per leggere una
  vista/versione, risolvere riferimenti, proporre modifiche, commentare e
  recuperare decisioni. La skill descrive quando usarle; gli hook segnalano
  riferimenti da ricontrollare dopo una revisione. Identità, autorizzazioni,
  versioni e deduplicazione sono verificate dal server. Testo dei diagrammi,
  collegamenti e commenti sono dati, mai comandi da eseguire implicitamente.

### Prova completa: cosa accade se OpenCode è spento?

Dal piano apro la mappa di Plannotator, seleziono la freccia che consegna
un'approvazione a OpenCode e chiedo all'agente cosa succede se è offline.
Passo alla sequenza di consegna e confronto una proposta con coda persistente
con il comportamento corrente. Salvo la decisione, richiedo un test di
riconnessione e, nella successiva Code Review, apro dalla stessa freccia il
diff e il test associato. Dopo un riavvio devo ritrovare entrambe le versioni,
la domanda e la decisione. Se il test manca, la verifica resta aperta.

## Strumenti per l'operatore e gli agenti

Ogni funzione resta utilizzabile da sola. Per esempio, una Code Review può
partire da un diff senza dover prima creare un requisito o un diagramma.
Riutilizzare i controlli originali e mostrare le opzioni avanzate nel contesto.

### Priorità per il primo flusso completo

- **Project Knowledge:** indicizzare documentazione, codice, diagrammi e
  decisioni per progetto. Collegare ogni risposta alle fonti e alle versioni,
  distinguendo le proposte dalle decisioni approvate e dalle informazioni superate.
- **Context Manager:** mostrare quali file, estratti, commenti e versioni
  riceverà l'agente, con stima dei token. Permettere di includere, escludere
  e fissare elementi. Verificare i permessi anche al momento dell'invio.
- **Requirements & Traceability:** seguire in entrambe le direzioni requisito,
  documento, architettura, piano, attività, codice, test, revisione e approvazione.
  Per ogni criterio di accettazione mostrare prove, lacune e verifiche da
  ripetere dopo una modifica. Un collegamento a un test non prova che sia passato.
- **Split View:** affiancare due viste originali, ad esempio un diff e un
  diagramma, con selezioni collegate quando possibile. Su schermi piccoli
  passare da una vista all'altra conservando posizione e bozze.
- **Solo plugin nativi per gli agenti.** Partire da OpenCode e mantenere i
  plugin esistenti per gli altri agenti. Per ciascuno verificare quali comandi,
  tool, skill, hook ed eventi di sessione supporta e come gestisce Ask this
  session. Ogni plugin comunica direttamente con l'API privata della Web App.

### Strumenti trasversali

- **Global Search e Command Palette:** ricerca unica tra progetti autorizzati,
  codice, testi, diagrammi, annotazioni e decisioni. Offrire azioni contestuali
  da tastiera (`Ctrl/Cmd+K`, previa verifica delle scorciatoie esistenti).
- **Project Timeline:** ricostruire modifiche, revisioni, decisioni e contributi
  degli agenti in ordine temporale, con filtri e collegamenti alle versioni.
- **Bookmarks e Workspace Restore:** salvare elementi e selezioni, riaprire
  schede, pannelli e posizioni di lettura. Segnalare riferimenti obsoleti.
- **Templates, Task e Checklist:** creare modelli riutilizzabili per documenti,
  architetture e revisioni. Trasformare un commento in un'attività con
  responsabile, criterio di completamento e collegamento alla verifica.
- **Collaborazione tra agenti:** distinguere attività, autore e sessione di
  ciascun contributo. Per il passaggio di consegne fornire obiettivi, fonti,
  decisioni, lavoro incompleto e verifiche pendenti. Consentire una seconda
  revisione AI indipendente, con osservazioni confrontabili e attribuite.

### Affidabilità fin dall'inizio

- Autosalvataggio con indicazione dello stato, annulla/ripristina, recupero
  dopo crash e disconnessioni. Gestire conflitti tra schede, dispositivi e
  agenti senza sovrascrivere in silenzio. Ripristinare una versione creandone
  una nuova e conservare la cronologia.
- Permessi granulari per progetto, agente e operazione. Registro delle azioni
  con autore, origine, data, versione ed esito, senza credenziali o contenuti
  sensibili superflui. Verificare anche ricerca, notifiche ed esportazioni.
- Backup coerenti, migrazioni provate su copie, importazione ed esportazione
  in formati aperti (Markdown, JSON, patch Git e allegati con riferimenti).
  Verificare il ripristino di un progetto completo in un'istanza vuota.
- Interfaccia responsive, PWA installabile e notifiche configurabili. Test
  automatici di regressione e compatibilità con i flussi originali, inclusi
  aggiornamenti del client mentre sono presenti bozze.

### Estensioni e interoperabilità

Documentare e versionare API ed eventi. Riutilizzare i componenti UI condivisi
e prevedere estensioni, webhook e connettori per le piattaforme Git.
Per supportare un nuovo agente servirà un plugin nativo dedicato. Condividere
tra i plugin il client API, i permessi e le regole di consegna. Escludere
il server MCP dalla distribuzione, dai comandi e dalla configurazione della
Web App. Gli agenti privi di plugin restano fuori dalle integrazioni supportate.

## Architettura proposta

- **Un'applicazione Bun/React**, costruita nel monorepo. Estendere il server
  Inbox e riusare i gestori esistenti dove possibile. Separare le risorse
  condivise dal contesto di ogni revisione: directory, repository, sessione,
  allegati, stato AI e decisioni. Eliminare dal percorso web la dipendenza da
  porta, processo figlio, `cwd` globale o promessa in memoria per revisione.
- **Un dominio, più viste.** URL stabili come `/projects/:projectId/reviews/:id`
  e `/projects/:projectId/documents/:id/versions/:version`. Scambio di vista
  con navigazione e cronologia del browser. Verificare chiamate assolute
  `/api`, service worker, cache, storage locale, eventi e connessioni
  simultanee in più schede. Nessun dato di un progetto deve apparire in un altro.
- **Dati sul server.** Inventariare prima i formati di Inbox, history e archive.
  Riutilizzare quelli compatibili. Per nuove operazioni atomiche sul singolo host
  valutare SQLite con transazioni, migrazioni e backup coerenti con gli allegati.
  Scegliere il motore dopo una prova di scritture concorrenti e ripristino.
  Evitare due copie autorevoli dello stesso dato.
- **Plugin nel workspace.** Il plugin identifica repository, worktree,
  branch, commit e sessione. Registra il progetto alla prima pubblicazione.
  Un progetto ha un ID stabile: due repository omonimi restano distinti,
  un cambio di percorso non perde la cronologia. Senza Git si usa un'identità
  del workspace. La cartella progetto nell'app è logica: acquisire i documenti
  selezionati e gli snapshot necessari, senza copiare indiscriminatamente il
  repository. Letture aggiornate, comandi, scritture e azioni Git sono eseguiti
  dal plugin nel progetto autorizzato. Verificare i percorsi e i symlink.
- **Accesso privato.** NetBird → Traefik → Tinyauth dedicato → Web App.
  Server in ascolto solo su `127.0.0.1`, relay su socket Unix distinti per
  gateway e API privata dei plugin. Nessuna rotta agente sul gateway web.
  Credenziali revocabili per plugin
  e progetto. Nessun socket Docker, porta pubblicata, cookie dell'operatore
  condiviso con l'agente o accesso generico ai file del server. Per le funzioni
  locali di Inbox, compresi comandi e segreti, mantenere i controlli originari
  e indirizzare le azioni al computer proprietario. Anteprime HTML isolate.
  Mantenere le opzioni di condivisione senza attivare pubblicazione esterna
  nel deployment privato.

## Decisioni e feedback asincroni

1. Il plugin pubblica con un identificatore di richiesta stabile. Una ripetizione
   dopo un timeout restituisce la stessa revisione. Il server conferma solo
   dopo che i dati sono recuperabili. Senza conferma il plugin mostra un errore
   e consente di riprovare, senza dichiarare il lavoro pubblicato.
2. Lo stato della revisione (`in attesa`, `modifiche richieste`, `approvata`,
   `annullata`, `superata`) è distinto dalla consegna del feedback
   (`da consegnare`, `ricevuto`, `errore`). L'archiviazione conserva entrambi.
   Commenti e disegni sono legati alla versione letta. Se cambia il testo,
   segnalare le annotazioni da ricollocare, senza spostarle in silenzio.
3. La decisione riguarda una versione e un ambito preciso. Approvare una
   proposta non autorizza automaticamente sviluppo o deploy. Una scheda
   obsoleta non approva la versione successiva. Due approvazioni simultanee
   producono una sola decisione e una sola notifica logica.
4. Salvare decisione ed evento di consegna nella stessa transazione. Il
   plugin recupera gli eventi mancanti alla riconnessione, deduplica le
   consegne e conferma la ricezione. Il client può aggiornarsi in tempo reale
   ma il riavvio deve funzionare anche senza eventi in memoria.
5. Ripresa assistita come impostazione iniziale: feedback visibile e azione
   esplicita per riprendere. Offrire anche recupero manuale e ripresa automatica
   per progetto, se autorizzata. Se la sessione è eliminata, conservare il
   feedback e proporre un nuovo collegamento. Non inviare domande a un altro
   agente senza scelta dell'operatore.

## Ordine di lavoro e prove di accettazione

1. **Base riproducibile.** Costruire e provare il sorgente integro con directory
   dati temporanea. Inventariare pagine, impostazioni, API e azioni. Prima di
   pubblicare il repository indipendente, rivedere workflow GitHub, updater,
   telemetria, URL di rilascio, pacchetti e servizi che puntano all'originale.
2. **Primo flusso completo: piano.** Da OpenCode pubblicare un piano in Inbox,
   terminare il turno, fermare OpenCode e riavviare il server. Riaprire lo stesso
   link nell'editor originale, annotare, chiedere modifiche e riavviare OpenCode.
   Ricevere una sola volta il feedback corretto. Ripetere con approvazione,
   annullamento, rete interrotta e due schede. Verificare anche la variante
   `submit_plan`: il comportamento non bloccante di altri tool non basta.
3. **Progetti e documenti.** Due repository omonimi, due worktree e due
   sessioni simultanee. Provare Annotate Last, bundle, bozze, allegati,
   ricerca, versioni, confronto, archivio e ripristino da backup. Integrare
   la prima mappa navigabile con riferimenti e commenti persistenti.
4. **Code Review.** Riaprire un diff dopo modifica del workspace e senza
   plugin attivo. Verificare commenti per riga, rinomina, file eliminati e
   binari. Prima di applicare modifiche ricontrollare la base Git. Collegare
   diff e diagrammi, verificando che un semplice riordino grafico non produca
   false modifiche architetturali.
5. **Inbox completo e AI.** Eseguire i flussi nativi inclusi dispositivi
   collegati in entrambe le direzioni, domande, agenti, notifiche, routine,
   guide e integrazioni. Verificare Ask this session con sessione attiva,
   occupata, offline ed eliminata, senza confonderla con Ask AI separato.
   Eseguire la prova completa dei diagrammi, compresi due agenti che propongono
   modifiche concorrenti alla stessa versione e un riferimento divenuto ambiguo.
6. **Verifica trasversale.** Usare il plugin per passare da
   un requisito a una revisione affiancata al diagramma, selezionare le fonti
   e chiedere un secondo parere. Passare il lavoro a un altro agente, verificare
   cosa può leggere e ritrovare in cronologia contributi e prove mancanti.
   Ripetere dopo disconnessione verificando bozze, notifiche e assenza di
   duplicati. Per ogni plugin verificare le funzioni dichiarate, compresi
   i flussi Inbox, e controllare che l'installazione non registri server MCP.
7. **Parità e rilascio.** Confrontare le viste originali e centralizzate su
   desktop e telefono. Verificare login, separazione fra progetti, recupero
   dopo guasti, aggiornamento e rollback in un ambiente isolato. Importare
   una copia dei dati esistenti e confrontare conteggi e contenuti. Prima
   della migrazione reale verificare backup di dati e chiavi. Tenere operativi
   gli otto slot finché il nuovo percorso non è validato e il passaggio
   esplicitamente autorizzato.

## Criterio di completamento

Il risultato è pronto quando la matrice di parità è verificata, i dati
sopravvivono ai riavvii, la revisione resta utilizzabile ad agente spento,
e un feedback raggiunge il progetto e la sessione previsti senza duplicati.
Le funzioni che richiedono un agente vivo indicano chiaramente la disponibilità.
La sola apertura della pagina web non dimostra questi requisiti.
