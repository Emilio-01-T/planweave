# Planweave — matrice funzionale

Legenda:

- **NATIVO** — funzione presente nel sorgente Plannotator `32ddff09`, da
  conservare e verificare nel nuovo host.
- **DA COLLEGARE** — funzione nativa che richiede il collegamento al server
  centrale persistente o al contesto progetto.
- **DA COMPLETARE** — funzione nativa da estendere (persistenza, più viste,
  trasporto).
- **NUOVO** — funzione evolutiva da aggiungere riusando i componenti nativi.

Nessuna voce è dichiarata completata per Planweave finché non esiste una prova
nel nuovo host. La matrice indica il lavoro previsto, non percentuali.

## 1. Base, accesso, progetto

| Requisito | Base nativa | Intervento | Stato |
|---|---|---|---|
| Build e test riproducibili dalla base | Monorepo, script Bun | Sandbox con `PLANNOTATOR_DATA_DIR` | NATIVO |
| Progetti multi-repository con ID stabile | Inbox `resolveProject` e store progetti | Identità da plugin/repository, non solo percorso server | DA COLLEGARE |
| Repository omonimi e worktree distinti | Inbox progetti | ID stabile e verifica isolamento | DA COLLEGARE |
| URL privati e login | Traefik/Tinyauth esistenti in deploy | Gateway Unix socket, server su `127.0.0.1`, accesso privato | DA COMPLETARE |
| Separazione gateway/plugin | Server loopback e canali agenti Inbox | Due socket Unix distinti, credenziali per progetto, nessuna porta pubblicata | DA COLLEGARE |
| Nessun MCP nella Web App | WebMCP opzionale in `@plannotator/ui` | Disattivare WebMCP nell'host; escludere MCP da comandi e config | DA COLLEGARE |

## 2. Piano e decisioni

| Requisito | Base nativa | Intervento | Stato |
|---|---|---|---|
| Editor piano Markdown con annotazioni | `packages/editor`, plan server | Montare su revisione persistente e URL stabile | DA COLLEGARE |
| Versioni e confronto piano | history, `/api/plan/versions`, PlanDiff | Persistenza per progetto; identità oltre la finestra temporale | DA COMPLETARE |
| Bozze e autosalvataggio | `/api/draft`, generation, retry client | Verificare su URL permanente e più schede | NATIVO |
| Domande strutturate e risposte | Question blocks e decision handlers | Conservare nel contesto revisione persistente | NATIVO |
| Approvazione/modifica con note | `/api/approve`, `/api/deny` | Decisione durevole con controllo versione e stato | DA COMPLETARE |
| Pubblicazione da OpenCode con link | `submit_plan`, bridge sessione | Esito pubblicazione, ID richiesta stabile, ritorno immediato | DA COMPLETARE |
| Revisione utilizzabile ad agente spento | Server di sessione effimero | Server permanente + plugin su socket; editor da URL | DA COLLEGARE |
| Consegna feedback asincrona senza duplicati | Bridge sessione/polling | Eventi persistenti, conferma plugin, deduplicazione | DA COMPLETARE |
| Ask this session distinto da Ask AI | `opencode-session-bridge`, `packages/ai` | Separare provider e sessione originale; sessioni offline/eliminate | DA COLLEGARE |

## 3. Documenti, annotazione, Code Review

| Requisito | Base nativa | Intervento | Stato |
|---|---|---|---|
| Annotate e Annotate Last | `annotate.ts`, editor | Documenti e versioni persistiti, mount centrale | DA COLLEGARE |
| Bundle e documenti collegati | Annotate bundle, draft documenti | Persistenza e navigazione nel progetto | DA COLLEGARE |
| HTML, diagrammi, AsciiDoc, codice | Renderer e viewer nativi | Solo collegamento URL/contesto | NATIVO |
| Code Review diff Git e PR | `review.ts`, `review-editor` | Diff e base persistiti, riapertura dopo cambio branch | DA COMPLETARE |
| Commenti per riga, guide, revisioni | Review editor, guide-viewer | Conservare stato per progetto/versione | DA COLLEGARE |
| Azioni Git e PR | Route review native | Ricontrollo base e autorizzazione nel contesto centrale | DA COLLEGARE |
| Archive, History, Decisions | storage, archivio feedback | Indice per progetto e cronologia unificata | DA COLLEGARE |

