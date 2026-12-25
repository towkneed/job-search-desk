# Dependencies and updates

## Local dashboard

Use Node.js 24 and npm. The local server uses Node HTTP and SQLite. The [package manifest](../web/package.json) pins direct dependencies and the [npm lockfile](../web/package-lock.json) records transitive versions and integrity values. Use npm ci including development dependencies. The launch scripts build the UI and use tsx to run the server.

| Package | Why it is here |
| --- | --- |
| React and React DOM | Share the original dashboard components and editor state between local and hosted builds |
| Lucide React | Consistent SVG controls with accompanying labels |
| Zod | Validate jobs, transcript imports, tool inputs and browser responses |
| TypeScript, React and Node types | Static checks for browser, persistence and adapter contracts |
| Vite and tsx | Build static browser assets and run TypeScript server and test files |

The SVG artwork and install icons are intentional public assets. For an icon change, render the square favicon artwork at 192 and 512 pixels, save as desk-192.png and desk-512.png in web/public, and verify both sizes against the manifest. Do not commit the compiled dist directory.

## Ubuntu companion

Python 3.12, Tk and xdg-utils provide the interface, launcher and URL handler. desktop-file-utils validates registration when present. NumPy converts audio samples and is imported by the shared engine even in file-only mode. PulseAudio client tools enumerate and read input streams. No server-side transcription service is required.

[Python requirements](../desktop/requirements.txt) pin the main speech packages. Faster Whisper performs transcription using CTranslate2. Hugging Face Hub downloads the model files during setup. Its HTTP stack can use socksio for proxy support. The CPU option loads [tiny.en](https://huggingface.co/Systran/faster-whisper-tiny.en) and the optional NVIDIA mode adds [small.en](https://huggingface.co/Systran/faster-whisper-small.en) with CUDA libraries. The normal launcher selects offline mode.

The setup script does not lock all Python transitive packages, model revisions, drivers or GPU builds. For a repeatable installation keep a private record of the OS, Python version, pip freeze output, GPU driver details and checksums of the downloaded models. Review updates in a separate environment before replacing a working one. See [hardware selection](decisions/README.md).

## Development and licensing

The browser exercise uses Playwright with Chrome or its matching Chromium download. CI uses pinned GitHub checkout and Node setup actions with read-only repository access. Test jobs need no personal data or secrets. The separate npm audit job checks the entire lockfile, including development dependencies. Review advisory fixes and test any major version changes before merging. The optional Site requires a compatible host, storage binding and identity service.

The [MIT license](../LICENSE) covers project code. Package, action, driver, font and model licenses remain with their publishers. Review the relevant distribution terms and retain required notices before shipping bundled third-party assets. This repository does not distribute speech weights or CUDA binaries.
