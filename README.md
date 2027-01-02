# Planweave

Planweave è una Web App privata e multi-progetto per rivedere piani, documenti,
diff Git, diagrammi e conversazioni con gli agenti AI. È costruita **direttamente
sul sorgente di Plannotator**, senza riscrivere i suoi editor o il suo server.

Base indipendente: Plannotator `0.29.64`, commit
`32ddff0953b399af52ca654871b0f03a486732ae`.
La documentazione originale è conservata in
[README.plannotator.md](README.plannotator.md). Licenze: [MIT](LICENSE-MIT) e
[Apache-2.0](LICENSE-APACHE).

## Regola di sviluppo

Il repository riparte dal sorgente Plannotator integro. Le funzionalità esistenti
restano nel codice originale e vengono collegate al server centrale permanente
estendendo i moduli nativi:

- server: `packages/server/` (Inbox, piano, Code Review, annotazione);
- interfacce: `packages/inbox/`, `packages/editor/`, `packages/review-editor/`,
  `packages/ui/`;
- plugin: `apps/opencode-plugin/`, `apps/hook/`, `apps/pi-extension/` e gli
  altri plugin nativi;
- persistenza e tipi condivisi: `packages/shared/` e `packages/core/`.

Non si crea un server parallelo che replica una parte di Plannotator e non si
ricostruiscono gli editor. Dove manca un punto di collegamento si aggiunge un
seam al codice nativo (per esempio in `@plannotator/ui/configure` o in
`packages/server/`), mantenendo funzionanti i flussi originali. Gli agenti
usano solo plugin, tool, skill, comandi, hook ed eventi nativi: **niente MCP**.

## Stato

La base è stata riportata al commit originale `32ddff09`. I commit Planweave
della prima impostazione (server parallelo) sono stati eliminati. La
documentazione descrive ora il nuovo approccio; la Web App centrale deve
ancora essere costruita collegando i moduli nativi.

Documenti:

- [Piano completo](docs/piano-web-app.md)
- [Analisi del sorgente e punti di estensione](docs/analisi-web-app.md)
- [Guida di sviluppo](docs/planweave.md)
- [Stato e prossimi passi](docs/stato-planweave.md)
- [Roadmap](ROADMAP.md) · [Avanzamento](PROGRESS.md)
- [Matrice funzionale](docs/functional-parity.md)
- [Prove di accettazione](docs/acceptance-tests.md)
- [Regole per gli agenti](docs/agent-guides/planweave.md)

## Base riproducibile

Servono Bun 1.5, Node.js e Git. Dalla radice del repository, su un albero pulito:

```sh
bun install --frozen-lockfile --ignore-scripts
bun run postinstall
bun run build:review && bun run build:hook && bun run build:opencode
```

I test e gli script di sviluppo non toccano i dati reali `~/.plannotator`:
usare una directory temporanea e `PLANNOTATOR_DATA_DIR` (vedere
[guida di sviluppo](docs/planweave.md)).

## Accesso e produzione

La produzione Plannotator esistente (otto slot, Nginx su socket Unix, Traefik
privato, NetBird e Tinyauth dedicato) resta invariata. Qualsiasi deploy,
migrazione o modifica ai servizi in produzione richiede autorizzazione
esplicita dell'operatore. Il futuro accesso Planweave seguirà
NetBird → Traefik → Tinyauth dedicato, con server solo su `127.0.0.1` e socket
Unix separati per gateway e plugin: nessuna porta pubblicata e nessun socket
Docker montato.
