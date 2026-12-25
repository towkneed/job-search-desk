import json
import tempfile
import unittest
import zipfile
from pathlib import Path
from unittest.mock import patch,MagicMock
import archive_docs as a
import documents
from desk import read_ids


class TestDocuments(unittest.TestCase):
    def setUp(self):
        tmp=tempfile.TemporaryDirectory()
        self.addCleanup(tmp.cleanup)
        self.root=Path(tmp.name)
        self.src=self.root/"A résumé 1.pdf"
        self.src.write_bytes(b"%PDF-1.7\nA")
        self.job="DEMO-001"
        self.kind="resume"
        self.nonce="b"*32
        mock=patch.object(a,"BASE",self.root/"archive")
        mock.start()
        self.addCleanup(mock.stop)

    def tearDown(self):
        for path in self.root.rglob("*"):
            if path.is_dir() and not path.is_symlink():
                path.chmod(0o700)

    def add(self):
        return a.snapshot(self.job,self.kind,self.src)["key"]

    def test_immutable(self):
        first=self.add()
        self.src.write_bytes(b"%PDF-1.7\nB")
        second=self.add()
        self.assertNotEqual(first,second)
        self.src.unlink()
        _,path=a.read_entry(self.job,self.kind,first,True)
        self.assertEqual(path.read_bytes(),b"%PDF-1.7\nA")
        self.assertEqual(path.stat().st_mode & 0o777,0o400)
        self.assertEqual(path.parent.stat().st_mode & 0o777,0o500)
        self.assertEqual(len(a.versions(self.job,self.kind)[0]),2)
        self.assertEqual(a.versions(self.job,"letter"),([],0))
        with self.assertRaises(OSError):
            a.read_entry("DEMO-OTHER","resume",first,True)
        with self.assertRaises(OSError):
            a.read_entry(self.job,"letter",first,True)

    def test_docx(self):
        self.kind="letter"
        self.src=self.root/"letter.docx"
        with zipfile.ZipFile(self.src,"w") as z:
            for name in ["word/document.xml","[Content_Types].xml"]:
                z.writestr(name,"<xml/>")
        _,p=a.read_entry(self.job,self.kind,self.add(),True)
        self.assertEqual(p.read_bytes(),self.src.read_bytes())

    def test_changed_and_missing(self):
        key=self.add()
        _,p=a.read_entry(self.job,self.kind,key)
        p.chmod(0o600)
        p.write_bytes(b"%PDF-FAKE")
        with self.assertRaises(ValueError):
            a.read_entry(self.job,self.kind,key,True)
        with patch("documents.messagebox.showerror") as error,patch("documents.subprocess.Popen") as viewer:
            documents.open_copy(None,self.job,self.kind,key)
            viewer.assert_not_called()
            error.assert_called_once()
        p.parent.chmod(0o700)
        p.unlink()
        with self.assertRaises(OSError):
            a.read_entry(self.job,self.kind,key,True)

    def test_request(self):
        base=a.PREFIX+self.job+"/resume/"
        self.assertEqual(a.request(base+"choose/"+self.nonce),(self.job,self.kind,"choose",self.nonce))
        self.assertEqual(a.request(base+"history/-")[2],"history")
        for bad in ["open/-","choose/-","choose/"+self.nonce+"?url=bad","open/../../foo","open/%2Fetc","choose/"+self.nonce+"\n","open/"+self.nonce+";who","other/"+self.nonce]:
            with self.assertRaises(ValueError):
                a.request(base+bad)
        for id_ in ["", "..", "a/b", "a"*81, "a b"]:
            with self.assertRaises(ValueError):
                a.folder(id_,self.kind)

    def test_only_supported_files(self):
        for suffix in (".docx",".pdf",".sh",".desktop"):
            file=self.root/("invalid"+suffix)
            file.write_bytes(b"random")
            with self.assertRaises(ValueError):
                a.snapshot(self.job,self.kind,file)
        symlink=self.root/"link.pdf"
        symlink.symlink_to(self.src)
        with self.assertRaises(ValueError):
            a.snapshot(self.job,self.kind,symlink)
        with patch.object(a,"LIMIT",4), self.assertRaises(ValueError):
            self.add()

    def test_job_sync(self):
        ticket=self.add()
        temp=self.root/"sync.json"
        j=dict(id=self.job,company="Test",role="Test",interviews=[],localResume=ticket,localLetter="",resume="secret")
        data=dict(format="interview-notes/ids-v1",request=self.nonce,generated="2026-12-24T21:00:00Z",jobs=[j])
        temp.write_text(json.dumps(data))
        result=read_ids(temp)
        self.assertEqual(result["jobs"][0]["localResume"],ticket)
        self.assertNotIn("secret",str(result))
        j["localResume"]="../a"
        temp.write_text(json.dumps(data))
        with self.assertRaises(ValueError):
            read_ids(temp)

    def test_chooser_and_return(self):
        ui=documents.Library.__new__(documents.Library)
        ui.job,ui.kind,ui.nonce=self.job,self.kind,self.nonce
        ui.w,ui.info,ui.refresh=MagicMock(),MagicMock(),MagicMock()
        with patch('documents.filedialog.askopenfilename',return_value=''):
            self.assertFalse(ui.choose())
            ui.refresh.assert_not_called()
        with patch('documents.filedialog.askopenfilename',return_value=str(self.src)):
            self.assertTrue(ui.choose())
        key=ui.refresh.call_args.args[0]
        ui.selected=lambda:key
        with patch("documents.webbrowser.open_new_tab",return_value=True) as opener:
            ui.link()
            url=opener.call_args.args[0]
            self.assertEqual(url,a.RELAY+"IN3:DEMO-001:resume:"+key+":"+self.nonce)
            self.assertNotIn(self.src.name,url)
        ui.copy()
        ui.w.clipboard_append.assert_called_once_with("IN3:DEMO-001:resume:"+key)

    def test_confirm_open(self):
        key=self.add()
        with patch("documents.messagebox.askokcancel",side_effect=[False,True]),patch("documents.subprocess.Popen") as viewer:
            documents.open_copy(None,self.job,self.kind,key)
            viewer.assert_not_called()
            documents.open_copy(None,self.job,self.kind,key)
            viewer.assert_called_once_with(["xdg-open",str(a.read_entry(self.job,self.kind,key)[1])])

if __name__=="__main__":
    unittest.main()