## 4. Inbox, agenti, notifiche

| Requisito | Base nativa | Intervento | Stato |
|---|---|---|---|
| Inbox con thread, Board, ricerca, allegati | `startInboxServer`, `packages/inbox` | Ingresso Web App; collegamenti a revisioni/documenti | NATIVO |
| Collegamenti Inbox ↔ revisioni | Thread, plan card, artefatti | Riferimenti stabili per progetto/revisione, senza duplicati | DA COLLEGARE |
| Notifiche, routine, azioni pianificate | Inbox nativa | Verificare nell'host permanente e PWA | NATIVO |
| Computer collegati / linked machines | Inbox machines | Conservare inoltro al computer proprietario e controlli | NATIVO |
| Plugin OpenCode, hook/Claude, Pi e altri | `apps/*-plugin`, `apps/hook`, `apps/pi-extension` | Trasporto al server centrale, niente MCP, prove reali per host | DA COMPLETARE |
| Cline, DSH, OpenClaw | Plugin nativi presenti | Verificare su host reali o dichiarare limite | DA COLLEGARE |
| Permessi per progetto/agente e audit | Guardie e sessioni native | Credenziali revocabili, registro azioni senza segreti | DA COMPLETARE |

## 5. Diagrammi e funzioni evolutive

| Requisito | Base nativa | Intervento | Stato |
|---|---|---|---|
| Diagrammi interattivi in piani/documenti/diff | `packages/diagrams`, UI diagram, System | Collegamento a codice/requisiti/test/decisioni e versioni | DA COMPLETARE |
| Livelli collegati e confronto proposte/implementato | Formato System e guide links | Estensioni viewer e modello, senza perdere formati nativi | NUOVO |
| Project Knowledge | Fonti, wiki, thread, documenti | Indice per progetto con fonti/versioni e superamento | NUOVO |
| Context Manager | AI, annotazioni, skill | Selezione fonti/contesto, token e permessi | NUOVO |
| Requirements & Traceability | Guide, task, link | Collegamento bidirezionale requisito→codice→test→decisione | NUOVO |
| Split View | Editor e review nativi | Due viste con contesto separato e selezioni collegate | DA COMPLETARE |
| Global Search e Command Palette | Ricerca Inbox, shortcut registry | Ricerca unica autorizzata e azioni contestuali | NUOVO |
| Project Timeline, Bookmarks, Workspace Restore | Cronologia/thread/storage | Timeline, preferiti e ripristino selezione/posizione | NUOVO |
| Templates, Task, Checklist | Inbox checklist/board, guide | Modelli, conversione commenti in attività | NUOVO |
| Handoff e collaborazione multi-agente | Sessioni/autori Inbox | Passaggio con fonti, decisioni, lavoro incompleto, verifiche | NUOVO |
| Seconda revisione AI indipendente | Provider AI nativi | Osservazioni confrontabili e attribuite | NUOVO |

## 6. Affidabilità, portabilità, rilascio

| Requisito | Base nativa | Intervento | Stato |
|---|---|---|---|
| Recupero dopo crash e conflitti | Draft generation, JSONL, nonce | Coprire server centrale, più schede/dispositivi e agenti | DA COMPLETARE |
| Backup e ripristino completi | Directory dati e store nativi | Procedura a server fermo, copia provata su istanza vuota | DA COMPLETARE |
| Migrazioni | Store esistenti | Migrazioni provate su copie, con backup chiavi/database | DA COMPLETARE |
| Import/export aperti | Markdown, JSON, patch, allegati | Export progetto completo e import in istanza vuota | NUOVO |
| Responsive, PWA, notifiche | Inbox responsive e manifest/service worker | Estendere all'intera Web App | DA COMPLETARE |
| Dati sintetici e scansione dipendenze | Test sandbox; scansione immagini | Ripetere in CI/locale prima del rilascio | DA COMPLETARE |
| Produzione esistente invariata e rollback | Otto slot operativi | Nessuna modifica senza autorizzazione; prova di ritorno | DA COLLEGARE |
