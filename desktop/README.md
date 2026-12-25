# Interview Notes on Ubuntu

This companion handles local résumé history, English transcription, and interview ID selection. It is optional. Start the [dashboard](../README.md) first. Run the commands below from the repository root in a second terminal on a signed-in Ubuntu desktop.

## Documents and ID sync only

Use an Ubuntu desktop with Python 3.12, Tk and a normal desktop application launcher. Install the system prerequisites once.

```sh
sudo apt install python3-venv python3-tk xdg-utils desktop-file-utils
cd desktop
python3 -m venv .venv
.venv/bin/python -m pip install 'numpy==2.5.5'
bash install.sh
bash launch.sh
```

A missing audio service can produce an audio warning without preventing file management. Use **Sync IDs**, choose the job, then **Résumé…** or **Cover letter…**. See [linking and recovery](../docs/user-guide.md#3-link-the-exact-résumé).

## Full speech setup

Install PulseAudio client tools for PulseAudio or PipeWire compatibility. The setup script also runs install.sh and downloads the English model weights. Use your desktop user for setup, launch and tests.

```sh
sudo apt install python3-venv python3-tk xdg-utils desktop-file-utils pulseaudio-utils
cd desktop
bash setup.sh cpu
bash check.sh
bash launch.sh
```

For a compatible NVIDIA installation, substitute `bash setup.sh gpu`. Start with CPU if unsure. The diagnostic runs recognition on silence and checks sources. Run a short, consented practice session before relying on it. See [audio settings](../docs/user-guide.md#5-record-notes-with-permission).

## Browser registration

The installer runs tests and adds **Interview Notes (Job Desk)** plus the `jobdesk-notes` URL handler to your account. Run `xdg-mime query default x-scheme-handler/jobdesk-notes`. Expect `jobdesk-notes-documents.desktop`. Rerun install.sh after moving the checkout. Do not remove a Python environment while the launcher uses it.

The local default is http://127.0.0.1:4317. [Hosted configuration](../docs/private-deployment.md) is optional. Both entry points read the same origin file. Only use a desk you control.

To remove the launchers, remove jobdesk-notes.desktop and jobdesk-notes-documents.desktop from your user applications directory, usually ~/.local/share/applications. Remove the corresponding MIME association in your desktop settings. Removing the application folder does not remove archived documents, transcripts or model weights.
