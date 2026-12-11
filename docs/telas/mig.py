import json
p=r"C:\Users\karoe_j3g79yv\.claude\projects\C--Users-karoe-j3g79yv-Documents-sistema-de-frota\1d8443ff-84bf-4f98-83ef-0636d363f485.jsonl"
for l in open(p,encoding="utf8"):
    if "/tmp/mig.py" not in l: continue
    for c in (json.loads(l).get("message") or {}).get("content") or []:
        if isinstance(c,dict) and c.get("type")=="tool_use":
            s=c["input"].get("command","")
            if "cat > /tmp/mig.py" in s: open("mig.py","w",encoding="utf8").write(s.split("<<'E'\n",1)[1].split("\nE\n",1)[0])