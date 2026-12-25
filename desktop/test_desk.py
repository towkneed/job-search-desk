import json
import os
import queue
import tempfile
import unittest
from pathlib import Path
from unittest.mock import patch, MagicMock
from desk import read_ids, Picker
from probe import Probe, describe, readers


class Slot:
    def __init__(self,text=""):
        self.text=text
        self.callback=None

    def get(self):
        return self.text

    def set(self,text):
        self.text=text
        if self.callback:
            self.callback()

    def trace_add(self,mode,callback):
        self.callback=callback


class Menu(MagicMock):
    idx=0

    def current(self,n=None):
        if n is not None:
            self.idx=n
        return self.idx


class DeskTests(unittest.TestCase):
    def setUp(self):
        tmp=tempfile.TemporaryDirectory()
        self.addCleanup(tmp.cleanup)
        self.file=Path(tmp.name)/"ids.json"
        self.job={"company":"A","id":"A1","role":"Developer","interviews":[
            {"id":"r1","label":"Call","date":"2027-01-03","time":"","status":"Scheduled","transcript":"omit"}]}
        self.doc={"format":"interview-notes/ids-v1","request":"a"*32,"generated":"2026-12-24T19:02:03Z",
                  "jobs":[self.job,dict(self.job,id="B2",company="B",interviews=[])]}
        self.file.write_text(json.dumps(self.doc))

    def test_sync(self):
        data=read_ids(self.file,"a"*32)
        self.assertEqual(data["jobs"][0]["interviews"][0]["id"],"r1")
        self.assertNotIn("transcript",str(data))
        with self.assertRaises(ValueError):
            read_ids(self.file,"b"*32)

    def test_picker(self):
        ids=[Slot(),Slot()]
        with patch("desk.CACHE",self.file.with_name("cache.json")), \
             patch("desk.ttk"),patch("desk.tk.StringVar",return_value=Slot()) as sv, \
             patch("desk.ttk.Combobox",side_effect=[Menu(),Menu()]):
            p=Picker(MagicMock(),ids)
            p.accept(self.file)
            p.menus[0].current(1)
            p.selected(0)
            p.menus[1].current(1)
            p.selected(1)
            self.assertEqual([x.get() for x in ids],["A1","r1"])
            p.accept(self.file)
            self.assertEqual([x.get() for x in ids],["A1","r1"])
            p.menus[0].current(2)
            p.selected(0)
            self.assertEqual([x.get() for x in ids],["B2",""])
            self.assertFalse(p.meetings)
            p.toggle(1)
            ids[1].set("local")
            self.assertEqual(ids[1].get(),"local")
            p.toggle(1)
            self.assertEqual(ids[1].get(),"")
            p.toggle(0)
            ids[0].set("my-job")
            self.assertEqual(ids[0].get(),"my-job")
            p.toggle(0)
            self.assertEqual(ids[0].get(),"B2")

    def test_duplicate(self):
        self.doc["jobs"].append(self.job)
        self.file.write_text(json.dumps(self.doc))
        with self.assertRaises(ValueError):
            read_ids(self.file)

    def test_wrong_file(self):
        self.file.write_text('{"text":"not an ID list"}')
        with self.assertRaises(ValueError):
            read_ids(self.file)

    def test_source_usage(self):
        with patch("probe.subprocess.check_output",side_effect=[
            "4\tusb\tpulse\n5\tsink.monitor\tpulse\n","1\t4\t20\n2\t4\t30\n3\t5\t21\n"]):
            self.assertEqual(readers("usb"),2)

    def test_levels(self):
        self.assertIn("multiple streams",describe("Mic",[8000,1500,False],True))
        self.assertIn("quiet",describe("Output",[8000,40,False],False))
        self.assertIn("disconnected",describe("Mic",[8000,400,True],True))
        self.assertIn("no audio",describe("Mic",[0,0,False],False))

    def test_no_check_without_consent(self):
        with self.assertRaises(ValueError):
            Probe(queue.Queue(),{"Mic":"usb"},False)

    def test_probe(self):
        streams=[]
        for _ in range(2):
            r,w=os.pipe()
            self.addCleanup(os.close,w)
            os.write(w,bytes(3600))
            p=MagicMock()
            p.stdout=os.fdopen(r,"rb")
            streams.append(p)
        events=queue.Queue()
        with patch("probe.subprocess.Popen",side_effect=streams):
            Probe(events,{"Mic":"usb","Output":"sink.monitor"},True,.05).run()
        result=list(events.queue)
        self.assertEqual({x[0] for x in result},{"level","checked"})
        self.assertEqual(result[-1][1].count("open but quiet"),2)
        self.assertTrue(all(p.stdout.closed for p in streams))


class InputValidationTests(unittest.TestCase):
    def test_desktop_origin(self):
        from settings import origin, DEFAULT
        self.assertEqual(origin(DEFAULT), DEFAULT)
        self.assertEqual(origin("https://demo.example/"), "https://demo.example")
        for invalid in ("http://demo.example", "https://user@demo.example",
                        "https://demo.example/sub", "https://demo.example:88888",
                        "file:///tmp/x", "https://.example", "https://bad..example"):
            with self.subTest(invalid=invalid), self.assertRaises(ValueError):
                origin(invalid)
