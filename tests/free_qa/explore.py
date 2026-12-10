#!/usr/bin/env python3
"""Free, deterministic Android exploratory smoke test. No LLM/API/service keys."""
import json, os, random, re, subprocess, time, xml.etree.ElementTree as ET
from pathlib import Path

persona=os.environ.get("PERSONA","nomora-smoke")
seed=int(os.environ.get("SEED","1"))
rng=random.Random(seed)
pkg=os.environ.get("APP_ID","ir.neonpulse.numberrush")
out=Path("free-qa-results")/persona
out.mkdir(parents=True,exist_ok=True)

def adb(*args, check=False):
    return subprocess.run(["adb",*args],text=True,capture_output=True,check=check)

def save_screen(n):
    p=out/f"screen-{n:02d}.png"
    with p.open("wb") as f:
        r=subprocess.run(["adb","exec-out","screencap","-p"],stdout=f,stderr=subprocess.PIPE)
    return str(p)

def ui_nodes():
    adb("shell","uiautomator","dump","/sdcard/window.xml")
    raw=adb("shell","cat","/sdcard/window.xml").stdout
    try:
        root=ET.fromstring(raw[raw.find("<?xml"):])
    except Exception:
        return [], raw[:2000]
    nodes=[]
    for n in root.iter("node"):
        b=n.attrib.get("bounds","")
        m=re.match(r"\\[(\\d+),(\\d+)\\]\\[(\\d+),(\\d+)\\]",b)
        if m and (n.attrib.get("clickable")=="true" or n.attrib.get("scrollable")=="true"):
            x1,y1,x2,y2=map(int,m.groups())
            if x2>x1 and y2>y1:
                nodes.append({"text":n.attrib.get("text",""),"desc":n.attrib.get("content-desc",""),
                  "class":n.attrib.get("class",""),"bounds":b,"center":[(x1+x2)//2,(y1+y2)//2],
                  "clickable":n.attrib.get("clickable")=="true","scrollable":n.attrib.get("scrollable")=="true"})
    return nodes,raw[:5000]

# Fresh install per persona to avoid shared progress.
adb("shell","pm","clear",pkg)
install=adb("install","-r","app.apk")
launch=adb("shell","monkey","-p",pkg,"-c","android.intent.category.LAUNCHER","1")
time.sleep(8)
events=[]; visited=set(); crashes=[]
for i in range(1,61):
    nodes,xml=ui_nodes()
    texts=[n["text"] or n["desc"] for n in nodes if n["text"] or n["desc"]]
    visited.update(texts)
    if i in (1,5,15,30,45,60): save_screen(i)
    clickables=[n for n in nodes if n["clickable"]]
    if not clickables:
        # Safe fallback: swipe a little, then refresh the UI tree.
        adb("shell","input","swipe","500","1400","500","500","350")
        events.append({"step":i,"action":"swipe","visible":texts[:12]})
    else:
        n=rng.choice(clickables)
        x,y=n["center"]
        adb("shell","input","tap",str(x),str(y))
        events.append({"step":i,"action":"tap","target":n["text"] or n["desc"] or n["class"],"bounds":n["bounds"]})
    time.sleep(0.7)
    crash=adb("logcat","-d","-t","300","AndroidRuntime:E","*:S").stdout
    if "FATAL EXCEPTION" in crash:
        crashes.append({"step":i,"log":crash[-2500:]})
        break

final_nodes,final_xml=ui_nodes()
visited.update(n["text"] or n["desc"] for n in final_nodes)
report={
 "persona":persona,"seed":seed,"package":pkg,"install_ok":install.returncode==0,
 "launch_exit_code":launch.returncode,"actions_attempted":len(events),
 "distinct_visible_labels":[x for x in sorted(visited) if x],
 "crash_detected":bool(crashes),"crashes":crashes,
 "last_visible_nodes":final_nodes[:40],"events":events,
 "limitations":"Randomized UI smoke exploration only. It does not understand game rules, verify a win, or collect genuine human/AI opinions. Completion, fun, satisfaction and ADHD efficacy are not inferred."
}
(out/"report.json").write_text(json.dumps(report,ensure_ascii=False,indent=2))
print(json.dumps({k:report[k] for k in ("persona","install_ok","actions_attempted","crash_detected","distinct_visible_labels")},ensure_ascii=False))
