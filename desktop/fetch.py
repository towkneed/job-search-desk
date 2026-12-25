"""Run only during setup to obtain local model weights."""
import sys
from huggingface_hub import snapshot_download
from engine import MODEL

name = sys.argv[1]
if name not in ("tiny.en", "small.en"):
    raise SystemExit("Unknown model")
print("Downloading English model", name)
snapshot_download("Systran/faster-whisper-" + name, local_dir=str(MODEL/name),
                  allow_patterns=["config.json", "tokenizer.json", "model.bin", "vocabulary.*", "preprocessor_config.json"])
for filename in ("model.bin", "tokenizer.json", "config.json"):
    if not (MODEL/name/filename).exists():
        raise SystemExit("Download incomplete. Retry setup.")
