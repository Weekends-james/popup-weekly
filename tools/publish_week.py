# -*- coding: utf-8 -*-
"""Weekly archive publisher for Pop-up Weekly.

Usage (run from the repo root):
    python tools/publish_week.py 2026-12-w3 "12월 3주차" "2026.12.14-12.20" ["팝가 조회수 TOP 30"]

What it does
1. Sets `const SLUG = "<slug>";` in index.html (the latest report).
2. Copies index.html to <slug>.html (permanent page for that week).
3. Updates data/weeks.json, data/popups-all.json, data/venues.json and
   data/devices.json from the POPUPS / VENUES arrays inside index.html.
4. Bumps the ?v= query on assets/app.css and assets/app.js in both pages.
Re-running for the same slug replaces that week's entries (no duplicates).
"""
import io, json, os, re, sys, datetime

DEVICE_TYPES = [  # (pattern, type) first match wins; edit to add new kinds
    (r"포토카드", "포토카드 출력기"),
    (r"포토 ?부스|포토이즘|인생네컷|셀프 ?사진", "포토부스"),
    (r"가챠|캡슐", "가챠·캡슐"),
    (r"XR|LED|미디어 ?월|프로젝션", "XR·LED·미디어"),
    (r"룰렛|랜덤픽|추첨|뽑기", "룰렛·경품 추첨"),
    (r"게임|노트북|주사위|농구|VR", "게임 체험"),
    (r"키오스크", "키오스크"),
    (r"아크릴|등신대|조형물|트리|슬라이딩|구조물", "조형·연출 제작물"),
    (r"폴라로이드|촬영 ?카메라|즉석 ?사진", "포토부스"),
    (r"모니터|스크린|영상|조명|사운드|DJ", "영상·조명·사운드"),
    (r"파사드|피규어|우체통", "조형·연출 제작물"),
    (r"시연대|인터뷰 ?부스", "체험 부스"),
    (r"웨이팅|QR", "키오스크"),
    (r"인형탈", "인형탈·코스튬"),
    (r"측정|뇌파", "측정·진단"),
    (r"시향|공간 향", "향·센서리"),
    (r"파워뱅크|태양광", "전원 장비"),
    (r"영화관", "영상·조명·사운드"),
    (r"자판기", "자판기"),
]


def dev_type(name):
    for pat, t in DEVICE_TYPES:
        if re.search(pat, name, re.I):
            return t
    return "기타"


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


def main(slug, label, period, basis="팝가 조회수 TOP 30"):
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
    cover = next((p["cover"]["src"] for p in sorted(pops, key=lambda p: p.get("rank") or 999) if p.get("cover") and p["cover"].get("src", "").startswith("http")), "")

    wp = os.path.join(ROOT, "data", "weeks.json")
    weeks = [w for w in load(wp, []) if w["slug"] != slug]
    weeks.append({"slug": slug, "label": label, "period": period, "count": len(pops),
                  "top": [p["name"] for p in sorted(pops, key=lambda p: p.get("rank") or 999)[:3]], "cover": cover, "basis": basis})
    weeks.sort(key=lambda w: w["slug"], reverse=True)
    wr(wp, json.dumps(weeks, ensure_ascii=False, indent=1))

    ap = os.path.join(ROOT, "data", "popups-all.json")
    allp = [p for p in load(ap, []) if p["week"] != slug]
    allp += [{"week": slug, "label": label, "id": p["id"], "name": p["name"], "brand": p.get("brand", ""),
              "category": p.get("field") or p.get("category", ""), "forms": p.get("forms", []), "rank": p.get("rank"), "area": p.get("area", ""), "venue": p.get("venue", ""),
              "open": p.get("open"), "end": p.get("end"),
              # 컨텐츠·굿즈 유형과 구체 항목: 다음 회차의 '새로운 시도' 판단 기준(누적 DB)
              "contents": p.get("contents", []), "goodsTypes": p.get("goodsTypes", []),
              "zones": [z[0] for z in (p.get("deep") or {}).get("zones", [])],
              "goods": [re.sub(r"<[^>]+>", "", g) for g in (p.get("deep") or {}).get("goods", [])],
              "novel": [n["t"] for n in p.get("novel", [])]} for p in pops]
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
    dp = os.path.join(ROOT, "data", "devices.json")
    rows = [r for r in load(dp, []) if r["week"] != slug]
    for p in pops:
        for d in p.get("devices") or []:
            d = list(d) + [""] * (5 - len(d))
            rows.append({"week": slug, "label": label, "id": p["id"], "popup": p["name"], "type": dev_type(d[0]),
                         "device": d[0], "use": d[1], "vendor": d[2], "url": d[3], "note": d[4],
                         "confirmed": bool(d[2]) and not d[2].startswith("미공개")})
    rows.sort(key=lambda r: r["week"], reverse=True)
    wr(dp, json.dumps(rows, ensure_ascii=False, indent=1))
    print("published", slug, label, "| popups", len(pops), "| weeks", len(weeks), "| venues", len(vlist))


if __name__ == "__main__":
    main(*sys.argv[1:5])
