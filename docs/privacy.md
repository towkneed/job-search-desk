# Where your information goes

| Data | Location | When it leaves the computer |
| --- | --- | --- |
| Job details, contacts, interviews and saved feedback | Local SQLite or the configured private Site | When using a hosted desk or deliberately sharing an export or brief |
| Résumés and cover letters | Interview Notes archive on the desktop | The linking workflow sends only identifiers. A manually entered label or URL is also stored in the desk. |
| Speech | In-memory microphone or monitor buffers during recognition | The application does not save or upload raw audio. Meeting software has its own behavior. |
| Transcript | Local JSON under the interview-notes/transcripts directory and any copies you export | Importing text and saving a job puts the text in that desk. Chat tools can request it with explicit inclusion. |
| Picker data | Browser download and local desk-ids.json cache | A configured Site sends the projection to your browser. A hosted request also carries the random request ID. |
| Pending link | Browser local storage, return fragment or clipboard | The desk receives IDs during a save. Clipboard managers, history and browser sync can retain copies. |

The application folder is `~/.local/share/job-search-desk/`. Interview Notes uses the `interview-notes/` subdirectory for models, transcripts, the picker cache and version folders. File permissions limit ordinary file access. The app does not encrypt these files. Protect the device, backups and Downloads directory. The loopback API has no account login and is reachable from other processes and users on the computer.

Ask all participants for permission before starting transcription. Check the selected microphone and monitor. A monitor can capture unrelated calls or notifications. Muting a meeting may leave local capture running. Stop and finish before switching conversations. Review the transcript for errors and remove confidential material before any authorized sharing.

Treat documents as untrusted even after format checks. The application compares a saved file against its recorded SHA-256 digest before opening it. This detects changed bytes against the stored metadata. It cannot establish that an attachment is safe or protect against someone who can change both files.

## Retention and removal

Unlinking leaves the archived version in place. Closing an opportunity keeps its history. Clearing transcript text and saving updates the live job. Older exports, browser downloads, database remnants and backups may still contain it. To retire a desk, stop both apps, verify your backup and remove only the data you intend to discard, including any extra downloads, copies and configured hosted resources. Follow the host’s retention procedures separately.

Use an isolated demo for public screenshots. Never put a real database, transcript, résumé, access token or private deployment link in a bug report. See [safe screenshots](../screenshots/README.md).
