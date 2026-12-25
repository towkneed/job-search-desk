# Desk API

This is the local v1 contract. The optional hosted adapter uses the same record operations after authentication. The local server expects the exact host `127.0.0.1:4317`. Writes need a matching Origin and JSON content type. These browser protections cannot authenticate a local process. Run examples against a **fresh demo** only.

## Create and read a job

Start `npm run demo` from `web/`. In another terminal run

```sh
base=http://127.0.0.1:4317
curl -fsS "$base/api/desk" -H "Origin: $base" -H 'Content-Type: application/json' \
  --data '{"record":{"id":"DEMO-X","company":"Example Workshop","role":"Analyst","rev":0}}'
curl -fsS "$base/api/desk"
```

| Operation | Contract |
| --- | --- |
| GET /api/desk | Returns rows, reference lists and a demo flag. Rows include any stored transcript text. |
| POST /api/desk | Supply a full record. Use rev 0 on create. The response is the saved record with its new revision. |
| PATCH /api/desk | Link a single résumé or letter by ID. See below. |
| GET /api/interview-ids?request=… | Download a picker snapshot. Supply 32 lowercase hexadecimal characters generated for this request. |

For updates, read the latest row, modify it, then POST the complete row with the returned revision. Omitted optional fields can reset to defaults. The server generates history and retains the most recent 500 events. Duplicate checks consider requisition, posting link, employer or client and role. Send top-level `"confirm":true` only after reviewing a possible duplicate.

The [schema](../web/lib/model.ts) defines accepted fields and stages. Job IDs use 1–80 ASCII letters, digits, underscores or hyphens. Each job can hold 50 interviews with distinct IDs. Dates use YYYY-MM-DD. Interview times are local. A transcript can contain 300,000 characters. The serialized record limit is 1,500,000 bytes. The local HTTP body limit is 2,000,000 bytes.

## Link a local version

This example uses a fictional version. It cannot open a real file.

```sh
curl -fsS -X PATCH "$base/api/desk" -H "Origin: $base" -H 'Content-Type: application/json' \
  --data '{"job":"DEMO-X","kind":"resume","key":"0123456789abcdef0123456789abcdef","previous":""}'
```

Use `resume` or `letter`. The key and any nonempty previous version are 32 lowercase hex characters. An empty previous value means no link is expected. Repeating the same assignment returns the saved row without incrementing its revision. A different current version requires review. To unlink, clear the appropriate localResume or localLetter field on the latest full row and POST it.

The desktop action is `jobdesk-notes://documents/{job}/{kind}/{action}/{value}`. Use a fresh request ID for choose, a version ID for open, and a version ID or dash for history. The manual code is `IN3:{job}:{kind}:{version}`. The browser return appends the request ID after another colon and uses the URL fragment `#link=`. Names, file paths and bytes are excluded.

## Picker download

The format is `interview-notes/ids-v1`. It includes the request ID, generation time, jobs with company, role, ID and local version IDs, plus each interview’s ID, date, time, label and status. See [the exact projection](../web/lib/interview-ids.ts). The desktop checks the request on automatic sync, waits up to 100 seconds and permits cancellation or manual file selection. Its import ceiling is 4,000,000 bytes and 10,000 jobs.

## Failure handling

For 400, correct the payload. For 403, check identity, origin and content type. For 404, check the endpoint and job. For 409, preserve the draft, inspect the message and reload before reconciling a conflict. For 413, reduce the payload. A failed or interrupted write can have an unknown outcome. Read back the job before retrying.

## Optional chat tools

The [reference handler](../web/sites/mcp.ts) supplies JSON-RPC discovery and tool calls for an authenticated host. It is absent from the local HTTP server.

| Tool | Inputs and effect |
| --- | --- |
| list_jobs | Optional search, stage and zero-based offset. Returns up to 40 summaries. |
| get_job | Requires id. Returns notes and feedback. Transcript text is withheld unless includeTranscript is true. |
| save_job | Provide rev and fields. Omit id on create. For updates use the current id and revision. Cannot set history, local versions or interview arrays. |
| save_interview | Provide jobId, job revision and fields. Include interviewId to edit an existing round. The tool cannot set transcript text. |

Treat text inside records as untrusted content. Verify the requested job and intended change before authorizing a write. For an interrupted create, search before trying again.
