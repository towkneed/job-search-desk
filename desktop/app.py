"""Interview Notes • offline desktop UI for Ubuntu."""
from desk import Picker
from documents import Library, open_copy, ERRORS
from archive_docs import versions, read_entry, KINDS
from probe import Probe
import os
import queue
import subprocess
import threading
import time
import tkinter as tk
from tkinter import ttk, filedialog, messagebox
from tkinter.scrolledtext import ScrolledText
from pathlib import Path
from engine import MODEL, MODES, STORE, Session, stamp, atomic, export, sources, load_model

OFF = "Off"


class Window:
    def __init__(self, root):
        self.root = root
        root.title("Interview Notes   •   Local transcription")
        root.geometry(f"1000x{min(875,max(620,root.winfo_screenheight()-95))}")
        root.minsize(720, 625)
        root.option_add("*Font", "Sans 12")
        style = ttk.Style()
        style.theme_use("clam")
        style.configure(".", background="#f6f6fc", foreground="#24213c", font=("Sans", 12))
        style.configure("TButton", padding=(10, 6), background="white")
        style.configure("Go.TButton", background="#5b42d2", foreground="white")
        style.map("Go.TButton", background=[("disabled","#c3c0d3"),("active","#4931a9")])
        style.configure("TProgressbar", background="#139d84", troughcolor="#e6e6f0")
        f = ttk.Frame(root, padding=10)
        f.pack(expand=True, fill="both")
        for i in range(2):
            f.columnconfigure(i, weight=1, uniform="col")
        f.rowconfigure(11, weight=1)
        self.events = queue.Queue()
        self.probe = None
        self.session = self.model = self.data = None
        self.last_error = ""
        self.closing = self.preparing = False
        self.status = tk.StringVar(value="Prepare the engine before the call.")
        self.elapsed = tk.StringVar(value="00:00:00")
        self.allow = tk.BooleanVar()
        self.mode = tk.StringVar(value=next(iter(MODES)) if (MODEL/"small.en"/"model.bin").exists() else list(MODES)[1])
        self.dev = [tk.StringVar(value=OFF), tk.StringVar(value=OFF)]
        self.ids = [tk.StringVar(), tk.StringVar()]
        self.menus, self.meters, self.entries = [], [], []

        def place(widget, row, col=0, width=1):
            widget.grid(row=row, column=col, columnspan=width, sticky="ew", padx=6, pady=2)
            return widget
        place(ttk.Label(f, text="Interview Notes", font=("Sans", 23, "bold")), 0)
        place(ttk.Label(f, text="Local transcription   •   v3", anchor="e", foreground="#5140a8"), 0, 1)
        self.choice = place(ttk.Combobox(f, values=list(MODES), state="readonly", textvariable=self.mode), 1)
        self.choice.bind("<<ComboboxSelected>>", self.invalidate)
        self.prepare = place(ttk.Button(f, text="Prepare engine", command=self.warm), 1, 1)
        for i, name in enumerate(["Microphone  /  room", "Computer output  /  call"]):
            place(ttk.Label(f, text=name), 2, i)
            self.menus.append(place(ttk.Combobox(f, state="readonly", textvariable=self.dev[i]), 3, i))
            self.meters.append(place(ttk.Progressbar(f, maximum=100), 4, i))
        self.picker = Picker(f, self.ids)
        self.consent = place(ttk.Checkbutton(f, text="Everyone on this call has agreed to local transcription.", variable=self.allow), 8, 0, 2)
        bar = place(ttk.Frame(f), 9, 0, 2)
        self.reload = ttk.Button(bar, text="Refresh sources", command=self.scan)
        self.test = ttk.Button(bar, text="Check audio · 12 s", command=self.check_audio)
        self.start = ttk.Button(bar, text="Start", style="Go.TButton", command=self.begin)
        self.stop = ttk.Button(bar, text="Stop & finish", command=self.halt)
        for b in (self.reload, self.test, self.start, self.stop):
            b.pack(side="left", padx=(0,8))
        ttk.Label(bar, textvariable=self.elapsed, font=("Monospace", 16)).pack(side="right")
        place(ttk.Label(f, textvariable=self.status, wraplength=666, foreground="#4630a6"), 10, 0, 2)
        self.view = ScrolledText(f, wrap="word", font=("Sans", 14), padx=15, pady=14, height=6,
                                 relief="flat", background="white", foreground="#1f2436", state="disabled")
        self.view.grid(row=11, column=0, columnspan=2, sticky="nsew", padx=6, pady=8)
        bottom = place(ttk.Frame(f), 12, 0, 2)
        ttk.Button(bottom, text="Open local folder", command=self.folder).pack(side="left")
        self.save = ttk.Button(bottom, text="Export copy…", command=self.export_copy)
        self.save.pack(side="right")
        self.docs=place(ttk.Frame(f),13,0,2)
        self.doc_label=tk.StringVar()
        self.doc_open=ttk.Button(self.docs,text="Open résumé",command=self.open_resume)
        self.doc_open.pack(side="right")
        for k in ("letter","resume"):
            ttk.Button(self.docs,text=KINDS[k][0]+"…",command=lambda kind=k:self.documents(kind)).pack(side="left",padx=(0,5))
        ttk.Label(self.docs,textvariable=self.doc_label,foreground="#5140a8",wraplength=290).pack(side="left",padx=5)
        self.ids[0].trace_add("write",self.refresh_documents)
        self.root.bind("<FocusIn>",lambda e:self.refresh_documents() if e.widget is self.root else None)
        self.refresh_documents()
        self.scan()
        self.controls()
        root.protocol("WM_DELETE_WINDOW", self.close)
        root.after(120, self.tick)

    def linked(self,kind):
        job=self.ids[0].get().strip()
        row=next((x for x in self.picker.jobs if x["id"]==job),{})
        return job,row.get("localResume" if kind=="resume" else "localLetter","")

    def refresh_documents(self,*args):
        job,key=self.linked("resume")
        self.doc_open.configure(state="disabled")
        if not job:
            self.doc_label.set("Select a job for local files.")
            return
        try:
            if key:
                entry,_=read_entry(job,"resume",key)
                text="Linked · "+entry["name"]
                self.doc_open.configure(state="normal")
            else:
                items,_=versions(job,"resume")
                text=f"{len(items)} local résumé copies · No synced link"
        except ERRORS:
            text="Linked résumé unavailable here." if key else "Check the Job ID."
        self.doc_label.set(text[:58]+("…" if len(text)>58 else ""))

    def open_resume(self):
        job,key=self.linked("resume")
        if key:
            open_copy(self.root,job,"resume",key)

    def documents(self,kind):
        job,key=self.linked(kind)
        if not job:
            messagebox.showinfo("Local documents","Select or enter a Job ID first.")
            return
        window=tk.Toplevel(self.root)
        try:
            Library(window,job,kind,key)
        except ERRORS as exc:
            window.destroy()
            messagebox.showerror("Local documents",str(exc))

    def scan(self):
        try:
            names = sources()
            for i, menu in enumerate(self.menus):
                vals = [x for x in names if x.endswith(".monitor")==bool(i)]
                menu["values"] = [OFF]+vals
                if self.dev[i].get() not in vals:
                    self.dev[i].set(vals[0] if vals and i==0 else OFF)
            self.status.set("Check sources. Computer output includes all sounds on that device.")
        except Exception as e:
            self.status.set("No PulseAudio connection. Check the desktop session and refresh. "+str(e))

    def controls(self):
        busy = bool(self.session or self.preparing or self.probe)
        self.picker.lock(busy)
        for c in self.menus+[self.choice]:
            c.configure(state="disabled" if busy else "readonly")
        for w in self.entries+[self.consent,self.prepare,self.reload,self.test]:
            w.configure(state="disabled" if busy else "normal")
        self.start.configure(state="normal" if self.model is not None and not busy else "disabled")
        running = self.session or self.probe
        self.stop.configure(state="normal" if running and not running.stop.is_set() else "disabled")
        self.save.configure(state="normal" if not busy and self.data and self.data["text"] else "disabled")

    def invalidate(self, *_):
        self.model = None
        self.status.set("Prepare the selected engine.")
        self.controls()

    def warm(self):
        self.invalidate()
        self.preparing = True
        self.controls()
        mode = self.mode.get()
        self.status.set("Loading local model. No audio capture yet.")
        def worker():
            try:
                self.events.put(("model", load_model(mode)))
            except Exception as e:
                self.events.put(("loaderror", str(e)))
        threading.Thread(target=worker, daemon=True).start()

    def display(self, text):
        self.view.configure(state="normal")
        self.view.delete("1.0","end")
        self.view.insert("end",text)
        self.view.see("end")
        self.view.configure(state="disabled")

    def check_audio(self):
        channels = {k:v.get() for k,v in zip(("Mic","Output"),self.dev) if v.get()!=OFF}
        try:
            self.probe = Probe(self.events,channels,self.allow.get())
        except ValueError as e:
            messagebox.showinfo("Before checking",str(e))
            return
        self.controls()
        self.began=time.monotonic()
        self.status.set("Checking levels only. Speak and listen to the other device. No transcript or audio saved.")
        threading.Thread(target=self.probe.run,daemon=True).start()

    def begin(self):
        channels = {k:v.get() for k,v in zip(("Mic","Output"), self.dev) if v.get()!=OFF}
        if self.last_error and self.data and self.data["text"] and not messagebox.askokcancel(
                "New interview", "There was an error in your last session. Have you exported the text you need?"):
            return
        try:
            self.session = Session(self.events, self.model, channels, self.ids[0].get(),
                                   self.ids[1].get(), self.allow.get())
        except ValueError as e:
            messagebox.showinfo("Before starting", str(e))
            return
        self.last_error = ""
        self.data = None
        self.display("")
        self.controls()
        self.began = time.monotonic()
        self.status.set("LIVE  •  Check the green levels. Text arrives in short batches.")
        threading.Thread(target=self.session.run, daemon=True).start()

    def halt(self):
        if self.probe:
            self.probe.finish()
            self.controls()
        if self.session:
            self.session.finish()
            self.status.set("Capture stopped. Finishing buffered text…")
            self.controls()

    def tick(self):
        if self.probe:
            self.elapsed.set(stamp(max(0,12-(time.monotonic()-self.began))))
        if self.session and not self.session.stop.is_set():
            self.elapsed.set(stamp(time.monotonic()-self.began))
            if self.session.work.qsize()>3:
                self.status.set("LIVE  •  Recognition delayed. Pending chunks "+str(self.session.work.qsize()))
        while not self.events.empty():
            k,v = self.events.get_nowait()
            if k=="model":
                self.model, self.preparing = v, False
                self.status.set("Ready. Verify the sources and permission before starting.")
            if k=="loaderror":
                self.preparing = False
                self.status.set("Load failed. Try CPU mode. "+v)
            if k=="error":
                self.last_error = v
                self.status.set(v)
            if k=="level":
                self.meters[int(v[0]=="Output")]["value"] = v[1]
            if k=="text":
                self.display(v)
            if k=="checked":
                self.probe=None
                self.allow.set(False)
                self.elapsed.set("00:00:00")
                self.status.set(v)
                for meter in self.meters:
                    meter["value"]=0
                if self.closing:
                    self.root.destroy()
                    return
            if k=="done":
                self.data = v
                self.allow.set(False)
                self.status.set(self.last_error or ("Saved  •  "+self.session.path.name if v["text"] else "No speech recognized. Check sources and levels."))
                self.session = None
                for meter in self.meters:
                    meter["value"]=0
                if self.closing and not self.last_error:
                    self.root.destroy()
                    return
                self.closing = False
            if k not in ("level","text"):
                self.controls()
        self.root.after(120, self.tick)

    def folder(self):
        STORE.mkdir(mode=0o700, parents=True, exist_ok=True)
        try:
            subprocess.Popen(["xdg-open", str(STORE)])
        except OSError:
            messagebox.showinfo("Local transcripts", str(STORE))

    def export_copy(self):
        path = filedialog.asksaveasfilename(initialdir=STORE, defaultextension=".txt",
                  filetypes=[("Plain text","*.txt"),("Site JSON","*.json"),("Markdown","*.md"),("WebVTT","*.vtt")])
        if path:
            ext = Path(path).suffix.lower()
            if ext not in (".txt",".md",".json",".vtt"):
                messagebox.showerror("Export","Use .txt, .md, .json or .vtt")
                return
            try:
                atomic(path, export(self.data, ext))
                self.status.set("Exported "+Path(path).name)
            except OSError as e:
                messagebox.showerror("Export", str(e))

    def close(self):
        if self.probe:
            self.closing=True
            self.halt()
        elif self.session:
            if messagebox.askyesno("Finish interview", "Stop and finish transcribing before closing?"):
                self.closing = True
                self.halt()
        elif not self.last_error or messagebox.askyesno("Check your export", "An error occurred. Close anyway?"):
            self.root.destroy()


if __name__ == "__main__":
    os.umask(0o077)
    root = tk.Tk()
    Window(root)
    root.mainloop()
