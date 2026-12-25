"""Local interview capture. No input audio file, network client, or playback."""
import json
import os
import queue
import subprocess
import tempfile
import threading
import time
from datetime import datetime
from pathlib import Path
import numpy as np

RATE = 16000
from settings import ROOT
STORE = ROOT / "transcripts"
MODEL = ROOT / "models"
MODES = {"NVIDIA GPU · small.en": ("small.en", "cuda", "float16"),
         "CPU · tiny.en": ("tiny.en", "cpu", "int8")}


def stamp(sec, ms=False):
    val = max(0, round(sec * 1000))
    h, rem = divmod(val, 3600000)
    m, rem = divmod(rem, 60000)
    s, part = divmod(rem, 1000)
    return f"{h:02}:{m:02}:{s:02}" + (f".{part:03}" if ms else "")


def render(lines):
    return "\n".join(f"[{stamp(x['start'])}] {x['speaker']}: {x['text']}" for x in lines)


def export(data, ext):
    if ext == ".json":
        return json.dumps(data, ensure_ascii=False, indent=2)
    if ext == ".vtt":
        return "WEBVTT\n\n" + "\n\n".join(
            stamp(s["start"], True) + " --> " + stamp(s["end"], True) + "\n" +
            s["speaker"] + ": " + s["text"].replace("-->", "→").replace("<", "&lt;")
            for s in data["segments"]) + "\n"
    if ext == ".md":
        return "# Interview notes\n\n" + data["started"] + " · " + data["job_id"] + "\n\n" + data["text"].replace("\n", "\n\n") + "\n"
    return data["text"] + "\n"


def atomic(path, text):
    """Replace a text file only after the new copy has been written."""
    path = Path(path)
    path.parent.mkdir(mode=0o700, parents=True, exist_ok=True)
    fd, tmp = tempfile.mkstemp(dir=path.parent, prefix=".notes-")
    try:
        with os.fdopen(fd, "w", encoding="utf8") as f:
            f.write(text)
            f.flush()
            os.fsync(f.fileno())
        os.replace(tmp, path)
    finally:
        Path(tmp).unlink(missing_ok=True)


def sources():
    raw = subprocess.check_output(["pactl", "list", "short", "sources"], text=True, timeout=4)
    return [line.split("\t")[1] for line in raw.splitlines() if "\t" in line]


def load_model(mode):
    from faster_whisper import WhisperModel
    name, device, precision = MODES[mode]
    path = MODEL / name
    if not (path / "model.bin").is_file():
        raise RuntimeError(f"Run setup.sh to download {name}, or select another installed engine.")
    return WhisperModel(str(path), device=device, compute_type=precision, local_files_only=True,
                        cpu_threads=min(os.cpu_count() or 4, 8))


def recognize(model, pcm, offset, speaker):
    samples = np.frombuffer(pcm, dtype="<i2").astype(np.float32) / 32768
    if not len(samples) or np.max(np.abs(samples)) < 0.001:
        return []
    pieces, _ = model.transcribe(samples, language="en", beam_size=3, vad_filter=True,
                                 vad_parameters={"min_silence_duration_ms": 480},
                                 condition_on_previous_text=False)
    return [dict(start=round(offset + s.start, 3), end=round(offset + max(s.start + .05, s.end), 3),
                 speaker=speaker, text=" ".join(s.text.split())) for s in pieces if s.text.strip()]


class Session:
    def __init__(self, events, model, channels, job, meeting, consent, save_dir=STORE):
        if not consent:
            raise ValueError("Confirm permission before capture.")
        if not channels or len(set(channels.values())) != len(channels):
            raise ValueError("Select distinct sources for each channel.")
        self.events, self.model, self.channels = events, model, channels
        self.stop = threading.Event()
        self.work = queue.Queue(maxsize=24)
        self.path = Path(save_dir) / datetime.now().strftime("notes-%Y%m%d-%H%M%S-%f.json")
        self.data = dict(version=1, started=datetime.now().astimezone().isoformat(),
                         job_id=job.strip(), interview_id=meeting.strip(), segments=[], text="")
        self.proc = []
        self.warned = False

    def finish(self):
        self.stop.set()
        for p in list(self.proc):
            if p.poll() is None:
                try:
                    p.terminate()
                except ProcessLookupError:
                    pass

    def fail(self, msg):
        self.events.put(("error", msg))
        self.finish()

    def read(self, p, label):
        # 100 ms blocks. Prefer a pause after 6 s, force a cut at 14 s.
        buf = bytearray()
        pos = quiet = 0
        origin = time.monotonic() - self.t0

        def submit():
            nonlocal pos, quiet
            if len(buf) >= 2:
                try:
                    self.work.put_nowait((bytes(buf[:len(buf)//2*2]), origin+pos/(2*RATE), label))
                except queue.Full:
                    self.fail("Recognition fell behind. Capture stopped. Check the end of the transcript.")
                pos += len(buf)
                buf.clear()
                quiet = 0
        try:
            while True:
                block = p.stdout.read(RATE//5)
                if not block:
                    if not self.stop.is_set():
                        self.fail(label + " disconnected. Check the selected PulseAudio source.")
                    break
                buf.extend(block)
                level = np.max(np.abs(np.frombuffer(block[:len(block)//2*2], "<i2").astype(np.int32)), initial=0)
                self.events.put(("level", (label, min(100, int(level*100/12000)))))
                quiet = quiet+1 if level < 300 else 0
                if (len(buf) >= RATE*12 and quiet >= 4) or len(buf) >= RATE*28:
                    submit()
        except Exception as e:
            self.fail(str(e))
        finally:
            submit()
            p.stdout.close()

    def process(self, block):
        added = recognize(self.model, *block)
        if not added:
            return
        self.data["segments"].extend(added)
        self.data["segments"].sort(key=lambda x:x["start"])
        self.data["text"] = render(self.data["segments"])
        self.events.put(("text", self.data["text"]))
        try:
            atomic(self.path, export(self.data, ".json"))
        except OSError as e:
            if not self.warned:
                self.events.put(("error", f"Autosave failed. Export manually after Stop. {e}"))
                self.warned = True

    def run(self):
        readers = []
        self.t0 = time.monotonic()
        try:
            for label, source in self.channels.items():
                if self.stop.is_set():
                    break
                p = subprocess.Popen(["parec", "--raw", "--format=s16le", "--rate=16000",
                                      "--channels=1", "--latency-msec=100", "--device="+source],
                                     stdout=subprocess.PIPE, stderr=subprocess.DEVNULL)
                self.proc.append(p)
                if self.stop.is_set():
                    self.finish()
                    break
                t = threading.Thread(target=self.read, args=(p,label), daemon=True)
                readers.append(t)
                t.start()
            while any(t.is_alive() for t in readers) or not self.work.empty():
                try:
                    block = self.work.get(timeout=.15)
                except queue.Empty:
                    continue
                self.process(block)
                del block
        except Exception as e:
            self.fail("Capture stopped. " + str(e))
        finally:
            self.finish()
            for p in self.proc:
                try:
                    p.wait(timeout=2)
                except subprocess.TimeoutExpired:
                    p.kill()
                    p.wait()
            for t in readers:
                t.join()
            while not self.work.empty():
                self.work.get_nowait()
            self.events.put(("done", self.data))
