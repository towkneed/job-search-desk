"""Per-user XDG registration. No background processes."""
import os
from pathlib import Path
import shutil
import subprocess
import sys

SCHEME = 'x-scheme-handler/jobdesk-notes'
NAME = 'jobdesk-notes-documents.desktop'


def quote(path):
    value=str(path)
    if not value.isprintable() or any(c in value for c in '%"\\$`'):
        raise ValueError("Extract into a simple folder such as ~/Apps/job-search-desk.")
    return '"'+value+'"'


def install():
    base=Path(__file__).resolve().parent
    apps=Path(os.environ.get("XDG_DATA_HOME") or Path.home()/".local/share")/"applications"
    apps.mkdir(parents=True,exist_ok=True)
    entries={NAME:('Interview Notes Documents',quote(sys.executable)+' '+quote(base/'documents.py')+' %u',
                  "NoDisplay=true\nMimeType="+SCHEME+";"),
             'jobdesk-notes.desktop':('Interview Notes (Job Desk)','/bin/bash '+quote(base/'launch.sh'),"Categories=Office;")}
    for name,(title,cmd,extra) in entries.items():
        path=apps/name
        if path.is_symlink() or (path.exists() and 'X-Interview-Notes-Version=3' not in path.read_text()):
            raise ValueError(f"Another app owns {path}. Nothing was overwritten there.")
        path.write_text(f"[Desktop Entry]\nType=Application\nName={title}\nExec={cmd}\nIcon=accessories-text-editor\nTerminal=false\nX-Interview-Notes-Version=3\n{extra}\n")
        if shutil.which('desktop-file-validate'):
            subprocess.run(['desktop-file-validate',str(path)],check=True)
    if shutil.which('update-desktop-database'):
        subprocess.run(['update-desktop-database',str(apps)],check=False)
    subprocess.run(['xdg-mime','default',NAME,SCHEME],check=True)
    actual=subprocess.check_output(['xdg-mime','query','default',SCHEME],text=True).strip()
    if actual!=NAME:
        raise RuntimeError("Could not verify registration. Retry from your signed-in Ubuntu desktop.")
    print("Registered Interview Notes (Job Desk) and verified "+SCHEME+" → "+NAME)


if __name__=='__main__':
    os.umask(0o077)
    install()
