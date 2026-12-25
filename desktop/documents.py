"""Local document chooser and history. Never accept a path from a web page."""
import os
import subprocess
import sys
import tkinter as tk
import webbrowser
from tkinter import filedialog, messagebox, ttk
from archive_docs import KINDS, RELAY, code, request, snapshot, versions, read_entry, folder

ERRORS = (ValueError,TypeError,OSError,RecursionError,subprocess.SubprocessError)


def open_copy(parent,job,kind,key):
    try:
        e,path=read_entry(job,kind,key,True)
        if messagebox.askokcancel("Open verified local copy",f"{job}  ·  {KINDS[kind][0]}\n{e['name']}\nSaved {e['saved'][:16].replace('T',' ')}  ·  {key[:8]}\n\nOpen with your desktop viewer?",parent=parent):
            subprocess.Popen(["xdg-open",str(path)])
    except ERRORS as exc:
        messagebox.showerror("Local copy unavailable","Check this computer or restore the version from backup.\n"+str(exc),parent=parent)


class Library:
    def __init__(self,w,job,kind,key="",nonce=""):
        self.w,self.job,self.kind,self.key,self.nonce=w,job,kind,key,nonce
        title=KINDS[kind][0]
        w.title(f"Interview Notes  ·  {job}  ·  {title}")
        w.geometry("780x445")
        w.minsize(605,370)
        f=ttk.Frame(w,padding=18)
        f.pack(fill="both",expand=True)
        ttk.Label(f,text=f"{title}   /   {job}",font=("Sans",17,"bold")).pack(anchor="w")
        ttk.Label(f,text="Select a saved version or add a new read-only copy. Originals stay where they are.",wraplength=555).pack(anchor="w",pady=(5,12))
        row=ttk.Frame(f)
        row.pack(fill="both",expand=True)
        self.view=ttk.Treeview(row,columns=("date","name","ref"),show="headings",selectmode="browse",height=6)
        for col,title,width,stretch in [("date","Saved locally",160,False),("name","Filename",290,True),("ref","Version",105,False)]:
            self.view.heading(col,text=title,anchor="w")
            self.view.column(col,width=width,stretch=stretch)
        bar=ttk.Scrollbar(row,command=self.view.yview)
        bar.pack(side="right",fill="y")
        self.view.configure(yscrollcommand=bar.set)
        self.view.pack(fill="both",expand=True)
        self.view.bind("<Double-1>",lambda e:self.open())
        self.info=tk.StringVar()
        ttk.Label(f,textvariable=self.info,wraplength=545,foreground="#4c3894").pack(anchor="w",pady=8)
        actions=ttk.Frame(f)
        actions.pack(fill="x")
        for text,fn in [("Choose file…",self.choose),("Open",self.open),("Copy link code",self.copy)]:
            ttk.Button(actions,text=text,command=fn).pack(side="left",padx=(0,5))
        if self.nonce:
            ttk.Button(actions,text="Link to Job Desk",command=self.link,style="Go.TButton").pack(side="right")
        self.refresh(key)

    def refresh(self,select):
        self.view.delete(*self.view.get_children())
        items,bad=versions(self.job,self.kind)
        for e in items:
            k=e["key"]
            self.view.insert("","end",iid=k,values=(e["saved"][:16].replace("T"," "),e["name"],k[:8]+("  ✓" if k==self.key else "")))
        if select and self.view.exists(select):
            self.view.selection_set(select)
            self.view.see(select)
        elif items and not select:
            self.view.selection_set(items[0]["key"])
        hint="No local copies yet." if not items else "Double-click to open. A check marks the linked copy."
        if select and not self.view.exists(select):
            hint="The requested version is missing on this PC. No substitute was selected."
        if bad:
            hint+=f"  {bad} unreadable entries."
        self.info.set(hint)

    def choose(self):
        try:
            root=folder(self.job,self.kind,True).parent
            path=filedialog.askopenfilename(parent=self.w,title=f"{self.job} • Choose {KINDS[self.kind][0].lower()}",initialdir=root,
                                          filetypes=[("PDF or Word","*.pdf *.docx *.PDF *.DOCX")])
            if not path:
                return False
            e=snapshot(self.job,self.kind,path)
            self.refresh(e["key"])
            self.info.set("Saved on this PC. "+("Select Link to Job Desk to return the version ID." if self.nonce else "Use Copy link code to attach this version in Job Desk."))
            return True
        except ERRORS as exc:
            messagebox.showerror("Could not add copy",str(exc),parent=self.w)
            return False

    def selected(self):
        sel=self.view.selection()
        if not sel:
            self.info.set("Choose a version first.")
            return
        return sel[0]

    def open(self):
        key=self.selected()
        if key:
            open_copy(self.w,self.job,self.kind,key)

    def ticket(self):
        key=self.selected()
        if key:
            try:
                read_entry(self.job,self.kind,key,True)
                return code(self.job,self.kind,key)
            except ERRORS as exc:
                messagebox.showerror("Cannot link version",str(exc),parent=self.w)

    def copy(self):
        ticket=self.ticket()
        if ticket:
            self.w.clipboard_clear()
            self.w.clipboard_append(ticket)
            self.info.set("Copied the link code. Keep this window open until you paste it in Contacts & files.")

    def link(self):
        ticket=self.ticket()
        if not ticket:
            return
        try:
            if webbrowser.open_new_tab(RELAY+ticket+":"+self.nonce):
                self.info.set("Look for the saved version in Job Desk. Select Save link if prompted. For recovery use Copy link code.")
                return
        except (OSError,webbrowser.Error):
            pass
        self.info.set("Use Copy link code and paste it in Job Desk under Contacts & files.")


def run(url):
    job,kind,action,key=request(url)
    os.umask(0o077)
    root=tk.Tk()
    root.withdraw()
    style=ttk.Style()
    style.theme_use("clam")
    style.configure(".",font=("Sans",11),background="#f6f6fc",foreground="#24213c")
    style.configure("Treeview",rowheight=28,background="white",fieldbackground="white")
    style.configure("TButton",padding=(9,8),background="white")
    style.configure("Go.TButton",background="#5b42d2",foreground="white")
    style.map("Go.TButton",background=[("active","#4931a9")])
    if action=="open":
        open_copy(root,job,kind,key)
        root.destroy()
        return
    root.deiconify()
    window=Library(root,job,kind,key if action=="history" and key!="-" else "",key if action=="choose" else "")
    if action=="choose":
        root.after(180,window.choose)
    root.mainloop()


if __name__=="__main__":
    if len(sys.argv)!=2:
        sys.exit(2)
    try:
        run(sys.argv[1])
    except ERRORS as exc:
        sys.exit(str(exc))
