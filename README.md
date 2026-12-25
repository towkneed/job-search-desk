# Job Search Desk

A personal application tracker with a companion Ubuntu app for local interview transcription and résumé versioning.

A recruiter calls about a role you applied for three weeks ago. Which résumé did they get? Open the opportunity, select **Contacts & files**, and open the saved version. Interview Notes checks that copy against its original digest, even if your working résumé has changed.

**Start locally with no ChatGPT account, paid plan or API key.** The original project used a private ChatGPT Site. This public edition includes a local React dashboard, a SQLite database, an optional desktop app, and reference adapters for a private Site.

[User guide](docs/user-guide.md) · [Private setup](docs/private-deployment.md) · [API](docs/api-reference.md) · [Privacy](docs/privacy.md) · [Architecture](docs/architecture.md)

## Try it with fictional data

Install [Node.js 24 with npm](https://nodejs.org/en/download) and Git. Node.js 22.22.1 or later in the 22.x series also works. From a Bash terminal, run

```sh
git clone https://github.com/towkneed/job-search-desk.git
cd job-search-desk
bash install-dependencies.sh
cd web
npm run demo
```

Type `http://127.0.0.1:4317` in your browser. Look for **Demo desk** in the sidebar. Try the priority queue, move a card in Pipeline, then open the technical panel in Lessons learned. Stopping the server with Ctrl+C discards the demo database. [Demo walkthrough and screenshot instructions](screenshots/README.md).

For your own records, stop the demo and run `npm start` from `web/`. This creates a separate, persistent desk. Keep the terminal open. The local server is intended for one user on a trusted computer. Other users or processes on that machine can reach the loopback port. Do not expose it on a network.

## Install or repair dependencies

Run `bash install-dependencies.sh` in the repository root. The [installer](install-dependencies.sh) reinstalls locked web packages and builds the dashboard. This includes the local TypeScript compiler, even when npm normally skips development packages. No global compiler is needed. If you see `tsc: not found`, stop the server, run the installer, then restart.

For optional Interview Notes dependencies, choose one of the [desktop modes](docs/dependencies.md#installer-modes). Run `bash install-dependencies.sh --help` for a summary. See [desktop setup](desktop/README.md) for launcher registration and audio checks.

## What you can do

- Track applications, recruiter contacts, interview rounds, follow-ups and duplicate submissions.
- Capture feedback after interviews and turn it into specific practice tasks.
- Save a dated local copy of a résumé or cover letter and reopen it by version ID.
- Transcribe English interviews locally with consent. Keep the transcript on disk or deliberately import selected material.
- Export job details as CSV or full records as JSON. Back up the local archive separately.

Install [Interview Notes](desktop/README.md) only if you need local files or transcription. The dashboard works independently.

## ChatGPT and hosting

| Use case | Requirement |
| --- | --- |
| Personal desk or demo on your PC | Node.js 24 or 22.x from 22.22.1, with npm. No ChatGPT subscription. |
| Local speech recognition | Ubuntu, Python, audio tools and downloaded Whisper model weights. No OpenAI API calls. |
| Creating a private ChatGPT Site | Optional. OpenAI lists Plus, Pro, Business and Enterprise. Free and Go do not include Sites. Workspace controls may apply. |
| Working with the desk from a ChatGPT conversation | Optional Site MCP integration. Requires configuration and permission to use the relevant tools. |

Plan information checked December 24, 2026. See [OpenAI’s Sites guide](https://help.openai.com/en/articles/20001339-creating-and-using-chatgpt-sites) and [current pricing](https://learn.chatgpt.com/docs/pricing). Building and editing use plan allowances. Hosting terms can change. The [deployment guide](docs/private-deployment.md) explains what is included here and what must be configured separately.

## Engineering review

The [standards and review checklist](CONTRIBUTING.md#engineering-standards) trace the Core and Browser Application Profile requirements to code and tests. The [desktop handoff case study](docs/ai-assisted-development.md) follows a reported failure through diagnosis, recovery and regression testing.

## Development and attribution

**Toney Biegalski** led product design, requirements, architectural direction, acceptance testing and release decisions.

**Sol (OpenAI ChatGPT)** contributed architectural recommendations, generated the implementation code, helped diagnose defects, and drafted tests and documentation.

See [project credits](AUTHORS.md) and [a case study of the desktop handoff](docs/ai-assisted-development.md). To run checks or propose changes, see [Contributing](CONTRIBUTING.md).

## License

[MIT](LICENSE). See [third-party dependencies](docs/dependencies.md) for separately distributed software and model weights.
