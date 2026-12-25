# Dependencies and updates

## Installer modes

Start with Git, Bash and [Node.js 24 with npm](https://nodejs.org/en/download). Node.js 22.22.1 and newer 22.x releases are also supported. The script checks Node and npm before installing project dependencies. Run it from the repository root as your regular user. Stop the desk first. A repeat install replaces web/node_modules, rebuilds web/dist and leaves personal records alone.

| Command | What it installs |
| --- | --- |
| `bash install-dependencies.sh` | Web packages from the npm lockfile, including the build tools |
| `bash install-dependencies.sh files` | Dashboard plus the Python environment for documents and ID sync |
| `bash install-dependencies.sh cpu` | Dashboard plus local speech recognition and the English CPU model |
| `bash install-dependencies.sh gpu` | CPU setup plus a compatible NVIDIA runtime and model when available |

On Ubuntu add `--ubuntu` after **files**, **cpu** or **gpu** to install system prerequisites through apt. Only this option invokes sudo. Review the package list before confirming. It includes Python, Tk, venv, XDG utilities and desktop-file-utils. Speech modes also add pulseaudio-utils. Supply an existing NVIDIA driver for GPU use. Check the setup output for CPU fallback.

Desktop modes reuse `desktop/.venv`. Switching to a smaller mode leaves existing packages and downloaded models intact. The installer runs desktop tests but does not register a URL handler, launch a server or capture audio. Follow [desktop setup](../desktop/README.md) to register and launch the app.

### Missing tsc

The [TypeScript compiler](https://github.com/microsoft/TypeScript) is the `tsc` executable in the npm package `typescript`. Run `web/node_modules/.bin/tsc --version` from the repository root to check the installed copy. A bare `tsc` command can fail outside npm scripts even when the project is installed correctly.

If Bash is unavailable, use `npm ci --include=dev --include=optional --bin-links=true` and `npm run build` inside `web/` for the same web installation. If npm fails, check the first error, registry access, write permissions and the Node version. Preserve the committed lockfile.

## Local dashboard

Use the Node.js versions listed above with npm. The local server uses Node HTTP and SQLite. The [package manifest](../web/package.json) pins direct dependencies and the [npm lockfile](../web/package-lock.json) records transitive versions and integrity values. Use npm ci including development dependencies. The launch scripts build the UI and use tsx to run the server.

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
