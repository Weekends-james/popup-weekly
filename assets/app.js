const WEEK = ["SUN","MON","TUE","WED","THU","FRI","SAT"];
const state = { cat: "all", form: "all", q: "", sort: "open" };
const fieldOf = p => p.field || p.category;
const formsOf = p => p.forms || [];
const HAS_RANK = POPUPS.some(p => p.rank);
const FORM_ORDER = ["체험형", "전시형", "스토어형", "야외"];
const num = n => Number(n || 0).toLocaleString("ko-KR");
const $ = s => document.querySelector(s);
const esc = s => String(s).replace(/[&<>"]/g, c => ({ "&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;" }[c]));
const fmt = d => d ? d.slice(5).replace("-", ".") : "미정";
const icPlus = '<svg viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.6"><path d="M8 2v12M2 8h12"/></svg>';
const icOut = '<svg viewBox="0 0 12 12" fill="none" stroke="currentColor" stroke-width="1.5"><path d="M3 9 9 3M4 3h5v5"/></svg>';

function buildChips() {
  const cnt = {}; POPUPS.forEach(p => { const f = fieldOf(p); cnt[f] = (cnt[f] || 0) + 1; });
  const cats = Object.keys(cnt).sort((a, b) => cnt[b] - cnt[a]);
  const hasIp = POPUPS.some(p => p.ip);
  const defs = [
    { key: "all", label: "전체", n: POPUPS.length },
    ...(hasIp ? [{ key: "ip", label: "IP 전체", n: POPUPS.filter(p => p.ip).length, ip: true }] : []),
    ...cats.map(c => ({ key: c, label: c, n: cnt[c] }))
  ];
  $("#chips").innerHTML = defs.map(d =>
    `<button class="chip${d.ip ? " ip" : ""}" data-cat="${esc(d.key)}" aria-pressed="${d.key === state.cat}">${esc(d.label)} <span class="cnt">${d.n}</span></button>`
  ).join("");
  const fc = $("#formChips");
  if (fc) {
    const forms = FORM_ORDER.filter(f => POPUPS.some(p => formsOf(p).includes(f)));
    $("#formRow").hidden = !forms.length;
    fc.innerHTML = [{ key: "all", label: "전체", n: POPUPS.length }, ...forms.map(f => ({ key: f, label: f, n: POPUPS.filter(p => formsOf(p).includes(f)).length }))]
      .map(d => `<button class="chip" data-form="${esc(d.key)}" aria-pressed="${d.key === state.form}">${esc(d.label)} <span class="cnt">${d.n}</span></button>`).join("");
  }
  const sel = $("#sort");
  if (HAS_RANK && sel && !sel.querySelector('option[value="rank"]')) {
    sel.insertAdjacentHTML("afterbegin", '<option value="rank">인기순 (팝가 조회수)</option>');
    sel.value = "rank"; state.sort = "rank";
  }
  const ipOpt = sel && sel.querySelector('option[value="ip"]');
  if (ipOpt && !hasIp) ipOpt.remove();
}

function matches(p) {
  if (state.cat === "ip" && !p.ip) return false;
  if (state.cat !== "all" && state.cat !== "ip" && fieldOf(p) !== state.cat) return false;
  if (state.form !== "all" && !formsOf(p).includes(state.form)) return false;
  if (!state.q) return true;
  const hay = [p.name, p.brand, p.category, fieldOf(p), ...formsOf(p), p.area, p.venue, ...(p.contents || []), ...(p.goodsTypes || [])].join(" ").toLowerCase();
  return state.q.toLowerCase().split(/\s+/).every(t => hay.includes(t));
}

function sorted(arr) {
  const a = [...arr];
  if (state.sort === "rank") a.sort((x, y) => (x.rank || 999) - (y.rank || 999));
  if (state.sort === "open") a.sort((x, y) => x.open.localeCompare(y.open));
  if (state.sort === "end") a.sort((x, y) => (x.end || "9999").localeCompare(y.end || "9999"));
  if (state.sort === "ip") a.sort((x, y) => (y.ip - x.ip) || x.open.localeCompare(y.open));
  return a;
}

const imgTag = (src, alt, fb) => `<img src="${esc(src)}" alt="${esc(alt)}" loading="lazy" referrerpolicy="no-referrer"${fb ? ` onerror="this.onerror=null;this.src='${esc(fb)}'"` : ""}>`;
function allPhotos(p) {
  const ph = p.photos || {};
  return ["zones", "goods", "ops"].flatMap(k => (ph[k] || []).map((x, i) => ({ ...x, key: k, i })));
}
function gallery(p, key) {
  const items = (p.photos && p.photos[key]) || [];
  if (!items.length) return "";
  const credits = [...new Map(items.map(x => [x.credit[1], x.credit])).values()];
  return `<div class="gallery">${items.map((x, i) =>
    `<button class="ph" type="button" data-lb="${p.id}" data-key="${key}" data-i="${i}" aria-label="${esc(x.cap)} 크게 보기">${imgTag(x.src, x.cap, x.fb)}<figcaption>${esc(x.cap)}</figcaption></button>`).join("")}</div>
    <p class="credit-line">사진 출처 · ${credits.map(([l, u]) => `<a href="${esc(u)}" target="_blank" rel="noopener">${esc(l)}</a>`).join(", ")}</p>`;
}

function devVendor(v, u) {
  const ok = !/미공개|미확인/.test(v);
  const t = u ? `<a href="${esc(u)}" target="_blank" rel="noopener">${esc(v)}</a>` : esc(v);
  return `<span class="${ok ? "ok" : "na"}">${t}</span>`;
}
const devRow = ([n, use, v, u, note]) => `<tr><td>${esc(n)}</td><td>${esc(use)}</td><td>${devVendor(v, u)}</td><td>${esc(note || "")}</td></tr>`;
function buildDevTable() {
  $("#devTable tbody").innerHTML = POPUPS.filter(p => (p.devices || []).length).flatMap(p => p.devices.map((d, i) =>
    `<tr><td>${i === 0 ? `<a href="#item-${p.id}" data-open="${p.id}">${esc(p.name)}</a>` : ""}</td><td>${esc(d[0])}</td><td>${esc(d[1])}</td><td>${devVendor(d[2], d[3])}</td></tr>`)).join("");
}
const hasSns = p => (p.videos || []).length || (p.sns || []).length || (p.links || []).length;
function snsHTML(p) {
  let h = "";
  if ((p.videos || []).length) h += `<p class="sns-h">현장 영상</p><div class="vid-grid">${p.videos.map(v => `<figure><video controls preload="none" playsinline poster="${esc(v.poster)}" src="${esc(v.src)}"></video><figcaption>출처 · <a href="${esc(v.credit[1])}" target="_blank" rel="noopener">${esc(v.credit[0])}</a></figcaption></figure>`).join("")}</div>`;
  if ((p.sns || []).length) h += `<p class="sns-h">인스타그램 게시물 <span class="src">원문 임베드 · 탭을 열 때 불러옵니다</span></p><div class="sns-grid">${p.sns.map(c => `<div class="ig" data-ig="${esc(c)}"><a href="https://www.instagram.com/p/${esc(c)}/" target="_blank" rel="noopener">인스타그램에서 보기 ↗</a></div>`).join("")}</div>`;
  const links = (p.links || []).concat((p.sns || []).map((c, i) => [`인스타그램 게시물 ${i + 1}`, `https://www.instagram.com/p/${c}/`]));
  if (links.length) h += `<p class="sns-h">후기·참고 링크</p><ul class="link-list">${links.map(([l, u]) => `<li><a href="${esc(u)}" target="_blank" rel="noopener">${esc(l)} ↗</a></li>`).join("")}</ul>`;
  return h;
}
function loadIg(panel) {
  panel.querySelectorAll(".ig[data-ig]").forEach(el => {
    const c = el.dataset.ig; el.removeAttribute("data-ig");
    el.insertAdjacentHTML("afterbegin", `<iframe src="https://www.instagram.com/p/${encodeURIComponent(c)}/embed/captioned/" loading="lazy" allowtransparency="true" scrolling="no" title="인스타그램 게시물"></iframe>`);
  });
}
const venOf = p => VENUES.filter(v => v.ids.includes(p.id));
const venVal = (t, src) => t === "미확인" ? `<span class="unk">미확인</span>` : `${esc(t)}${src ? ` <a class="ven-src" href="${esc(src[1])}" target="_blank" rel="noopener">출처 · ${esc(src[0])} ↗</a>` : ""}`;
function venBody(v) {
  const past = v.past.length ? `<ul class="ven-past">${v.past.map(([n, d, u]) => `<li><a href="${esc(u)}" target="_blank" rel="noopener">${esc(n)} ↗</a><span class="d">${esc(d)}</span></li>`).join("")}</ul>` : `<span class="unk">확인된 사례 없음</span>`;
  return `<dl class="ven-dl"><dt>위치</dt><dd>${esc(v.region)}</dd><dt>규모</dt><dd>${venVal(v.size, v.sizeSrc)}</dd><dt>운영·대관</dt><dd>${venVal(v.op, v.opSrc)}</dd><dt>대관 방식</dt><dd>${venVal(v.rent)}</dd><dt>이전 팝업</dt><dd>${past}</dd></dl>${v.note ? `<p class="ven-note">${esc(v.note)}</p>` : ""}`;
}
const venueHTML = p => venOf(p).map(v => `<div class="ven-card"><h4>${esc(v.name)}</h4>${venBody(v)}</div>`).join("");
function buildVenues() {
  const byId = Object.fromEntries(POPUPS.map(p => [p.id, p]));
  $("#venGrid").innerHTML = VENUES.map(v => `<div class="ven-card"><h4>${esc(v.name)}</h4><div class="ven-pop">${v.ids.map(i => byId[i] ? `<a href="#report" data-open="${i}">${esc(byId[i].name)}</a>` : "").join("")}</div>${venBody(v)}</div>`).join("");
}
function detailHTML(p) {
  const facts = `<dl class="facts">${p.facts.map(([k, v]) => `<dt>${esc(k)}</dt><dd>${esc(v)}</dd>`).join("")}</dl>`;
  const links = `<div class="links">${p.sources.map(([l, u]) => `<a class="btn-pill" href="${esc(u)}" target="_blank" rel="noopener">${esc(l)} ${icOut}</a>`).join("")}</div>`;
  if (!p.deep) return facts + (p.oneLine ? `<p class="one-line big">${esc(p.oneLine)}</p>` : "") + (venOf(p).length ? `<h4 class="sns-h">대관 공간</h4>${venueHTML(p)}` : "") + links;
  const d = p.deep, ph = p.photos || {};
  const tabs = [
    ["zones", "공간·체험 콘텐츠", ...d.tags.zones],
    ["goods", "굿즈·리워드", ...d.tags.goods],
    ["ops", "현장 운영", ...d.tags.ops],
    ...(venOf(p).length ? [["venue", "대관 공간", "", ""]] : []),
    ...((p.devices || []).length ? [["dev", "체험 기기·업체", "", ""]] : []),
    ...(hasSns(p) ? [["sns", "SNS·영상·링크", "", ""]] : []),
    ["point", "위켄즈 적용 포인트", "", ""]
  ];
  const cnt = k => (ph[k] || []).length;
  const nv = p.novel ? (p.novel.length
    ? `<div class="novel"><h4><span>NEW</span>새로운 시도</h4><ul>${p.novel.map(n => `<li><em>${esc(n.kind)}</em><b>${esc(n.t)}</b><p>${esc(n.d)}</p></li>`).join("")}</ul><p class="novel-basis">${esc(p.novel[0].basis)}</p></div>`
    : `<div class="novel none"><h4><span>NEW</span>새로운 시도</h4><p>미확인</p></div>`) : "";
  const typ = (p.contents || p.goodsTypes) ? `<div class="types"><span class="tlab">컨텐츠</span>${(p.contents || []).map(c => `<span class="tchip c">${esc(c)}</span>`).join("")}<span class="tlab">굿즈</span>${(p.goodsTypes || []).map(c => `<span class="tchip g">${esc(c)}</span>`).join("")}</div>` : "";
  return facts + typ + nv +
    `<div class="tabs" role="tablist">${tabs.map(([k, l, s, cls], i) =>
      `<button class="tab" role="tab" data-tab="${k}" aria-selected="${i === 0}">${l}${cnt(k) ? ` <span class="src">사진 ${cnt(k)}</span>` : ""}${s ? ` <span class="src ${cls}">${s}</span>` : ""}</button>`).join("")}</div>
    <div class="panel active" data-panel="zones">${gallery(p, "zones")}<ol class="zone-list">${d.zones.map(([t, v]) => `<li><b>${esc(t)}</b>${esc(v)}</li>`).join("")}</ol></div>
    <div class="panel" data-panel="goods">${gallery(p, "goods")}<ul>${d.goods.map(g => `<li>${g}</li>`).join("")}</ul></div>
    <div class="panel" data-panel="ops">${gallery(p, "ops")}<ul>${d.ops.map(o => `<li>${esc(o)}</li>`).join("")}</ul></div>
    ${venOf(p).length ? `<div class="panel" data-panel="venue">${venueHTML(p)}</div>` : ""}
    ${(p.devices || []).length ? `<div class="panel" data-panel="dev"><table class="dev-table"><thead><tr><th>기기·제작물</th><th>용도</th><th>업체</th><th>비고</th></tr></thead><tbody>${p.devices.map(devRow).join("")}</tbody></table></div>` : ""}
    ${hasSns(p) ? `<div class="panel" data-panel="sns">${snsHTML(p)}</div>` : ""}
    <div class="panel" data-panel="point"><div class="point"><h4>WEEKENDS POINT</h4><ul>${d.point.map(o => `<li>${esc(o)}</li>`).join("")}</ul></div></div>
    <p class="note-small"><b>미확인</b> ${esc(d.unknown)}</p>` + links;
}

function render() {
  const list = sorted(POPUPS.filter(matches));
  $("#list").innerHTML = list.map((p, i) => {
    const od = new Date(p.open + "T00:00:00");
    return `<li class="item${p.ip || (HAS_RANK && p.deep) ? " is-ip" : ""}" id="item-${p.id}">
      <button class="item-row" aria-expanded="false" aria-controls="detail-${p.id}">
        <div class="thumb${p.cover ? " has-img" : ""}" aria-hidden="true">
          ${p.cover ? imgTag(p.cover.src, p.name, p.cover.fallback) : ""}
          <div class="w">${p.rank ? `<span class="rk">#${p.rank}</span>` : ""}OPEN · ${WEEK[od.getDay()]}</div>
          <div class="d">${fmt(p.open)}<span>– ${fmt(p.end)}</span></div>
        </div>
        <div>
          <div class="item-cat">${p.ip ? '<span class="pill ip">IP</span>' : ""}${p.deep ? '<span class="pill">심층분석</span>' : ""}${(p.novel || []).length ? '<span class="pill new">새로운 시도</span>' : ""}<span>${esc(fieldOf(p))}</span>${formsOf(p).map(f => `<span class="pill line">${esc(f)}</span>`).join("")}</div>
          <div class="item-title">${esc(p.name)}</div>
          <div class="item-meta"><span>${esc(p.brand)}</span><span>${esc(p.venue)}</span>${p.reserve ? `<span>${esc(p.reserve)}</span>` : ""}${p.views ? `<span>팝가 조회 ${num(p.views)}</span>` : ""}</div>
          ${p.oneLine ? `<p class="one-line">${esc(p.oneLine)}</p>` : ""}
          ${(() => { const a = allPhotos(p); return a.length ? `<div class="strip">${a.slice(0, 5).map(x => imgTag(x.src, "", x.fb)).join("")}${a.length > 5 ? `<span class="more">+${a.length - 5}</span>` : ""}</div>` : ""; })()}
        </div>
        <span class="toggle" aria-hidden="true">${icPlus}</span>
      </button>
      <div class="detail" id="detail-${p.id}"><div class="detail-inner"><div class="detail-body">${detailHTML(p)}</div></div></div>
    </li>`;
  }).join("");
  $("#empty").style.display = list.length ? "none" : "block";
  const catLabel = state.cat === "all" ? "전체" : state.cat === "ip" ? "IP 전체" : state.cat;
  $("#resultInfo").innerHTML = `${esc(catLabel)}${state.form !== "all" ? ` · ${esc(state.form)}` : ""}${state.q ? ` · "${esc(state.q)}"` : ""} <b>${list.length}</b>건`;
  document.querySelectorAll("#chips .chip").forEach(c => c.setAttribute("aria-pressed", c.dataset.cat === state.cat));
  document.querySelectorAll("#formChips .chip").forEach(c => c.setAttribute("aria-pressed", c.dataset.form === state.form));
}

function openItem(id, scroll) {
  const el = document.getElementById("item-" + id);
  if (!el) return;
  el.classList.add("open");
  el.querySelector(".item-row").setAttribute("aria-expanded", "true");
  if (scroll) setTimeout(() => el.scrollIntoView({ behavior: "smooth", block: "start" }), 60);
}

/* events */
$("#formChips") && $("#formChips").addEventListener("click", e => {
  const b = e.target.closest(".chip"); if (!b) return;
  state.form = b.dataset.form; render();
});
$("#chips").addEventListener("click", e => {
  const b = e.target.closest(".chip"); if (!b) return;
  state.cat = b.dataset.cat; state.form = "all"; render();
});
let t;
$("#q").addEventListener("input", e => {
  clearTimeout(t);
  $("#searchBox").classList.toggle("has-value", !!e.target.value);
  t = setTimeout(() => { state.q = e.target.value.trim(); render(); }, 150);
});
$("#searchBox .clear").addEventListener("click", () => {
  $("#q").value = ""; state.q = ""; $("#searchBox").classList.remove("has-value"); render(); $("#q").focus();
});
$("#sort").addEventListener("change", e => { state.sort = e.target.value; render(); });
$("#resetBtn").addEventListener("click", () => {
  state.cat = "all"; state.q = ""; $("#q").value = ""; $("#searchBox").classList.remove("has-value"); render();
});
$("#list").addEventListener("click", e => {
  const phBtn = e.target.closest(".ph");
  if (phBtn) {
    const p = POPUPS.find(x => x.id === phBtn.dataset.lb);
    const all = allPhotos(p);
    openLb(all, all.findIndex(x => x.key === phBtn.dataset.key && x.i === +phBtn.dataset.i));
    return;
  }
  const tab = e.target.closest(".tab");
  if (tab) {
    const body = tab.closest(".detail-body");
    body.querySelectorAll(".tab").forEach(x => x.setAttribute("aria-selected", x === tab));
    body.querySelectorAll(".panel").forEach(p => p.classList.toggle("active", p.dataset.panel === tab.dataset.tab));
    if (tab.dataset.tab === "sns") loadIg(body.querySelector('.panel[data-panel="sns"]'));
    return;
  }
  const row = e.target.closest(".item-row"); if (!row) return;
  const item = row.parentElement;
  const open = !item.classList.contains("open");
  item.classList.toggle("open", open);
  row.setAttribute("aria-expanded", open);
});
document.querySelectorAll(".acc-head").forEach(h => h.addEventListener("click", () => {
  const it = h.parentElement; const open = !it.classList.contains("open");
  it.classList.toggle("open", open); h.setAttribute("aria-expanded", open);
}));
document.querySelectorAll(".kpi").forEach(k => k.addEventListener("click", () => {
  const j = k.dataset.jump;
  if (j === "devices") { location.hash = "#devices"; return; }
  if (j.startsWith("form:") || j.startsWith("field:")) {
    const [k, v] = j.split(":"); state.cat = k === "field" ? v : "all"; state.form = k === "form" ? v : "all";
    state.q = ""; $("#q").value = ""; render(); $("#popups").scrollIntoView({ behavior: "smooth" }); return;
  }
  if (j === "sf") { state.cat = "스타필드"; state.q = ""; render(); $("#popups").scrollIntoView({ behavior: "smooth" }); return; }
  state.cat = j === "ip" ? "ip" : "all"; state.form = "all"; state.q = ""; $("#q").value = ""; $("#searchBox").classList.remove("has-value");
  render();
  if (j === "deep") { const d = POPUPS.find(p => p.deep); if (d) openItem(d.id, true); return; }
  $("#popups").scrollIntoView({ behavior: "smooth" });
}));

/* lightbox */
const lb = { list: [], i: 0 };
function showLb() {
  const x = lb.list[lb.i];
  $("#lbImg").onerror = x.fb ? function(){ this.onerror = null; this.src = x.fb; } : null; $("#lbImg").src = x.src; $("#lbImg").alt = x.cap;
  $("#lbCap").innerHTML = `${esc(x.cap)}<small>사진 출처 · <a href="${esc(x.credit[1])}" target="_blank" rel="noopener">${esc(x.credit[0])}</a></small>`;
  $("#lbCount").textContent = `${lb.i + 1} / ${lb.list.length}`;
  const multi = lb.list.length > 1;
  $("#lbPrev").style.display = $("#lbNext").style.display = multi ? "" : "none";
}
function openLb(list, i) { lb.list = list; lb.i = Math.max(0, i); showLb(); $("#lb").classList.add("show"); document.body.style.overflow = "hidden"; $("#lbClose").focus(); }
function closeLb() { $("#lb").classList.remove("show"); document.body.style.overflow = ""; }
const stepLb = n => { lb.i = (lb.i + n + lb.list.length) % lb.list.length; showLb(); };
$("#lbClose").addEventListener("click", closeLb);
$("#lbPrev").addEventListener("click", () => stepLb(-1));
$("#lbNext").addEventListener("click", () => stepLb(1));
$("#lb").addEventListener("click", e => { if (e.target.id === "lb") closeLb(); });
document.addEventListener("keydown", e => {
  if (!$("#lb").classList.contains("show")) return;
  if (e.key === "Escape") closeLb();
  if (e.key === "ArrowLeft") stepLb(-1);
  if (e.key === "ArrowRight") stepLb(1);
});

/* count-up */
function countUp(el) {
  const target = +el.dataset.count, small = el.querySelector("small").outerHTML;
  if (matchMedia("(prefers-reduced-motion: reduce)").matches || target <= 0) { el.innerHTML = target + small; return; }
  const dur = 900 + Math.min(target, 30) * 25, t0 = performance.now();
  const step = t => { const k = Math.min(1, (t - t0) / dur), e = 1 - Math.pow(1 - k, 3); el.innerHTML = Math.round(target * e) + small; if (k < 1) requestAnimationFrame(step); };
  requestAnimationFrame(step);
}

/* reveal & header */
const io = new IntersectionObserver(es => es.forEach(en => {
  if (!en.isIntersecting) return;
  en.target.classList.add("in");
  en.target.querySelectorAll && en.target.querySelectorAll("[data-count]").forEach(countUp);
  io.unobserve(en.target);
}), { threshold: .15 });
document.querySelectorAll(".reveal, #footerWord").forEach(el => io.observe(el));
window.addEventListener("scroll", () => {
  const y = window.scrollY;
  document.querySelector(".site-header").classList.toggle("scrolled", y > 10);
  $("#toTop").classList.toggle("show", y > 600);
}, { passive: true });
$("#toTop").addEventListener("click", () => window.scrollTo({ top: 0, behavior: "smooth" }));

buildChips(); render(); buildDevTable(); buildVenues();
$("#venGrid").addEventListener("click", e => { const a = e.target.closest("a[data-open]"); if (!a) return; e.preventDefault(); history.pushState(null, "", "#report"); showView(); state.cat = "all"; state.q = ""; $("#q").value = ""; render(); openItem(a.dataset.open, true); });
function showView() {
  const h = location.hash.slice(1);
  const v = ["venues", "devices", "notes", "archive"].includes(h) ? h : "report";
  document.querySelectorAll("[data-view]").forEach(el => el.hidden = el.dataset.view !== v || (el.id === "pastBanner" && !el.dataset.past));
  if (v === "archive" && window.buildArchive) buildArchive();
  if (h.startsWith("p-")) { const id = h.slice(2); setTimeout(() => { state.cat = "all"; state.q = ""; $("#q").value = ""; render(); openItem(id, true); }, 80); return; }
  document.querySelectorAll("[data-nav]").forEach(a => a.classList.toggle("on", a.dataset.nav === v));
  document.body.classList.toggle("v-report", v === "report");
  if (window.motionRefresh) motionRefresh();
  document.querySelectorAll(".reveal").forEach(el => el.classList.add("in"));
  if (h === "report" || v !== "report") window.scrollTo({ top: 0, behavior: "instant" });
}
window.addEventListener("hashchange", showView); showView();
$("#devTable").addEventListener("click", e => { const a = e.target.closest("[data-open]"); if (!a) return; e.preventDefault(); history.pushState(null, "", "#report"); showView(); state.cat = "all"; state.q = ""; $("#q").value = ""; render(); openItem(a.dataset.open, true); });
/* ===== Redesign motion ===== */
(function () {
  const reduce = matchMedia("(prefers-reduced-motion: reduce)").matches;
  // hero mark
  const mk = document.querySelector(".logo svg");
  if (mk) $("#heroMark").appendChild(mk.cloneNode(true));
  // observers
  const io2 = new IntersectionObserver(es => es.forEach(en => {
    if (!en.isIntersecting) return;
    en.target.classList.add("in");
    io2.unobserve(en.target);
  }), { threshold: .12, rootMargin: "0px 0px -6% 0px" });
  window.motionRefresh = () => {
    document.querySelectorAll("#list .item:not(.in), .ven-card:not(.in), .section-head:not(.in)").forEach(el => {
      if (el.classList.contains("ven-card")) el.classList.add("rv");
      if (reduce) { el.classList.add("in"); } else io2.observe(el);
    });
  };
  new MutationObserver(() => motionRefresh()).observe($("#list"), { childList: true });
  // distribution donuts (field · area)
  const dist = $("#dist");
  if (dist && POPUPS.length) {
    const PAL = ["#FF671D", "#338CED", "#00A888", "#D28E05", "#E24D8B", "#0AAC23", "#9887EF"], OTHER = "#6E6E6E";
    const tally = (fn, max = 5) => {
      const m = {}; POPUPS.forEach(p => { let ks = fn(p); ks = Array.isArray(ks) ? ks : [ks || "미확인"]; ks.forEach(k => { m[k] = (m[k] || 0) + 1; }); });
      let arr = Object.entries(m).sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0], "ko"));
      // 2건 이상만 따로 보여주고(최대 5개), 나머지 1건짜리는 '기타'로 묶어 임의 선택을 피한다
      let keep = arr.filter(x => x[1] >= 2).slice(0, max); if (!keep.length) keep = arr.slice(0, max);
      const rest = arr.filter(x => !keep.includes(x));
      if (rest.length > 1) arr = keep.concat([["기타", rest.reduce((n, x) => n + x[1], 0), rest.map(x => x[0])]]);
      return arr.map(([k, n, more], i) => ({ k, n, more, c: k === "기타" ? OTHER : PAL[i] }));
    };
    const R = 70, r = 48, C = 80;
    const pt = (a, rad) => [C + rad * Math.sin(a), C - rad * Math.cos(a)];
    const arc = (a0, a1) => {
      if (a1 - a0 >= Math.PI * 2 - 1e-6) a1 = a0 + Math.PI * 2 - 1e-4;
      const L = a1 - a0 > Math.PI ? 1 : 0, [x0, y0] = pt(a0, R), [x1, y1] = pt(a1, R), [x2, y2] = pt(a1, r), [x3, y3] = pt(a0, r);
      return `M${x0.toFixed(2)} ${y0.toFixed(2)}A${R} ${R} 0 ${L} 1 ${x1.toFixed(2)} ${y1.toFixed(2)}L${x2.toFixed(2)} ${y2.toFixed(2)}A${r} ${r} 0 ${L} 0 ${x3.toFixed(2)} ${y3.toFixed(2)}Z`;
    };
    const block = (title, sub, key, arr, unit) => {
      const N = arr.reduce((n, d) => n + d.n, 0); let a = 0;
      const segs = arr.map((d, i) => { const a0 = a; a += d.n / N * Math.PI * 2;
        const tip = d.more ? `${d.k} ${d.n}건 (${d.more.join(", ")})` : `${d.k} ${d.n}건 · ${Math.round(d.n / N * 100)}%`;
        return `<path class="pie-seg" d="${arc(a0, a)}" fill="${d.c}" data-k="${key}" data-v="${esc(d.k)}" data-i="${i}" tabindex="0" role="button" aria-label="${esc(tip)}"><title>${esc(tip)}</title></path>`; }).join("");
      const leg = arr.map((d, i) => `<li><button data-k="${key}" data-v="${esc(d.k)}" data-i="${i}"${d.more ? ` title="${esc(d.more.join(", "))}"` : ""}><i style="background:${d.c}"></i><span class="lg-k">${esc(d.k)}</span><b>${d.n}</b><span class="lg-p">${Math.round(d.n / N * 100)}%</span></button>${d.more ? `<p class="lg-more">${esc(d.more.join(" · "))}</p>` : ""}</li>`).join("");
      return `<figure class="pie" data-key="${key}"><figcaption><span class="pie-t">${title}</span><span class="pie-s">${sub}</span><span class="pie-b">${unit || `${N}건 기준`}</span></figcaption>
        <div class="pie-body"><svg viewBox="0 0 160 160" role="img" aria-label="${title} 분포">${segs}<text x="80" y="78" class="pie-n">${N}</text><text x="80" y="98" class="pie-u">${unit ? "건 사용" : "건"}</text></svg>
        <ul class="pie-legend">${leg}</ul></div></figure>`;
    };
    const hasC = POPUPS.some(p => (p.contents || []).length), hasG = POPUPS.some(p => (p.goodsTypes || []).length);
    const uses = k => `팝업 ${POPUPS.length}곳 · 중복 사용 포함`;
    dist.innerHTML = `<div class="dist-head"><p class="dist-k">THIS WEEK IN DATA</p><h2>한눈에 보는 이번 주 팝업</h2><p class="dist-d">조각이나 항목을 누르면 아래 리스트가 해당 조건으로 걸러집니다.</p></div><div class="dist-grid">` +
      block("CATEGORY", "분야", "field", tally(fieldOf)) + block("AREA", "지역", "area", tally(p => p.area)) +
      (hasC ? block("CONTENTS", "사용된 컨텐츠", "contents", tally(p => p.contents || [], 7), uses()) : "") +
      (hasG ? block("GOODS", "사용된 굿즈·리워드", "goods", tally(p => p.goodsTypes || [], 7), uses()) : "") + `</div>`;
    const hl = (fig, i) => fig.querySelectorAll("[data-i]").forEach(el => el.classList.toggle("dim", i !== null && el.dataset.i !== i));
    dist.addEventListener("mouseover", e => { const t = e.target.closest("[data-i]"); if (t) hl(t.closest(".pie"), t.dataset.i); });
    dist.addEventListener("mouseout", e => { const t = e.target.closest("[data-i]"); if (t) hl(t.closest(".pie"), null); });
    const go = t => {
      if (!t || t.dataset.v === "기타") return;
      state.form = "all";
      if (t.dataset.k === "field") { state.cat = t.dataset.v; state.q = ""; $("#q").value = ""; $("#searchBox").classList.remove("has-value"); }
      else { state.cat = "all"; state.q = t.dataset.v; $("#q").value = t.dataset.v; $("#searchBox").classList.add("has-value"); }
      render(); document.getElementById("popups").scrollIntoView({ behavior: reduce ? "auto" : "smooth" });
    };
    dist.addEventListener("click", e => go(e.target.closest("[data-k]")));
    dist.addEventListener("keydown", e => { if (e.key === "Enter" || e.key === " ") { const t = e.target.closest("path[data-k]"); if (t) { e.preventDefault(); go(t); } } });
  }
  motionRefresh();
  // scroll progress
  const bar = $("#progress");
  const onScroll = () => { const h = document.documentElement.scrollHeight - innerHeight; bar.style.transform = `scaleX(${h > 0 ? scrollY / h : 0})`; };
  addEventListener("scroll", onScroll, { passive: true }); onScroll();
})();
/* ===== Archive (weekly pages) ===== */
(function () {
  const PH = "data:image/svg+xml;charset=utf-8," + encodeURIComponent('<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 400 300"><rect width="400" height="300" fill="#ECECEC"/><text x="200" y="158" text-anchor="middle" font-family="sans-serif" font-size="18" fill="#A5A5A5">사진을 불러올 수 없음</text></svg>');
  document.addEventListener("error", e => {
    const img = e.target;
    if (!(img instanceof HTMLImageElement) || img.dataset.na) return;
    if (img.getAttribute("onerror") && !img.dataset.fbTried) { img.dataset.fbTried = "1"; return; }
    img.dataset.na = "1"; img.onerror = null; img.classList.add("img-na"); img.src = PH;
  }, true);

  let WEEKS = null, ALL = null, VALL = null;
  const getJSON = u => fetch(u, { cache: "no-cache" }).then(r => r.ok ? r.json() : null).catch(() => null);
  const pageOf = w => w && WEEKS && WEEKS[0] && w.slug === WEEKS[0].slug ? "./" : `${w.slug}.html`;
  const link = (slug, id) => { const w = (WEEKS || []).find(x => x.slug === slug); return (w ? pageOf(w) : `${slug}.html`) + (id ? `#p-${id}` : ""); };

  getJSON("data/weeks.json").then(ws => {
    if (!ws || !ws.length) return;
    WEEKS = ws;
    const idx = ws.findIndex(w => w.slug === SLUG);
    if (idx < 0) return;
    const newer = ws[idx - 1], older = ws[idx + 1];
    $("#weekNav").innerHTML =
      `<a href="${older ? pageOf(older) : "#"}" class="${older ? "" : "off"}">← ${older ? esc(older.label) : "이전 회차"}</a>` +
      `<span class="cur">${esc(ws[idx].label)}</span>` +
      `<a href="${newer ? pageOf(newer) : "#"}" class="${newer ? "" : "off"}">${newer ? esc(newer.label) : "다음 회차"} →</a>` +
      `<a href="#archive">ARCHIVE</a>`;
    if (idx > 0) {
      const b = $("#pastBanner");
      b.innerHTML = `<span>지난 회차(${esc(ws[idx].label)}) 리포트입니다.</span><a href="./">최신 회차 보기 →</a>`;
      b.dataset.past = "1"; b.hidden = location.hash.slice(1) && !location.hash.startsWith("#p-") && location.hash !== "#report";
    }
  });

  window.buildArchive = async function () {
    if (!WEEKS) WEEKS = await getJSON("data/weeks.json");
    if (!WEEKS) { $("#arcInfo").textContent = "회차 목록을 불러오지 못했습니다."; return; }
    $("#arcGrid").innerHTML = WEEKS.map((w, i) => `<a class="arc-card" href="${pageOf(w)}">
      <div class="arc-cover"${w.cover ? ` style="background-image:url('${esc(w.cover)}')"` : ""}><b>${esc(w.label)}</b>${i === 0 ? '<span class="new">LATEST</span>' : ""}</div>
      <div class="arc-body"><div class="pd">${esc(w.period)}${w.basis ? ` · ${esc(w.basis)}` : ""}</div><div class="cnt">${w.count}<small>건</small></div>
      <ul>${(w.top || []).map(t => `<li>${esc(t)}</li>`).join("")}</ul></div></a>`).join("");
    $("#arcInfo").textContent = `총 ${WEEKS.length}개 회차 · ${WEEKS.reduce((n, w) => n + w.count, 0)}건`;
    if (!ALL) ALL = (await getJSON("data/popups-all.json")) || [];
  };
  $("#arcQ").addEventListener("input", e => {
    const q = e.target.value.trim().toLowerCase();
    if (!q || !ALL) { $("#arcResults").innerHTML = ""; return; }
    const hit = ALL.filter(p => [p.name, p.brand, p.category, p.area, p.venue].join(" ").toLowerCase().includes(q));
    $("#arcResults").innerHTML = hit.length ? hit.map(p => `<li><a href="${link(p.week, p.id)}"><span class="wk">${esc(p.label)}</span><span class="nm">${esc(p.name)}<small>${esc(p.brand)} · ${esc(p.venue)}</small></span><span class="dt">${fmt(p.open)} – ${fmt(p.end)}</span></a></li>`).join("")
      : `<li><a href="#archive" onclick="return false"><span class="wk">결과 없음</span><span class="nm">"${esc(q)}"에 맞는 팝업이 없습니다.</span><span></span></a></li>`;
  });

  // venues: this week / cumulative
  const renderAllVenues = () => {
    $("#venGrid").innerHTML = (VALL || []).map(v => `<div class="ven-card"><h4>${esc(v.name)}</h4>
      <div class="ven-reps">${(v.reps || []).map(r => `<div><span>${esc(r.label)}</span><a href="${link(r.week, r.id)}">${esc(r.name)}</a></div>`).join("")}</div>${venBody(v)}</div>`).join("");
    if (window.motionRefresh) motionRefresh();
  };
  $("#venMode").addEventListener("click", async e => {
    const b = e.target.closest("button[data-mode]"); if (!b) return;
    document.querySelectorAll("#venMode button").forEach(x => x.setAttribute("aria-pressed", x === b));
    if (b.dataset.mode === "all") { if (!VALL) VALL = (await getJSON("data/venues.json")) || []; renderAllVenues(); }
    else { buildVenues(); if (window.motionRefresh) motionRefresh(); }
  });
  // devices: this week / cumulative
  let DALL = null;
  const TYPE_ORDER = ["포토카드 출력기", "포토부스", "가챠·캡슐", "XR·LED·미디어", "룰렛·경품 추첨", "게임 체험", "키오스크", "조형·연출 제작물", "기타"];
  const renderAllDevices = () => {
    const rows = DALL || [], g = {};
    rows.forEach(r => (g[r.type] = g[r.type] || []).push(r));
    const types = Object.keys(g).sort((a, b) => g[b].length - g[a].length || TYPE_ORDER.indexOf(a) - TYPE_ORDER.indexOf(b));
    const nOk = rows.filter(r => r.confirmed).length;
    $("#devSum").textContent = `${rows.length}건 · 업체 확인 ${nOk}건 · ${new Set(rows.map(r => r.week)).size}개 회차`;
    $("#devGroups").innerHTML = types.map(t => `<div class="dev-group"><h4>${esc(t)}<b>${g[t].length}<small>건</small></b></h4><ul>${g[t].map(r =>
      `<li><span class="wk">${esc(r.label)}</span><a class="pp" href="${link(r.week, r.id)}">${esc(r.popup)}</a><span class="dv">${esc(r.device)} · ${esc(r.use)}</span><span class="vd${r.confirmed ? " ok" : ""}">${r.url ? `<a href="${esc(r.url)}" target="_blank" rel="noopener">${esc(r.vendor)} ↗</a>` : esc(r.vendor || "미공개")}</span></li>`).join("")}</ul></div>`).join("") || '<p class="arc-empty">누적된 기기 정보가 없습니다.</p>';
  };
  $("#devMode").addEventListener("click", async e => {
    const b = e.target.closest("button[data-mode]"); if (!b) return;
    document.querySelectorAll("#devMode button").forEach(x => x.setAttribute("aria-pressed", x === b));
    const all = b.dataset.mode === "all";
    $("#devWeek").hidden = all; $("#devAll").hidden = !all;
    if (all) { if (!WEEKS) WEEKS = await getJSON("data/weeks.json"); if (!DALL) DALL = (await getJSON("data/devices.json")) || []; renderAllDevices(); }
  });
  if (location.hash === "#archive") buildArchive();
})();
