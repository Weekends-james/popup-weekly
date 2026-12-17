# -*- coding: utf-8 -*-
"""Weekly archive publisher for Pop-up Weekly.

Usage (run from the repo root):
    python tools/publish_week.py 2026-12-w3 "12월 3주차" "2026.12.14-12.20"

What it does
1. Sets `const SLUG = "<slug>";` in index.html (the latest report).
2. Copies index.html to <slug>.html (permanent page for that week).
3. Updates data/weeks.json, data/popups-all.json and data/venues.json
   from the POPUPS / VENUES arrays inside index.html.
4. Bumps the ?v= query on assets/app.css and assets/app.js in both pages.
Re-running for the same slug replaces that week's entries (no duplicates).
"""
import io, json, os, re, sys, datetime

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))


def rd(p):
    return io.open(p, encoding="utf-8").read()


def wr(p, s):
    os.makedirs(os.path.dirname(p), exist_ok=True)
    io.open(p, "w", encoding="utf-8", newline="\n").write(s)


def load(p, default):
    return json.loads(rd(p)) if os.path.exists(p) else default


def arr(s, name):
    i = s.index("const %s = " % name) + len("const %s = " % name)
    depth, k, ins, esc = 0, i, False, False
    while True:
        c = s[k]
        if ins:
            if esc: esc = False
            elif c == "\\": esc = True
            elif c == '"': ins = False
        elif c == '"': ins = True
        elif c in "[{": depth += 1
        elif c in "]}":
            depth -= 1
            if depth == 0: return json.loads(s[i:k + 1])
        k += 1


def main(slug, label, period):
    assert re.fullmatch(r"\d{4}-\d{2}-w\d", slug), "slug 형식: 2026-12-w3"
    idx = os.path.join(ROOT, "index.html")
    s = rd(idx)
    s, n = re.subn(r'const SLUG = "[^"]*";', 'const SLUG = "%s";' % slug, s)
    assert n == 1, "index.html에 const SLUG 줄이 없습니다"
    ver = datetime.datetime.now().strftime("%Y%m%d%H%M")
    s = re.sub(r'(assets/app\.(?:css|js))\?v=[^"]*', r"\1?v=" + ver, s)
    wr(idx, s)
    wr(os.path.join(ROOT, slug + ".html"), s)

    pops, vens = arr(s, "POPUPS"), arr(s, "VENUES")
    cover = next((p["cover"]["src"] for p in pops if p.get("cover") and p["cover"].get("src", "").startswith("http")), "")

    wp = os.path.join(ROOT, "data", "weeks.json")
    weeks = [w for w in load(wp, []) if w["slug"] != slug]
    weeks.append({"slug": slug, "label": label, "period": period, "count": len(pops),
                  "top": [p["name"] for p in pops[:3]], "cover": cover})
    weeks.sort(key=lambda w: w["slug"], reverse=True)
    wr(wp, json.dumps(weeks, ensure_ascii=False, indent=1))

    ap = os.path.join(ROOT, "data", "popups-all.json")
    allp = [p for p in load(ap, []) if p["week"] != slug]
    allp += [{"week": slug, "label": label, "id": p["id"], "name": p["name"], "brand": p.get("brand", ""),
              "category": p.get("category", ""), "area": p.get("area", ""), "venue": p.get("venue", ""),
              "open": p.get("open"), "end": p.get("end")} for p in pops]
    allp.sort(key=lambda p: (p["week"], p.get("open") or ""), reverse=True)
    wr(ap, json.dumps(allp, ensure_ascii=False, indent=1))

    vp = os.path.join(ROOT, "data", "venues.json")
    byid = {p["id"]: p["name"] for p in pops}
    vall = {v["key"]: v for v in load(vp, [])}
    for v in vall.values():
        v["reps"] = [r for r in v.get("reps", []) if r["week"] != slug]
    for v in vens:
        old = vall.get(v["key"], {})
        nv = dict(v)
        nv["reps"] = old.get("reps", []) + [{"week": slug, "label": label, "id": i, "name": byid[i]} for i in v["ids"] if i in byid]
        vall[v["key"]] = nv
    vlist = [v for v in vall.values() if v["reps"]]
    vlist.sort(key=lambda v: (max(r["week"] for r in v["reps"]), len(v["reps"])), reverse=True)
    wr(vp, json.dumps(vlist, ensure_ascii=False, indent=1))
    print("published", slug, label, "| popups", len(pops), "| weeks", len(weeks), "| venues", len(vlist))


if __name__ == "__main__":
    main(*sys.argv[1:4])
