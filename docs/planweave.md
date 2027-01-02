# Planweave — guida di sviluppo

Guida pratica per lavorare sulla base Plannotator `32ddff09` ed estenderla
verso la Web App centrale. La Web App non è ancora implementata: i comandi qui
sotto verificano il sorgente originale e preparano le estensioni.

## Preparazione

Servono Bun 1.5, Node.js e Git. Dalla radice del repository:

```sh
bun install --frozen-lockfile --ignore-scripts
bun run postinstall
bun run build:review && bun run build:hook && bun run build:opencode
```

L'ordine di build è importante: review, hook (include Inbox), opencode.

## Sandbox e dati

Ogni prova usa una directory dati temporanea, esterna al checkout e priva di
segreti:

```sh
TMP_DATA="$(mktemp -d)"
export PLANNOTATOR_DATA_DIR="$TMP_DATA"
```

Non usare `~/.plannotator`, Inbox reali, configurazioni personali o GitHub CLI
reale durante i test. Rimuovere solo le directory temporanee create dalla prova.

## Verifiche di base

```sh
git diff --check
bun run typecheck
bun test tests/agents-md-size.test.ts
bun run test:sandbox
```

Per le aree modificate eseguire i test mirati (per esempio
`packages/server/...`, `packages/editor/...`,
`packages/review-editor/...`, `apps/opencode-plugin/...`). Le prove complete
richiedono tempo: eseguire prima il sottoinsieme coinvolto.

## Come estendere senza riscrivere

1. **Localizzare il modulo nativo.** Usare `docs/agent-guides/` e
   [analisi del sorgente](analisi-web-app.md). Per server e UI preferire i
   moduli esistenti: `packages/server/`, `packages/inbox/`, `packages/editor/`,
   `packages/review-editor/`, `packages/ui/`, `packages/shared/`.
2. **Definire il seam.** Se la UI deve parlare con un backend diverso, usare
   `configurePlannotatorUI()` o aggiungere un seam documentato in
   `packages/ui/`. Se cambia un endpoint, aggiornare sia il server Bun sia il
   server Node di Pi (eccezione: Inbox solo Bun).
3. **Host centrale.** Il server permanente vive nel monorepo e compone i moduli
   nativi: avvia l'Inbox e monta i gestori piano/review/annotate nativi con
   contesto progetto/revisione persistente e le pagine già compilate. Non creare
   un server parallelo con route o store duplicati.
4. **Plugin.** Usare i plugin nativi esistenti (OpenCode V2, hook, Pi e gli
   altri) aggiungendo il trasporto verso il server centrale su socket Unix
   privato. Nessun MCP in manifest, comandi, istruzioni o configurazione.
5. **Compatibilità.** I flussi originali devono continuare a funzionare. Le
   novità si attivano tramite configurazione dell'host o opzioni dei moduli.

## Accesso privato (da realizzare in fase 6)

Architettura prevista:

```text
NetBird -> Traefik -> Tinyauth dedicato -> gateway (Unix socket) -> server Planweave 127.0.0.1
                                                                  ^
plugin agenti ------------------- Unix socket separato ----------+
```

Nessuna porta pubblicata, nessun mount del socket Docker, nessuna rotta browser
verso i plugin, nessuna condivisione dei cookie dell'operatore con gli agenti.
Le credenziali dei plugin sono revocabili e limitate per progetto/operazione.
Le funzioni locali della Inbox restano indirizzate al computer proprietario.

## Dati, backup e migrazioni

- Inventariare e riusare gli store nativi (JSONL Inbox, history, archive,
  draft, allegati) prima di aggiungere formati.
- Per decisione ed evento di consegna serve atomicità: valutare SQLite con
  transazioni e migrazioni, senza duplicare dati già nello store Inbox.
- Il backup comprende database, directory Inbox, allegati, bozze e chiavi; va
  eseguito a server fermo o con procedura coerente e provato su una copia.
- Prima di qualsiasi migrazione reale verificare backup di chiavi e database e
  ottenere autorizzazione esplicita.

## Produzione

La produzione Plannotator esistente resta invariata: otto slot `19432-19439`,
Nginx su socket Unix, Traefik privato, NetBird e Tinyauth dedicato. Non
modificare servizi, volumi o configurazioni di produzione durante lo sviluppo.
Ogni deploy o passaggio richiede autorizzazione esplicita dell'operatore.

## Documentazione

Tutte le guide Planweave sono in italiano. Le guide originali di Plannotator in
`docs/agent-guides/` restano in inglese. Aggiornare con ogni modifica
[stato](stato-planweave.md), [avanzamento](../PROGRESS.md) e
[matrice](functional-parity.md), indicando la prova eseguita e l'esito.
