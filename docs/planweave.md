# Planweave — ambiente locale di sviluppo

Questa versione è destinata al collaudo con un solo operatore fidato. Non è
pronta per la produzione. Il server è indipendente dalla CLI e dal plugin.
Usare una directory dati privata esterna al checkout e un workspace di prova
privo di segreti. Non riutilizzare dati e chiavi di un'installazione esistente.

## Preparazione

Con Bun 1.5, Node e Git dalla radice del monorepo:

```sh
bun install --frozen-lockfile --ignore-scripts
bun run postinstall
bun run build:planweave
export PLANWEAVE_DATA="$HOME/.local/share/planweave-dev"
bun apps/planweave/init.ts demo /percorso/assoluto/del/workspace
bun run planweave
```

Il comando di inizializzazione accetta più coppie nome/percorso e genera
chiavi casuali distinte senza stamparle. Non sovrascrive i file esistenti.
Conservare `projects.json` lato server, `plugin.json` e `client/` lato plugin.
Per più agenti distribuire solo le voci di loro competenza. Lo stesso utente
locale può leggere i propri file: non eseguire agenti non fidati sotto questa
identità. Il registro è `reviews.sqlite` con WAL, separato da Plannotator.

Aprire `http://127.0.0.1:19440`. La porta è configurabile con `PLANWEAVE_PORT`.
L'interfaccia locale non ha un login autonomo: tutti i progetti configurati
sono visibili all'operatore. Non pubblicare la porta. `PLANWEAVE_ORIGIN`
imposta l'origine esatta del browser senza slash finale; `PLANWEAVE_SOCKET`
seleziona il socket Unix privato del plugin (permessi `0600`). Il gateway
privato con autenticazione e relay web separato richiede collaudo prima di
qualsiasi passaggio da Dokploy. Nessuna rotta HTTP del browser serve i plugin.

## Plugin OpenCode V2

In un profilo di prova, caricare il modulo locale compilato
`apps/opencode-plugin/dist/planweave.js` con export predefinito e impostare
`PLANWEAVE_PLUGIN_CONFIG` al percorso assoluto di `plugin.json` nel processo
OpenCode. Evitare di caricare insieme il plugin originale: entrambi definiscono
`submit_plan`. La directory della sessione deve coincidere con il percorso
reale registrato. Questa build separata non registra MCP e non avvia la CLI.

- `submit_plan`: prima pubblicazione tramite `edits` con `start: 1` e piano
  completo. Per revisioni successive usare `parent` con ID della versione
  precedente. La risposta contiene il link. L'agente riceve istruzioni di
  fermarsi; il plugin non interrompe forzatamente il turno.
- `planweave`: `list`, `read`, `feedback` e `publish`. Una `review` senza
  contenuto acquisisce `git diff HEAD` dei file tracciati nella directory.
  Esaminare il perimetro prima della pubblicazione. Escludere dati sensibili.
- In **Attività**, le domande alla sessione registrata attendono il ritorno
  del plugin. Usano `session.generate`, che può consumare credito del provider.
  Le decisioni vengono salvate prima della consegna. L'operatore decide quando
  riprendere il lavoro. Il plugin mantiene i feedback ricevuti su disco.

## Verifiche e limiti

`bun run test:planweave` esegue test isolati su SQLite e socket Unix e apre
con Chromium headless i bundle originali prodotti dalla build. Impostare
`CHROMIUM` se l'eseguibile è diverso da `/usr/bin/chromium`. Le prove non
usano account, provider AI o servizi remoti. Non dimostrano l'integrazione
con un host OpenCode reale.

La vista Inbox di questa versione raccoglie le revisioni pendenti. La parità
con l'intera Inbox originale, i provider AI, i comandi dei vari agenti e le
operazioni Git dal browser rimane da verificare e completare. La visualizzazione
degli editor usa frame dello stesso dominio con API separate per ID. Le
impostazioni sono comuni all'operatore. Importare solo documenti fidati.
I sorgenti ereditati restano disponibili per confronto e contengono ancora
percorsi MCP della distribuzione originale: non installare questi pacchetti
come parte di Planweave. Il piano descrive anche funzioni future.
