"""Browser-mediated ID transfer via the user's default browser."""
import json
import re
import secrets
import subprocess
import time
import webbrowser
from pathlib import Path
from datetime import datetime
import tkinter as tk
from tkinter import ttk, filedialog, messagebox
from engine import ROOT, atomic

from settings import ORIGIN
BASE = ORIGIN + "/api/interview-ids"
CACHE = ROOT / "desk-ids.json"
EMPTY = "Select a job (optional)"


def downloads():
    try:
        path = Path(subprocess.check_output(["xdg-user-dir", "DOWNLOAD"], text=True, timeout=2).strip())
        if path.is_absolute() and path.is_dir():
            return path
    except (OSError, subprocess.SubprocessError):
        pass
    return Path.home() / "Downloads"


def checked(s, length=500, required=False):
    if not isinstance(s, str) or len(s)>length or (required and not s.strip()) or any(ord(c)<32 for c in s):
        raise ValueError("Invalid field in the ID list.")
    return s


def read_ids(path, expected=None):
    """Validate a bounded picker download and retain only the display fields."""
    if path.is_symlink() or not path.is_file() or path.stat().st_size > 4_000_000:
        raise ValueError("Select a small, regular Job Desk ID file.")
    d = json.loads(path.read_text(encoding="utf-8"))
    if not isinstance(d,dict) or d.get("format")!="interview-notes/ids-v1":
        raise ValueError("Choose the interview-ids file downloaded by Sync IDs.")
    nonce = checked(d.get("request"),32)
    if not re.fullmatch("[0-9a-f]{32}",nonce) or (expected and expected!=nonce):
        raise ValueError("The selected file does not match this sync.")
    stamp = checked(d.get("generated"),45,True)
    datetime.fromisoformat(stamp.replace("Z","+00:00"))
    jobs = d.get("jobs")
    if not isinstance(jobs,list) or len(jobs)>10000:
        raise ValueError("Invalid job list.")
    clean, seen = [], set()
    for j in jobs:
        if not isinstance(j,dict) or not isinstance(j.get("interviews"),list):
            raise ValueError("Invalid job.")
        row = {k:checked(j.get(k),80 if k=="id" else 500,True) for k in ("id","role","company")}
        if not re.fullmatch(r"[A-Za-z0-9_-]{1,80}", row["id"]):
            raise ValueError("Invalid job ID.")
        if row["id"] in seen:
            raise ValueError("Duplicate job ID.")
        seen.add(row["id"])
        for key in ("localResume", "localLetter"):
            value=checked(j.get(key,""),32)
            if value and not re.fullmatch("[a-f0-9]{32}",value):
                raise ValueError("Invalid version reference.")
            row[key]=value
        meetings = []
        for i in j["interviews"]:
            if not isinstance(i,dict):
                raise ValueError("Invalid interview.")
            m = {k:checked(i.get(k),80 if k=="id" else 500,k in ("id","date")) for k in ("id","date","time","label","status")}
            if m["status"] not in ("Scheduled", "Completed", "Canceled"):
                raise ValueError("Invalid interview status.")
            datetime.strptime(m["date"], "%Y-%m-%d")
            if any(x["id"]==m["id"] for x in meetings):
                raise ValueError("Duplicate interview ID.")
            meetings.append(m)
        row["interviews"] = sorted(meetings, key=lambda i:(i["date"],i["time"]), reverse=True)
        clean.append(row)
    return dict(format=d["format"], request=nonce, generated=stamp,
                jobs=sorted(clean,key=lambda x:(x["company"].casefold(),x["role"].casefold(),x["id"])))


