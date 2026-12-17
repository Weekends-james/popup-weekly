# -*- coding: utf-8 -*-
"""회차 하나를 구글 시트 '팝업 위클리 누적 DB'에 붙일 행으로 바꾼다.

사용: python tools/export_sheet.py <slug> [out.json]
  - <slug>.html(없으면 index.html)의 POPUPS·VENUES와 data/weeks.json·devices.json을 읽는다.
  - 탭별 행 배열을 JSON으로 출력한다: {"회차": [[...]], "팝업": [[...]], ...}
  - 시트에는 Sheets 커넥터 append_values로 각 탭 A1에 붙인다(헤더는 시트에 이미 있음).
"""
import io, json, os, re, sys

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
sys.path.insert(0, os.path.join(ROOT, "tools"))
import publish_week as pw

PAGES = "https://weekends-james.github.io/popup-weekly/"
HEAD = {
    "회차": ["회차 코드", "회차", "오픈 기간", "대상 팝업", "체험형", "전시형", "체험 기기 업체 확인", "새로운 시도 팝업", "회차 페이지"],
    "팝업": ["회차 코드", "회차", "순위", "팝가 조회수", "팝업명", "브랜드", "분야", "형태", "지역", "장소", "오픈일", "종료일",
             "예약·입장", "한 줄 요약", "컨텐츠 유형", "굿즈 유형", "공간·체험 콘텐츠", "굿즈·리워드", "현장 운영",
             "위켄즈 적용 포인트", "새로운 시도", "미확인 항목", "기본 정보", "출처 링크"],
    "새로운 시도": ["회차 코드", "회차", "팝업명", "구분", "이름", "내용", "판단 근거"],
    "대관 공간": ["회차 코드", "회차", "공간명", "이번 회차 팝업", "위치", "규모", "운영·대관 업체", "대관 방식", "이전 팝업", "비고", "출처 링크"],
    "체험 기기": ["회차 코드", "회차", "팝업명", "기기 종류", "기기·제작물", "용도", "업체", "업체 확인", "링크", "비고"],
}


def txt(v):
    v = re.sub(r"<[^>]+>", "", str(v if v is not None else "")).strip()
    return "'" + v if v and v[0] in "=+-@" else v


def lines(items):
    return "\n".join(txt(x) for x in items if txt(x))


def build(slug):
    f = os.path.join(ROOT, slug + ".html")
    s = io.open(f if os.path.exists(f) else os.path.join(ROOT, "index.html"), encoding="utf-8").read()
    P, V = pw.arr(s, "POPUPS"), pw.arr(s, "VENUES")
    wk = next(w for w in json.load(io.open(os.path.join(ROOT, "data", "weeks.json"), encoding="utf-8")) if w["slug"] == slug)
    lab = wk["label"]
    dev = [d for d in json.load(io.open(os.path.join(ROOT, "data", "devices.json"), encoding="utf-8")) if d["week"] == slug]
    byid = {p["id"]: p["name"] for p in P}
    out = {}
    out["회차"] = [[slug, lab, wk["period"], len(P),
                   sum("체험형" in p.get("forms", []) for p in P), sum("전시형" in p.get("forms", []) for p in P),
                   sum(d["confirmed"] for d in dev), sum(bool(p.get("novel")) for p in P),
                   PAGES + slug + ".html"]]
    rows = []
    for p in P:
        d = p.get("deep") or {}
        nv = p.get("novel")
        rows.append([slug, lab, p.get("rank") or "", p.get("views") or "", txt(p["name"]), txt(p.get("brand", "")),
                     txt(p.get("field") or p.get("category", "")), ", ".join(p.get("forms", [])), txt(p.get("area", "")),
                     txt(p.get("venue", "")), p.get("open") or "", p.get("end") or "", txt(p.get("reserve", "")),
                     txt(p.get("oneLine", "")), ", ".join(p.get("contents", [])), ", ".join(p.get("goodsTypes", [])),
                     lines(f"{z[0]}: {z[1]}" for z in d.get("zones", [])), lines(d.get("goods", [])),
                     lines(d.get("ops", [])), lines(d.get("point", [])),
                     lines(f"[{n['kind']}] {n['t']}" for n in nv) if nv else "미확인",
                     txt(d.get("unknown", "")), lines(f"{k}: {v}" for k, v in p.get("facts", [])),
                     lines(f"{l} {u}" for l, u in p.get("sources", []))])
    out["팝업"] = rows
    out["새로운 시도"] = [[slug, lab, txt(p["name"]), n["kind"], txt(n["t"]), txt(n["d"]), txt(n.get("basis", ""))]
                     for p in P for n in (p.get("novel") or [])]
    vr = []
    for v in V:
        src = []
        for x in (v.get("sizeSrc"), v.get("opSrc")):
            if x and x not in src: src.append(x)
        vr.append([slug, lab, txt(v["name"]), ", ".join(byid.get(i, i) for i in v.get("ids", [])), txt(v.get("region", "")),
                   txt(v.get("size", "")), txt(v.get("op", "")), txt(v.get("rent", "")),
                   lines(f"{x[0]} ({x[1]})" for x in v.get("past", [])), txt(v.get("note", "")),
                   lines(f"{x[0]} {x[1]}" for x in src)])
    out["대관 공간"] = vr
    out["체험 기기"] = [[slug, lab, txt(d["popup"]), d["type"], txt(d["device"]), txt(d["use"]), txt(d["vendor"]),
                     "확인" if d["confirmed"] else "미확인", d.get("url", ""), txt(d.get("note", ""))] for d in dev]
    return out


if __name__ == "__main__":
    o = build(sys.argv[1])
    js = json.dumps(o, ensure_ascii=False)
    if len(sys.argv) > 2:
        io.open(sys.argv[2], "w", encoding="utf-8").write(js)
    else:
        print(js)
    print({k: len(v) for k, v in o.items()}, file=sys.stderr)
