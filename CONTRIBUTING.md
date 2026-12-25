# Contributing to Job Search Desk

A reviewer should be able to reproduce a change without seeing anyone’s job search. Use fictional employers, a temporary home directory for integration tests, and locally created sample documents. Never attach real desk exports, résumés, transcripts or screenshots of private records to issues.

## Engineering standards

This project adopts **Core 0.1.0** and **Browser Application Profile 0.1.0** from [Software Engineering Standards](https://github.com/towkneed/software-engineering-standards), pinned to [79530292a9bc025dbca86cbc9131de51c02d0aa9](https://github.com/towkneed/software-engineering-standards/tree/79530292a9bc025dbca86cbc9131de51c02d0aa9). Core covers both programs. The browser profile also covers the handoff to the native app.

The canonical source may require access. The public build and checks run independently. To inspect the exact standards with access, run these commands from the repository root using a fresh sibling directory.

```sh
git clone --no-checkout https://github.com/towkneed/software-engineering-standards.git ../desk-standards
pin=79530292a9bc025dbca86cbc9131de51c02d0aa9
git -C ../desk-standards show "$pin:standards/core.md"
git -C ../desk-standards show "$pin:standards/profiles/browser-application.md"
```

Review the upstream changelog and the impact on both clients before moving the pin. Record any exception under [docs/decisions](docs/decisions/README.md). The following review checklist applies equally to human and AI contributions.

## Review checklist

| Question | Where to inspect | Evidence to provide |
| --- | --- | --- |
| Does untrusted input reach the UI or a file operation unchecked? | [Schema](web/lib/model.ts), [response validation](web/lib/response.ts), [archive](desktop/archive_docs.py) | A normal example and a rejected invalid example |
| Can a retry duplicate a write or replace a newer edit? | [Save policy](web/server/records.ts), [persistence](web/server/sqlite.ts), [return handling](web/lib/local-files.ts) | A replay, stale version and recovery test |
| Can permissions or data exposure be reduced? | [Picker fields](web/lib/interview-ids.ts), [server](web/server/http.ts), [hosted adapter](web/sites/adapter.ts) | Check missing identity, wrong origin and fields deliberately left out |
| Can someone operate it with a keyboard and recover after navigation? | [Dashboard](web/app/page.tsx), [editor](web/app/editor.tsx), [browser exercise](scripts/browser_check.py) | Record widths, zoom, focus, reload and failure behavior |
| Can another developer take over? | [Contracts](docs/api-reference.md), [dependencies](docs/dependencies.md), [operations](docs/user-guide.md) | Test steps, version or migration impact, limitations and rollback |

## Run the checks

Use Node 24 and Ubuntu with Python 3.12, venv, Tk and xdg-utils. Run from the root. No speech model, recording device or cloud account is needed.

```sh
bash scripts/test-installer.sh
bash install-dependencies.sh files
(cd web && npm audit --audit-level=low && npm test)
git diff --check
```

After building, run `node web/tests/startup.mjs` with port 4317 free to verify both server modes using a temporary home. CI repeats startup on Node 22.22.1 and Node 24.

Run the [browser exercise](screenshots/README.md) with the desk stopped. At 200% zoom repeat the job edit, move through every tab, save, reopen, and confirm focus is visible and fields are reachable. Test a second window editing the same job. The stale save should fail and leave the draft available. Repeat a document return with a different browser profile and check that it requires confirmation. Test live capture only in a permitted practice call.

## Propose a change

Describe the user-visible problem, why the change works, and how to reproduce the failure and recovery. List checks run and checks still outstanding. Document public API and data format changes with migration steps. Explain any new dependency, pin it where practical, review its license, and include relevant lockfile changes. Keep build output and local state out of the patch.

The private edition is a separate working environment. Port individual changes here with synthetic fixtures and review the staged diff for identifiers, embedded URLs, credentials and personal data. Never merge private history into this repository. Keep the credits in [AUTHORS.md](AUTHORS.md) and the README aligned. The attribution check reports changes and CODEOWNERS requests review. Neither changes push permissions.
