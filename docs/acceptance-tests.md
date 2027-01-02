# Planweave — prove di accettazione

Ogni prova si esegue in ambiente isolato, con directory dati temporanea e
nessuna modifica alla produzione. I risultati vanno registrati in
[stato](stato-planweave.md) e [matrice](functional-parity.md) con commit e prova
ripetibile. Le prove useranno il server centrale costruito estendendo i moduli
Plannotator; oggi sono il criterio di uscita delle fasi.

## 1. Base e host centrale

1. Da checkout pulito: installazione con lockfile, `postinstall` e build
   nell'ordine review → hook → opencode.
2. Avviare il server centrale in sandbox su `127.0.0.1`, con socket Unix
   separati per gateway e plugin.
3. Aprire la Inbox nativa e una revisione piano: verificare che servano le
   pagine e gli asset originali (nessuna UI duplicata).
4. Due progetti con lo stesso nome in percorsi diversi: nessun dato condiviso o
   visibile tra i due.
5. Confermare che browser e plugin non usino MCP e che la UI non registri
   WebMCP.

## 2. Piano persistente con OpenCode

1. In un profilo OpenCode di prova con plugin nativo collegato al server,
   chiedere all'agente di pubblicare un piano con `submit_plan`.
2. Il tool restituisce ID, versione e link dopo il salvataggio; l'agente
   conclude il turno. Chiudere OpenCode e riavviare il server centrale.
3. Aprire il link in un'altra finestra: ritrovare testo, versione, bozze e
   commenti nell'editor originale. Salvare annotazioni, chiudere e riaprire:
   sono ancora presenti.
4. Chiedere modifiche con OpenCode spento. Riavviare il plugin: il feedback
   arriva una sola volta nella sessione originale; ripetere la conferma dopo
   una risposta persa senza duplicati.
5. Ripetere con approvazione, annullamento, due schede contemporanee e due
   decisioni concorrenti: una sola decisione prevale, una scheda obsoleta non
   approva la versione successiva.
6. Verificare che l'approvazione non avvii automaticamente sviluppo o deploy e
   che un secondo progetto non possa leggere o decidere la revisione.

## 3. Progetti, documenti e versioni

1. Due repository omonimi, due worktree e due sessioni simultanee: identità e
   cronologia restano distinte; spostare un progetto non perde la storia.
2. Pubblicare documenti con Annotate e Annotate Last, creare versioni,
   confrontarle, ripristinarne una come nuova voce.
3. Bozze, bundle, allegati e documenti collegati sopravvivono a riavvio,
   chiusura della scheda e ricarica; i conflitti non sovrascrivono in silenzio.
4. Archivio e ricerca trovano i contenuti giusti nel progetto; nessun dato di
   un progetto appare in un altro.
5. Esportare un progetto e importarlo in un'istanza vuota: contenuti, versioni,
   allegati e riferimenti coincidono.

## 4. Code Review

1. Aprire una Code Review nativa su un diff, salvare commenti per riga e
   decisione; modificare il branch e riavviare il server.
2. Riaprire lo stesso link senza plugin attivo: ritrovare diff, base, commenti
   e stato. Una base Git cambiata viene segnalata e ricontrollata prima di
   applicare azioni.
3. Provare rinomine, file eliminati, binari, guide, PR e azioni Git in
   sandbox; verificare il rifiuto quando la base non corrisponde.
4. Collegare un diagramma al diff: un riordino grafico non produce false
   modifiche architetturali; un cambiamento reale è visibile con riferimento
   alla versione.

## 5. Inbox completo e AI

1. Eseguire i flussi Inbox nativi: thread, Board, domande strutturate,
   allegati, upload, ricerca, notifiche, routine, azioni pianificate e
   collegamenti a revisioni.
2. Con due Inbox collegate in sandbox, eseguire azioni nei due sensi (tag,
   priorità, risposta, avvio) e verificare che restino sul computer
   proprietario; un computer offline mostra il limite dichiarato.
3. Ask this session con sessione attiva, occupata, offline ed eliminata: la
   domanda resta associata alla sessione originale; Ask AI usa il provider
   configurato separatamente; nessun passaggio implicito tra i due.
4. Provider AI simulato in sandbox: fonti mostrate, risposta salvabile come
   decisione; nessuna credenziale reale nei test.
5. Diagrammi interattivi: proporre una modifica da un piano, approvarla,
   verificare in Code Review e Inbox; due agenti che propongono modifiche
   concorrenti alla stessa versione non si sovrascrivono; un riferimento
   ambiguo viene segnalato e ricollocato esplicitamente.

## 6. Funzioni trasversali e collaborazione

1. Da un requisito raggiungere documento, diagramma, piano, revisione, codice e
   test; un collegamento a un test non dichiara il test superato.
2. Aprire Split View con due viste (per esempio diff e diagramma), selezionare
   un elemento e conservare posizione/bozze passando da una all'altra e su
   schermo piccolo.
3. Cercare tra progetti autorizzati e usare la Command Palette; verificare
   che i risultati rispettino i permessi.
4. Passare il lavoro a un altro agente con handoff completo (obiettivo, fonti,
   decisioni, lavoro incompleto, verifiche pendenti) e ritrovare contributi e
   prove in timeline; eseguire una seconda revisione AI con osservazioni
   attribuite.
5. Ripetere dopo disconnessione: bozze, notifiche e eventi non si duplicano né
   si perdono.

## 7. Affidabilità, accesso privato e rilascio

1. Backup completo a server fermo (database, Inbox, allegati, bozze, chiavi) e
   ripristino su istanza vuota: conteggi e contenuti coincidono.
2. Testare migrazioni su copia, aggiornamento e rollback della versione
   precedente in ambiente isolato, con scansione delle immagini.
3. Percorso NetBird → Traefik → Tinyauth dedicato → gateway → server: login,
   separazione progetti, nessuna porta pubblicata, nessuna rotta browser verso
   i plugin, nessun socket Docker montato.
4. Provare desktop e telefono: PWA installabile, responsive, notifiche
   configurabili; verifica accessibilità da tastiera delle viste principali.
5. Importare una copia dei dati esistenti confrontando conteggi e contenuti.
   Prima della migrazione reale verificare backup di dati e chiavi.
6. Gli otto slot esistenti restano operativi fino a validazione e
   autorizzazione esplicita. La prova di rilascio include il ritorno alla
   versione precedente.
