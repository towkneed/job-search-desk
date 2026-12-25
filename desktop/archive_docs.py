"""Job-bound, append-only snapshots. No network or browser code."""
import hashlib
import json
import os
import re
import secrets
import stat
import tempfile
import zipfile
from datetime import datetime
from pathlib import Path

from settings import ORIGIN, ROOT as BASE
KINDS = {"resume": ("Résumé", "resumes"), "letter": ("Cover letter", "cover-letters")}
LIMIT = 25 * 1024 * 1024
JOB = r"[A-Za-z0-9_-]{1,80}"
KEY = r"[a-f0-9]{32}"
PREFIX = "jobdesk-notes://documents/"
RELAY = ORIGIN + "/#link="


def request(url):
    """Parse a desktop action without accepting file paths or commands."""
    # No alternate origins, percent escapes, query strings, paths or commands.
    match = re.fullmatch(PREFIX + f"({JOB})/(resume|letter)/(choose|history|open)/({KEY}|-)", url)
    if not match or (match[3] in ("open","choose") and match[4] == "-"):
        raise ValueError("Invalid Interview Notes link.")
    return match.groups()


def code(job, kind, key):
    request(f"{PREFIX}{job}/{kind}/open/{key}")
    return f"IN3:{job}:{kind}:{key}"


def folder(job, kind, create=False):
    if not re.fullmatch(JOB, job) or kind not in KINDS:
        raise ValueError("Choose a valid Job Desk ID first.")
    path = BASE
    for part in ("", KINDS[kind][1], job):
        path = path/part
        if path.is_symlink():
            raise ValueError("A local archive directory is a symbolic link.")
        if create:
            path.mkdir(mode=0o700, parents=True, exist_ok=True)
            if path.stat().st_uid != os.getuid():
                raise ValueError("Archive folder is not yours.")
            path.chmod(0o700)
    return path


def read_plain(path, limit):
    if not stat.S_ISREG(path.lstat().st_mode):
        raise ValueError("Use a regular file, not a shortcut.")
    fd = os.open(path, os.O_RDONLY | os.O_NOFOLLOW | os.O_NONBLOCK)
    with os.fdopen(fd, "rb") as f:
        info = os.fstat(fd)
        if not stat.S_ISREG(info.st_mode) or not 0 < info.st_size <= limit:
            raise ValueError("Choose a nonempty file up to 25 MB.")
        data = f.read(limit+1)
        if len(data)!=info.st_size or os.fstat(fd).st_mtime_ns != info.st_mtime_ns:
            raise ValueError("File changed during copying. Please try again.")
        return data


def filename(name):
    if (not isinstance(name,str) or Path(name).name!=name or name.startswith(".")
            or not name.isprintable() or "\\" in name or Path(name).suffix.lower() not in (".docx",".pdf")):
        raise ValueError("Use a PDF or DOCX with a simple filename.")
    return name


def snapshot(job, kind, source):
    """Create a new immutable-by-convention version and return its metadata."""
    from io import BytesIO
    source = Path(source)
    name = filename(source.name)
    data = read_plain(source, LIMIT)
    if source.suffix.lower()==".pdf":
        if not data.startswith(b"%PDF-"):
            raise ValueError("This file has no PDF header.")
    else:
        try:
            with zipfile.ZipFile(BytesIO(data)) as z:
                entries = set(z.namelist())
                if not {"word/document.xml","[Content_Types].xml"} <= entries or any(
                        x.lower().endswith("vbaproject.bin") for x in entries):
                    raise ValueError("Choose a standard, macro-free DOCX.")
        except zipfile.BadZipFile as exc:
            raise ValueError("Invalid or encrypted DOCX.") from exc
    key=secrets.token_hex(16)
    entry=dict(job=job,kind=kind,key=key,name=name,saved=datetime.now().astimezone().isoformat(timespec="seconds"),
               sha256=hashlib.sha256(data).hexdigest(),size=len(data))
    parent=folder(job,kind,True)
    with tempfile.TemporaryDirectory(dir=parent) as tmp:
        version=Path(tmp)/"copy"
        version.mkdir(mode=0o700)
        for leaf, payload in [(name,data),("version.json",json.dumps(entry).encode())]:
            with (version/leaf).open("xb") as out:
                out.write(payload)
                out.flush()
                os.fsync(out.fileno())
                os.fchmod(out.fileno(),0o400)
        version.rename(parent/key)
    (parent/key).chmod(0o500)
    return entry


def read_entry(job,kind,key,verify=False):
    """Read a version and optionally verify the bytes before opening."""
    code(job,kind,key)
    directory=folder(job,kind)/key
    if directory.is_symlink():
        raise ValueError("Invalid local copy directory.")
    entry=json.loads(read_plain(directory/"version.json",8192))
    if not isinstance(entry,dict) or (entry.get("job"),entry.get("kind"),entry.get("key"))!=(job,kind,key):
        raise ValueError("Wrong version for this job.")
    path=directory/filename(entry.get("name"))
    datetime.fromisoformat(entry.get("saved",""))
    if verify and hashlib.sha256(read_plain(path,LIMIT)).hexdigest()!=entry.get("sha256"):
        raise ValueError("The archived file has changed. Restore the original copy from backup.")
    return entry,path


def versions(job,kind):
    parent=folder(job,kind)
    items=[]
    damaged=0
    if parent.exists():
        for d in parent.iterdir():
            if re.fullmatch(KEY,d.name):
                try:
                    items.append(read_entry(job,kind,d.name)[0])
                except (ValueError,OSError,TypeError,RecursionError):
                    damaged+=1
    return sorted(items,key=lambda e:datetime.fromisoformat(e["saved"]).timestamp(),reverse=True),damaged
