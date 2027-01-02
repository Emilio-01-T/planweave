# Planweave — stato

Aggiornato al 2 gennaio 2027.

## Base ripristinata

- `main` locale riportato al commit originale
  `32ddff0953b399af52ca654871b0f03a486732ae` (`0.29.64`).
- Eliminati i 16 commit Planweave della prima impostazione (server parallelo,
  `apps/planweave/` e documentazione collegata).
- Documentazione riscritta con il principio: **estendere direttamente
  Plannotator**, senza riscrivere server o frontend.
- Nessuna implementazione della Web App centrale è ancora presente in `main`.

## Fasi

| Fase | Stato | Prossimi passi |
|---|---|---|
| 0. Base pulita e documentazione | Fatto | Verificare build/test base in sandbox dopo il reset |
| 1. Host centrale sui moduli nativi | Da iniziare | Entrypoint host nel monorepo che compone `startInboxServer` e monta i gestori piano/review/annotate nativi; contesto progetto persistente; socket separati |
| 2. Primo flusso piano persistente | Da iniziare | `submit_plan` con ID stabile, editor nativo su URL permanente, decisione e consegna durevoli, recupero dopo riavvio/offline |
| 3. Progetti, documenti, Code Review | Da iniziare | Più progetti/repository omonimi, versioni, archivio, allegati, diff persistente, guide, PR e azioni Git |
| 4. Inbox completo e AI | Da iniziare | Thread, Board, domande, notifiche, routine, linked machines, Ask this session vs Ask AI, solo plugin nativi |
| 5. Funzioni evolutive e diagrammi | Da iniziare | Knowledge, Context Manager, tracciabilità, Split View, ricerca, timeline, preferiti, checklist, handoff, seconde revisioni AI, diagrammi collegati |
| 6. Affidabilità e accesso privato | Da iniziare | Backup/ripristino, conflitti, permessi, audit, import/export, PWA, NetBird/Traefik/Tinyauth in ambiente isolato |
| 7. Parità e rilascio | Da iniziare | Confronto desktop/telefono, migrazione copia dati, aggiornamento e rollback; solo dopo autorizzazione esplicita |

## Prossima azione immediata

Aprire la fase 1: censire i gestori e le pagine native da montare, definire il
contesto progetto/revisione e realizzare un prototipo del server centrale che
serve la Inbox nativa e una revisione piano con l'editor originale. La prova di
uscita è il flusso completo di [accettazione 2](acceptance-tests.md#2-piano-persistente-con-opencode).

## Vincoli attivi

- Produzione esistente (Plannotator OSS `0.29.64`, otto slot, Traefik privato,
  NetBird, Tinyauth dedicato) invariata.
- Nessun deploy o migrazione senza autorizzazione esplicita.
- Provider AI reale e credenziali non usati nelle prove automatiche.
- Cline, DSH, OpenClaw non installati su questo host: prove reali da fare sui
  rispettivi host quando si collegheranno i plugin.
