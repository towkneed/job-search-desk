import io
import json
import queue
import tempfile
import unittest
from pathlib import Path
from types import SimpleNamespace
from unittest.mock import patch
from engine import Session, RATE, render, export, stamp, atomic, sources, recognize


class FakeModel:
    def transcribe(self, samples, **options):
        return [SimpleNamespace(start=0., end=len(samples)/RATE, text=" Test entry ")], None


class Pipe:
    def __init__(self, block):
        self.stdout = io.BytesIO(block)
    def poll(self):
        return 0
    def wait(self, timeout=None):
        return 0


class Tests(unittest.TestCase):
    def setUp(self):
        self.temp = tempfile.TemporaryDirectory()
        self.addCleanup(self.temp.cleanup)
        self.root = Path(self.temp.name)
        self.events = queue.Queue()
        self.s = Session(self.events, FakeModel(), {"Mic":"a","Output":"b"}, "DEMO-003", "test", True, self.root)
        self.block = b'\x00\x04'*RATE

    def test_consent(self):
        for args in [({}, True), ({"Mic":"a"}, False), ({"Mic":"a", "Output":"a"}, True)]:
            with self.assertRaises(ValueError):
                Session(self.events, None, args[0], "", "", args[1])

    def test_two_channels(self):
        self.s.process((self.block, 4, "Output"))
        self.s.process((self.block, 0, "Mic"))
        result = json.loads(self.s.path.read_text())
        self.assertEqual(result["job_id"], "DEMO-003")
        self.assertEqual(result["interview_id"], "test")
        self.assertEqual(result["text"], "[00:00:00] Mic: Test entry\n[00:00:04] Output: Test entry")
        self.assertEqual(self.s.path.stat().st_mode & 0o777, 0o600)
        self.assertEqual(list(self.root.iterdir()), [self.s.path])
        self.assertIn("00:00:04.000 --> 00:00:05.000", export(result, ".vtt"))
        self.assertIn("DEMO-003", export(result, ".md"))
        self.assertIn("Output", export(result, ".txt"))

    def test_final_partial_chunk(self):
        self.s.t0 = 0
        self.s.stop.set()
        self.s.read(Pipe(self.block*15), "Mic")
        self.assertEqual(len(self.s.work.get_nowait()[0]), 14*RATE*2)
        self.assertEqual(len(self.s.work.get_nowait()[0]), RATE*2)
        self.assertTrue(self.s.work.empty())

    def test_capture_failure(self):
        with patch("engine.subprocess.Popen", side_effect=OSError("device unavailable")):
            self.s.run()
        self.assertEqual(self.events.get_nowait()[0], "error")
        self.assertEqual(self.events.get_nowait()[0], "done")
        self.assertFalse(self.s.path.exists())

    def test_empty(self):
        self.assertEqual(stamp(3661.1,True),"01:01:01.100")
        self.s.process((bytes(2*RATE), 0, "Mic"))
        self.assertFalse(self.s.path.exists())

    def test_devices(self):
        with patch("engine.subprocess.check_output", return_value="0\tusb\tpulse\n1\tsink.monitor\tpulse\n"):
            self.assertEqual(sources(), ["usb", "sink.monitor"])

    def test_export_failure(self):
        with patch("engine.os.replace", side_effect=OSError("full")):
            self.s.process((self.block, 0, "Mic"))
        self.assertEqual(list(self.root.iterdir()), [])
        self.assertIn("Test entry", self.s.data["text"])
        self.assertEqual(self.events.get_nowait()[0], "text")
        self.assertIn("Autosave failed", self.events.get_nowait()[1])


if __name__ == "__main__":
    unittest.main()
