# Planweave — roadmap

Approccio: estendere Plannotator nel suo monorepo, riusando server, editor,
Inbox, Code Review, store e plugin nativi. Nessuna riscrittura parallela.

[Piano](docs/piano-web-app.md) · [Analisi](docs/analisi-web-app.md) ·
[Stato](docs/stato-planweave.md) · [Avanzamento](PROGRESS.md) ·
[Matrice](docs/functional-parity.md) · [Prove](docs/acceptance-tests.md)

| Fase | Lavoro | Dipende da | Prove |
|---|---|---|---|
| 0 | Base `32ddff09`, build/test originali in sandbox, documentazione corretta | — | Base |
| 1 | Host centrale nel monorepo: compone Inbox e gestori piano/review/annotate nativi, contesto progetto/revisione persistente, URL stabili, socket separati | 0 | 1 |
| 2 | Primo flusso piano persistente: plugin OpenCode V2, pubblicazione idempotente, editor nativo, decisione + consegna durevoli, recupero offline | 1 | 2 |
| 3 | Progetti, documenti, Code Review: repository omonimi, worktree, versioni, archivio, allegati, diff persistente, guide, PR, azioni Git | 1, 2 | 1, 3, 4 |
| 4 | Inbox completo e AI: thread, Board, domande, notifiche, routine, linked machines, Ask this session vs Ask AI, integrazioni native | 1, 3 | 5 |
| 5 | Funzioni evolutive e diagrammi: Knowledge, Context Manager, tracciabilità, Split View, ricerca/command palette, timeline, preferiti, checklist, handoff, seconde revisioni AI, diagrammi collegati | 2–4 | 4, 6 |
| 6 | Affidabilità e accesso privato: backup/ripristino, conflitti, permessi, audit, import/export, responsive/PWA, NetBird/Traefik/Tinyauth e socket | 1–5 | 7 |
| 7 | Parità e rilascio: confronto desktop/telefono, migrazione di una copia, aggiornamento e rollback, autorizzazione esplicita | 0–6 | 1–7 |

## Priorità

1. **Fase 1 e 2 subito.** Dimostrare che i moduli nativi possono vivere in un
   server permanente e che un piano pubblicato da OpenCode sopravvive alla
   chiusura dell'agente, al riavvio del server e a un secondo progetto.
2. **Collegare, non replicare.** Per ogni funzione nativa registrare gestore,
   store e client coinvolti; usare seam esistenti e aggiungerne solo se mancano.
3. **Evitare doppie copie e doppi invii.** Decisione + evento nella stessa
   transazione, ID richiesta stabile, conferma del plugin dopo registrazione.
4. **Mantenere la produzione invariata.** Gli otto slot esistenti restano
   operativi fino a validazione e autorizzazione esplicita.

## Regola di chiusura

Per ogni voce della [matrice](docs/functional-parity.md) indicare modulo nativo
esteso, prova ripetibile in sandbox, esito e commit verificato. Aggiornare
README e guida d'uso se cambia il comportamento. Una voce non provata resta
aperta; i test del solo codice originale non contano come prova Planweave.
