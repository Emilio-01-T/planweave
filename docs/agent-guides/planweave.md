# Planweave — guida per chi modifica il codice

Planweave è una Web App privata, persistente e multi-progetto costruita **dentro
questo monorepo Plannotator**. Il repository parte dal commit originale
`32ddff0953b399af52ca654871b0f03a486732ae` (`0.29.64`).

## Regole non negoziabili

1. **Nessuna riscrittura.** Riusare server, editor, Inbox, Code Review, guide,
   diagrammi, store e plugin già presenti. Non ricreare un server parallelo, una
   UI alternativa o copie dei gestori nativi.
2. **Estendere, non duplicare.** Aggiungere capacità ai moduli esistenti o
   creare un sottile entrypoint host nel monorepo che importa e compone
   `@plannotator/server`, `@plannotator/ui` e gli editor nativi. La logica di
   dominio resta in un solo posto.
3. **Seam, non fork.** Il backend della UI si cambia con
   `configurePlannotatorUI()` e con i trasporti previsti da `@plannotator/ui`.
   Un nuovo bisogno del frontend si risolve aggiungendo un seam documentato in
   `packages/ui/`, non copiando componenti.
4. **Compatibilità nativa.** I flussi originali di Plannotator devono restare
   funzionanti. Le novità centrali si attivano tramite configurazione del nuovo
   host o opzioni dei moduli, senza rompere CLI, hook e plugin esistenti.
5. **Due runtime server.** Un endpoint dei server piano, review e annotate va
   aggiornato sia in `packages/server/` (Bun) sia in `apps/pi-extension/server/`
   (Node), salvo eccezioni documentate; la logica condivisa vive in
   `packages/shared/`. L'Inbox è solo Bun.
6. **Solo plugin nativi.** Per gli agenti usare plugin, tool, skill, comandi,
   hook ed eventi nativi. Escludere MCP da distribuzione, comandi, configurazione
   e istruzioni della Web App.
7. **Nessun segreto né dato reale nei test.** Sandbox in directory temporanea
   con `PLANNOTATOR_DATA_DIR`; niente accesso a `~/.plannotator`, Inbox reali,
   GitHub CLI reale o Browser. Non stampare `.env`, token, `docker inspect`
   completo o configurazioni reali.
8. **Produzione intatta.** Deploy, collegamento di OpenCode in produzione,
   rotazioni, migrazioni e modifiche ai servizi richiedono autorizzazione
   esplicita dell'operatore. Verificare i backup di chiavi e database prima di
   ogni migrazione.
9. **Documentazione in italiano.** Aggiornare piano, stato, matrice e prove con
   il codice. Conservare le guide originali di Plannotator in inglese e le
   attribuzioni MIT/Apache-2.0.

## Dove intervenire

| Bisogno | Modulo nativo da estendere |
|---|---|
| Host web permanente, URL progetti, autenticazione, gateway | `packages/server/inbox.ts`, nuovo entrypoint host nel monorepo |
| Revisione piano persistente, decisioni, consegna asincrona | `packages/server/index.ts`, `packages/shared/storage.ts`, plugin OpenCode |
| Documenti, Annotate e Annotate Last | `packages/server/annotate.ts`, `packages/editor/` |
| Code Review, diff persistenti, guide, PR | `packages/server/review.ts`, `packages/review-editor/`, `packages/guide-viewer/` |
| Inbox, thread, Board, allegati, ricerca, notifiche | `packages/server/inbox.ts`, `packages/inbox/`, store JSONL nativo |
| Backend alternativo per la UI | `packages/ui/configure.ts`, `packages/ui/README.md` |
| Diagrammi interattivi e collegamenti | `packages/diagrams/`, `packages/ui/components/diagram/`, `packages/system/` |
| Ask AI e Ask this session | `packages/ai/`, `packages/server/ai-runtime.ts`, `apps/opencode-plugin/opencode-session-bridge.ts` |
| Trasporto agenti | `apps/opencode-plugin/`, `apps/hook/`, `apps/pi-extension/`, plugin nativi |

## Metodo di lavoro

1. Leggere la guida originale dell'area in `docs/agent-guides/` e il piano in
   `docs/piano-web-app.md`.
2. Riprodurre prima il comportamento nativo in una sandbox e registrare quale
   gestore, store e client vengono usati.
3. Aggiungere la capacità nel modulo nativo o tramite seam, con test di
   regressione mirati; aggiornare entrambi i runtime server quando serve.
4. Verificare nel browser che l'azione produca lo stesso effetto dell'originale
   e che il dato sopravviva a riavvio e riapertura del link.
5. Aggiornare `docs/stato-planweave.md`, `PROGRESS.md` e la matrice con prova
   eseguibile ed esito. Non dichiarare completata una funzione non provata.

## Test minimi prima di pubblicare

```sh
git diff --check
bun run typecheck
bun test tests/agents-md-size.test.ts
bun test <test dell'area modificata>
bun run build:review && bun run build:hook && bun run build:opencode
```

Le prove di accettazione stanno in `docs/acceptance-tests.md`. I test usano
solo dati sintetici e non avviano browser reali salvo le prove esplicite in
sandbox.

## Git

La cronologia precedente al commit `32ddff09` è conservata. Dopo il reset
iniziale non si riscrive la storia condivisa: usare commit piccoli e leggibili.
I messaggi non contengono attribuzioni AI né collegamenti a sessioni.
