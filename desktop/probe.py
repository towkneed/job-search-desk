"""Short, level-only checks using the same Pulse server as Interview Notes."""
import os
import selectors
import subprocess
import threading
import time
import numpy as np


def readers(device):
    def table(name):
        rows=subprocess.check_output(["pactl","list","short",name],text=True,timeout=1)
        return [x.split("\t") for x in rows.splitlines() if "\t" in x]
    try:
        index = next(i for i, name, *_ in table("sources") if name==device)
        return sum(src==index for _,src,*_ in table("source-outputs"))
    except (StopIteration,subprocess.SubprocessError,OSError):
        return None


def describe(label,stats,shared):
    count, peak, failed = stats
    if failed:
        return label+" disconnected or unavailable"
    if count<3200:
        return label+" gave no audio data"
    result=label+(" signal detected" if peak>=300 else " open but quiet")
    if label=="Mic" and shared is not None:
        result+=" · "+("multiple streams on mic" if shared else "sharing unconfirmed")
    return result


class Probe:
    def __init__(self,events,channels,consent,duration=12):
        if not consent:
            raise ValueError("Confirm permission before the level check.")
        if not channels:
            raise ValueError("Select a microphone or a computer output.")
        self.events,self.channels,self.duration=events,channels,duration
        self.stop=threading.Event()

    def finish(self):
        self.stop.set()

    def run(self):
        stats={k:[0,0,False] for k in self.channels}
        children=[]
        shared=None
        problem=None
        try:
            with selectors.DefaultSelector() as sel:
                for label,device in self.channels.items():
                    p=subprocess.Popen(["parec","--raw","--format=s16le","--rate=16000","--channels=1",
                                        "--latency-msec=100","--device="+device],
                                       stdout=subprocess.PIPE,stderr=subprocess.DEVNULL)
                    children.append(p)
                    sel.register(p.stdout,selectors.EVENT_READ,label)
                start=time.monotonic()
                checked=False
                while sel.get_map() and not self.stop.is_set() and time.monotonic()-start<self.duration:
                    for key,_ in sel.select(.12):
                        label=key.data
                        buf=os.read(key.fd,6400)
                        if not buf:
                            stats[label][2]=True
                            sel.unregister(key.fd)
                            continue
                        peak=int(np.max(np.abs(np.frombuffer(buf[:len(buf)//2*2],"<i2").astype(np.int32)),initial=0))
                        stats[label][0]+=len(buf)
                        stats[label][1]=max(stats[label][1],peak)
                        self.events.put(("level",(label,min(100,int(peak*100/12000)))))
                    if "Mic" in self.channels and time.monotonic()-start>2 and not checked:
                        n=readers(self.channels["Mic"])
                        shared=n>=2 if n is not None else None
                        checked=True
        except Exception as e:
            problem=str(e)
        finally:
            for p in children:
                if p.poll() is None:
                    p.terminate()
                try:
                    p.wait(timeout=1)
                except subprocess.TimeoutExpired:
                    p.kill()
                    p.wait()
                p.stdout.close()
            self.events.put(("checked",problem or "   /   ".join(describe(k,v,shared) for k,v in stats.items())))
