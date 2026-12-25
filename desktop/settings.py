"""Shared configuration for both entry points, including the desktop URL handler."""
from pathlib import Path
import re
from urllib.parse import urlsplit

ROOT = Path.home()/".local/share/job-search-desk/interview-notes"
CONFIG = Path.home()/".config/job-search-desk/origin"
DEFAULT = "http://127.0.0.1:4317"

def origin(value: str) -> str:
    """Allow one loopback server or a bare HTTPS origin chosen by the owner."""
    value=value.strip().removesuffix("/")
    if value==DEFAULT:
        return value
    url=urlsplit(value)
    if (not re.fullmatch(r"https://[a-zA-Z0-9.-]+(?::[0-9]{1,5})?",value)
            or not url.hostname or len(url.hostname) > 253
            or any(not re.fullmatch(r"[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?", part)
                   for part in url.hostname.split("."))
            or (not url.port and ":" in url.netloc)):
        raise ValueError("Use the default loopback URL or your private HTTPS origin without a path.")
    return value

ORIGIN=origin(CONFIG.read_text().strip() if CONFIG.is_file() else DEFAULT)