class Picker:
    def __init__(self, frame, ids):
        self.frame, self.ids = frame, ids
        self.jobs, self.meetings = [], []
        self.menus, self.fields, self.buttons = [], [], []
        self.custom = [False,False]
        self.waiting, self.locked = None, False
        self.info = tk.StringVar(value="Sync with Job Desk or use a custom ID.")
        for index, name in enumerate(("Job ID", "Interview ID")):
            row = ttk.Frame(frame)
            row.grid(row=5,column=index,sticky="ew",padx=6,pady=2)
            ttk.Label(row,text=name).pack(side="left")
            button = ttk.Button(row,text="Custom ID",command=lambda i=index:self.toggle(i))
            button.pack(side="right")
            self.buttons.append(button)
            box = ttk.Combobox(frame,state="readonly",width=12,height=13)
            box.grid(row=6,column=index,sticky="ew",padx=6,pady=4)
            box.bind("<<ComboboxSelected>>",lambda event,i=index:self.selected(i))
            self.menus.append(box)
            self.fields.append(ttk.Entry(frame,textvariable=ids[index]))
        line = ttk.Frame(frame)
        line.grid(row=7,column=0,columnspan=2,padx=6,pady=3,sticky="ew")
        self.sync = ttk.Button(line,text="Sync IDs",command=self.pull)
        self.sync.pack(side="left")
        self.browse = ttk.Button(line,text="Open ID file…",command=self.choose)
        self.browse.pack(side="left",padx=6)
        ttk.Label(line,textvariable=self.info,wraplength=410).pack(side="left",padx=4)
        ids[0].trace_add("write",self.on_job)
        self.fill(0,[],EMPTY)
        self.on_job()
        if CACHE.exists():
            self.accept(CACHE)

    def fill(self,i,labels,hint):
        self.menus[i]["values"] = [hint]+labels
        self.menus[i].current(0)

    def selected(self,i):
        index = self.menus[i].current()-1
        values = (self.jobs,self.meetings)[i]
        self.ids[i].set(values[index]["id"] if index>=0 else "")

    def on_job(self,*_):
        job = next((j for j in self.jobs if j["id"]==self.ids[0].get().strip()),None)
        self.ids[1].set("")
        self.meetings = job["interviews"] if job else []
        labels = [" · ".join(filter(None,[m["date"],m["time"],m["label"],m["status"],m["id"]])) for m in self.meetings]
        hint = "Select interview (optional)" if labels else ("No rounds yet · use Custom ID" if job else "Choose a job first")
        self.fill(1,labels,hint)

    def toggle(self,i):
        self.custom[i] = not self.custom[i]
        if self.custom[i]:
            self.menus[i].grid_remove()
            self.fields[i].grid(row=6,column=i,sticky="ew",padx=6,pady=4)
            self.fields[i].focus_set()
            self.fields[i].selection_range(0,"end")
            self.buttons[i].configure(text="Use list")
        else:
            self.fields[i].grid_remove()
            self.menus[i].grid()
            self.buttons[i].configure(text="Custom ID")
            self.selected(i)

    def lock(self,disabled):
        self.locked=disabled
        for item in self.buttons+self.fields+[self.sync,self.browse]:
            item.configure(state="disabled" if disabled else "normal")
        for menu in self.menus:
            menu.configure(state="disabled" if disabled else "readonly")

    def accept(self,path,expected=None):
        try:
            doc=read_ids(path,expected)
            if path!=CACHE:
                atomic(CACHE,json.dumps(doc,ensure_ascii=False))
        except (ValueError,OSError,RecursionError) as e:
            self.info.set("Could not load IDs. "+str(e)[:85])
            return
        self.cancel()
        before=[x.get() for x in self.ids]
        self.jobs=doc["jobs"]
        self.fill(0,[j["company"]+" · "+j["id"]+" · "+j["role"] for j in self.jobs],EMPTY)
        for i in range(2):
            values=(self.jobs,self.meetings)[i]
            found=next((k+1 for k,x in enumerate(values) if x["id"]==before[i]),0)
            self.menus[i].current(found)
            if i==1 and self.ids[0].get()!=before[0]:
                continue
            if self.custom[i]:
                self.ids[i].set(before[i])
            else:
                self.selected(i)
        when=datetime.fromisoformat(doc["generated"].replace("Z","+00:00")).astimezone()
        self.info.set(f"{len(self.jobs)} jobs · {when:%b %d, %Y %H:%M} · cached locally")

    def choose(self):
        name=filedialog.askopenfilename(title="Open Job Desk ID list",initialdir=downloads(),
                                        filetypes=[("ID list","*.json")])
        if name:
            self.accept(Path(name))

    def cancel(self):
        self.waiting=None
        self.sync.configure(text="Sync IDs")

    def pull(self):
        if self.waiting:
            self.cancel()
            self.info.set("Stopped waiting. Existing list kept.")
            return
        key=secrets.token_hex(16)
        url=BASE+"?request="+key
        try:
            if not webbrowser.open_new_tab(url):
                raise OSError("Could not open your default browser.")
        except (OSError,webbrowser.Error) as e:
            messagebox.showerror("Sync IDs",str(e))
            return
        self.waiting=key
        self.sync.configure(text="Cancel sync")
        self.info.set("Waiting for browser download. If saved elsewhere, use Open ID file.")
        path=downloads()/("interview-ids-"+key+".json")
        end=time.monotonic()+100
        def check():
            if self.waiting!=key:
                return
            if self.locked or time.monotonic()>end:
                self.cancel()
                self.info.set("List unchanged. Sign in to Job Desk and retry, or open the ID file.")
            elif path.is_file() and not path.is_symlink() and path.stat().st_size>0:
                self.cancel()
                self.accept(path,key)
            else:
                self.frame.after(650,check)
        self.frame.after(700,check)
