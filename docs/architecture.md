# How the desk works

The dashboard owns application history. Interview Notes owns local document versions and transcripts. Either application can run without the other. The two share job and interview IDs.

| Responsibility | Implementation |
| --- | --- |
| Edit, search and review | [React UI](../web/app/page.tsx) and [editor](../web/app/editor.tsx) |
| Validate job fields, decide when a review is due | [Domain model](../web/lib/model.ts) |
| Interpret requests and apply save rules | [HTTP API](../web/server/api.ts) and [record service](../web/server/records.ts) |
| Store one JSON record per job | [SQLite](../web/server/sqlite.ts) or the optional [owner-scoped D1 adapter](../web/sites/adapter.ts) |
| Read a minimal job list | [Picker projection](../web/lib/interview-ids.ts) and [desktop validation](../desktop/desk.py) |
| Capture speech and archive files | [Engine](../desktop/engine.py) and [document store](../desktop/archive_docs.py) |

## What happens when a résumé comes back

1. The browser stores the expected job, document type, previous version, request ID and time. It opens a narrowly defined desktop action.
2. The desktop validates the request. The user chooses a file. The app saves its bytes and metadata together under a random version ID.
3. The browser receives a fragment containing IDs. A matching request under 20 minutes old can save automatically. Otherwise the user reviews the version. A copied code also supports manual recovery.
4. The server compares the previous document ID before saving. Replaying the same assignment is harmless. A competing assignment fails. The database checks the job revision at write time.
5. An open editor can merge an isolated document change while keeping unrelated draft edits. A competing field edit requires review. The browser refreshes on focus, relevant storage changes and every 30 seconds while visible.

See [the defect report](ai-assisted-development.md) and [wire formats](api-reference.md).

## Scope and recovery

The local process serves compiled assets and the API on one loopback origin. It reads all jobs for a single user. This keeps search simple for a personal collection. Large transcripts increase transfer time. Keep long material in Interview Notes. The demo uses an independent in-memory database populated by [fictional fixtures](../examples/demo.mts).

The optional Site adapter changes storage and requires a verified owner. The local server exposes no chat tools. See [deployment](private-deployment.md) for isolation checks and [backup and restore](user-guide.md#7-back-up-and-restore) before migrating data.
