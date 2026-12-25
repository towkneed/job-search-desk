# Demo walkthrough and screenshots

Capture fictional records from a fresh demo. Use a clean browser profile with no extensions or personal bookmarks. Never rely on blurring real applications or contact details.

## A short walkthrough

Run `npm run demo` in `web/` after `npm ci`. Type `http://127.0.0.1:4317` in the browser. Check for **Demo desk**. Open the menu to see it at narrow widths.

1. **Overview** shows follow-ups alongside the next interview. Juniper Relay is preparing for an architecture review.
2. **Lessons learned** shows a completed Blue Finch Labs panel awaiting reflection. Expand the reminder, open the interview, add a practice step and save. The reminder count should fall from one to zero.
3. **Documents** shows the résumé label for Juniper Relay. Open that job to show how a local version would be linked. Avoid opening the operating system’s file picker for a public image.

Stop with Ctrl+C. Only the in-memory desk resets. Downloads and desktop archives remain on disk.

## Repeatable capture and keyboard checks

Start from the repository root on Ubuntu with Python 3.12 and Node 24. Stop any server on the desk port. The script starts its own demo, checks which process opened the port and uses a fresh browser context for each width. It opens no local documents.

```sh
(cd web && npm ci && npm run build)
python3 -m venv .venv
.venv/bin/python -m pip install playwright==1.56.0
.venv/bin/python -m playwright install chromium
.venv/bin/python scripts/browser_check.py
```

When Google Chrome is installed the test prefers it. Otherwise it uses Playwright Chromium. The exercise checks 390, 768 and 1440 pixel widths, visible keyboard focus, dialog dismissal, reload and saving an interview lesson. Images are saved to the ignored `screenshots/output/` directory. Review each image at full size before sharing. The visible date, time of day and relative follow-up dates will vary.
