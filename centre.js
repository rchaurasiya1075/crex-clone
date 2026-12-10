(function () {
  const FEED = "https://site.web.api.espn.com/apis/v2/scoreboard/header?sport=cricket&region=in&lang=en";
  const style = document.createElement("style");
  style.textContent = ".views{display:flex;gap:8px;margin:12px 0;overflow:auto}.views button{height:36px;border:0;border-radius:999px;padding:0 12px;background:#1c2733;color:#f4f7fb;font:inherit;font-weight:600;cursor:pointer;white-space:nowrap}.views button.on{background:#1db954;color:#04140a}.scroller{overflow-x:auto;background:#101820;border:1px solid #263140;border-radius:12px;padding:8px;margin:8px 0 14px}.need{color:#f5c16c;font-weight:600;margin-top:6px}";
  document.head.appendChild(style);

  const detail = document.getElementById("detail");
  let view = "live";
  let inningsIndex = 0;
  let graphInn = 0;
  let pack = null;
  let painting = false;
  let loading = false;
  let feedCache = null;
  let feedAt = 0;

  function esc(s) {
    return String(s == null ? "" : s).replace(/&/g, "&"+"amp;").replace(/</g, "&"+"lt;").replace(/>/g, "&"+"gt;").replace(/"/g, "&"+"quot;");
  }
  function readDom() {
    const teams = [...detail.querySelectorAll(".team")].map((el) => {
      const bits = el.querySelectorAll("span");
      return {
        name: (bits[0] ? bits[0].textContent : "").replace(/\s+/g, " ").trim(),
        score: bits[1] ? bits[1].textContent.trim() : ""
      };
    });
    const note = detail.querySelector(".note");
    const meta = detail.querySelector(".meta");
    return { teams: teams, note: note ? note.textContent.trim() : "", format: meta ? meta.textContent.trim() : "" };
  }
  function splitScore(score) {
    const s = String(score || "");
    const m = s.match(/(\d+)\s*[\/-]\s*(\d+)/);
    const over = s.match(/\(([\d.]+)/);
    if (m) return { r: Number(m[1]), w: Number(m[2]), o: over ? Number(over[1]) : 0 };
    const only = s.match(/(\d+)/);
    return only ? { r: Number(only[1]), w: null, o: 0 } : null;
  }
  function rowsFrom(dom) {
    return dom.teams.map((t) => {
      const p = splitScore(t.score);
      return p ? { name: t.name, r: p.r, w: p.w, o: p.o } : null;
    }).filter(Boolean);
  }
  async function findEvent(dom) {
    if (!feedCache || Date.now() - feedAt > 20000) {
      const res = await fetch(FEED);
      feedCache = await res.json();
      feedAt = Date.now();
    }
    const want = dom.teams.map((t) => t.name.toLowerCase()).filter(Boolean);
    const leagues = (((feedCache.sports || [])[0] || {}).leagues) || [];
    for (const lg of leagues) {
      for (const ev of lg.events || []) {
        const names = (ev.competitors || []).map((c) => String(c.displayName || "").toLowerCase());
        if (want.length && want.every((w) => names.some((n) => n === w || n.indexOf(w) !== -1 || w.indexOf(n) !== -1))) {
          return { id: String(ev.id), league: String(lg.id) };
        }
      }
    }
    return null;
  }
  function isDelivery(it) {
    return it && it.scoreValue != null && String(it.text || "").indexOf(" to ") !== -1;
  }
  function isLegal(it) {
    const d = String(it.play || "").toLowerCase();
    const t = String(it.text || "").toLowerCase();
    return d !== "wide" && d !== "no ball" && t.indexOf("wide") === -1 && t.indexOf("no ball") === -1;
  }
  function buildOvers(items) {
    const groups = {};
    items.filter(isDelivery).forEach((it) => {
      const key = String(it.period || 1);
      if (!groups[key]) groups[key] = [];
      groups[key].push(it);
    });
    const innings = [];
    Object.keys(groups).sort((a, b) => Number(a) - Number(b)).forEach((key) => {
      const balls = groups[key].sort((a, b) => Number(a.id) - Number(b.id));
      const overs = [];
      let over = 1, legal = 0, runs = 0;
      balls.forEach((ball) => {
        runs += Number(ball.scoreValue) || 0;
        if (isLegal(ball)) legal += 1;
        if (legal === 6) {
          overs.push({ over: over, runs: runs });
          over += 1; legal = 0; runs = 0;
        }
      });
      if (legal || runs) overs.push({ over: over, runs: runs });
      innings.push({ period: Number(key), team: balls[0].team || "Innings " + key, overs: overs });
    });
    return innings;
  }
  async function loadPack(dom) {
    const ev = await findEvent(dom);
    if (!ev) return null;
    const cacheId = "gfx_" + ev.id;
    const saved = sessionStorage.getItem(cacheId);
    if (saved) return JSON.parse(saved);
    const root = "https://site.web.api.espn.com/apis/site/v2/sports/cricket/" + ev.league;
    const firstRes = await fetch(root + "/playbyplay?event=" + ev.id + "&page=1&limit=200");
    const first = await firstRes.json();
    const info = first.commentary || {};
    const pages = Math.min(info.pageCount || 1, 8);
    const rest = await Promise.all(Array.from({ length: pages - 1 }, (_, i) =>
      fetch(root + "/playbyplay?event=" + ev.id + "&page=" + (i + 2) + "&limit=200").then((r) => r.json())
    ));
    const items = [info].concat(rest.map((r) => r.commentary || {})).reduce((all, block) => all.concat(block.items || []), []).map((it) => ({
      id: it.id, period: it.period, scoreValue: it.scoreValue,
      play: (it.playType || {}).description || "", text: it.shortText || "",
      team: (it.team || {}).abbreviation || (it.team || {}).name || ""
    }));
    let cards = [];
    try {
      const sumRes = await fetch(root + "/summary?event=" + ev.id);
      const sum = await sumRes.json();
      cards = sum.matchcards || [];
    } catch (e) { cards = []; }
    const built = { innings: buildOvers(items), cards: cards };
    try { sessionStorage.setItem(cacheId, JSON.stringify(built)); } catch (e) { /* quota */ }
    return built;
  }
  function manhattan(overs) {
    if (!overs.length) return "<p class=\"meta\">Is innings ka over data nahi mila.</p>";
    const max = Math.max.apply(null, overs.map((o) => o.runs).concat([1]));
    const w = Math.max(320, 36 + overs.length * 8);
    const bars = overs.map((o, i) => {
      const bh = Math.max(1, Math.round(o.runs / max * 92));
      const x = 32 + i * 8;
      return "<rect x=\"" + x + "\" y=\"" + (104 - bh) + "\" width=\"6\" height=\"" + bh + "\" fill=\"" + (o.runs >= 12 ? "#e85d4c" : "#3b82f6") + "\"><title>Over " + o.over + ": " + o.runs + "</title></rect>";
    }).join("");
    const labels = overs.filter((o) => o.over % 10 === 0 || o.over === 1).map((o) => {
      const i = o.over - 1;
      return "<text x=\"" + (32 + i * 8) + "\" y=\"118\" fill=\"#93a0b0\" font-size=\"9\">" + o.over + "</text>";
    }).join("");
    return "<div class=\"scroller\"><svg viewBox=\"0 0 " + w + " 124\" width=\"" + w + "\" height=\"124\">" + bars + labels + "</svg></div>";
  }
  function worm(overs) {
    if (!overs.length) return "";
    let cum = 0;
    const pts = overs.map((o, i) => { cum += o.runs; return { x: 32 + i * 8, y: cum }; });
    const max = Math.max(pts[pts.length - 1].y, 1);
    const w = Math.max(320, 36 + overs.length * 8);
    const line = pts.map((p) => p.x + "," + (104 - Math.round(p.y / max * 92))).join(" ");
    return "<div class=\"scroller\"><svg viewBox=\"0 0 " + w + " 124\" width=\"" + w + "\" height=\"124\"><polyline fill=\"none\" stroke=\"#1db954\" stroke-width=\"2\" points=\"" + line + "\"></polyline></svg></div>";
  }
  function batterTable(list) {
    const rows = (list || []).filter((p) => p.playerName);
    if (!rows.length) return "";
    return "<table><thead><tr><th>Batter</th><th></th><th>R</th><th>B</th><th>4</th><th>6</th></tr></thead><tbody>" +
      rows.map((p) => "<tr><td>" + esc(p.playerName) + "</td><td class=\"meta\">" + esc(p.dismissal || (p.runs ? "batting" : "")) +
        "</td><td>" + esc(p.runs) + "</td><td>" + esc(p.ballsFaced) + "</td><td>" + esc(p.fours) + "</td><td>" + esc(p.sixes) + "</td></tr>").join("") +
      "</tbody></table>";
  }
  function bowlTable(list) {
    const rows = (list || []).filter((p) => p.playerName);
    if (!rows.length) return "";
    return "<table><thead><tr><th>Bowler</th><th>O</th><th>M</th><th>R</th><th>W</th><th>Eco</th></tr></thead><tbody>" +
      rows.map((p) => "<tr><td>" + esc(p.playerName) + "</td><td>" + esc(p.overs) + "</td><td>" + esc(p.maidens) +
        "</td><td>" + esc(p.conceded) + "</td><td>" + esc(p.wickets) + "</td><td>" + esc(p.economyRate) + "</td></tr>").join("") +
      "</tbody></table>";
  }
  function totals(dom) {
    const rows = rowsFrom(dom);
    if (!rows.length) return "";
    return rows.map((r) => "<div class=\"team\"><span>" + esc(r.name) + "</span><b>" + r.r + (r.w == null ? "" : "/" + r.w) + (r.o ? " (" + r.o + ")" : "") + "</b></div>").join("");
  }
  function situation(dom) {
    const rows = rowsFrom(dom);
    let html = totals(dom);
    if (dom.note) html += "<p class=\"need\">" + esc(dom.note) + "</p>";
    if (rows.length >= 2 && rows[0].r) {
      const target = rows[0].r + 1;
      const need = target - rows[rows.length - 1].r;
      if (need > 0) html += "<p class=\"meta\">Target " + target + " \u00b7 " + need + " runs still needed</p>";
    }
    return html;
  }
  function liveView(dom) {
    const cards = (pack && pack.cards) || [];
    const batting = cards.filter((c) => c.headline === "Batting");
    const card = batting[batting.length - 1];
    const active = card ? (card.playerDetails || []).filter((p) => String(p.dismissal || "").toLowerCase() === "not out") : [];
    const bowling = cards.filter((c) => c.headline === "Bowling");
    const bowl = bowling[bowling.length - 1];
    return situation(dom) + batterTable(active) + bowlTable(bowl ? bowl.playerDetails : []) +
      (pack ? "" : "<p class=\"meta\">Detail load ho raha hai\u2026</p>");
  }
  function scoreView(dom) {
    const cards = (pack && pack.cards) || [];
    if (!cards.length) return situation(dom) + "<p class=\"meta\">Scorecard load ho raha hai\u2026</p>";
    const nums = [];
    cards.forEach((c) => { if (nums.indexOf(String(c.inningsNumber)) === -1) nums.push(String(c.inningsNumber)); });
    if (inningsIndex >= nums.length) inningsIndex = 0;
    const current = nums[inningsIndex];
    const mine = cards.filter((c) => String(c.inningsNumber) === current);
    const buttons = nums.map((n, i) => "<button type=\"button\" data-inn=\"" + i + "\" class=\"" + (i === inningsIndex ? "on" : "") + "\">Innings " + esc(n) + "</button>").join("");
    const body = mine.map((c) => "<h2>" + esc(c.teamName || "") + " " + esc(c.headline || "") + " " + esc(c.runs || "") + " " + esc(c.total || "") + "</h2>" +
      (c.headline === "Bowling" ? bowlTable(c.playerDetails) : batterTable(c.playerDetails)) +
      (c.extras ? "<p class=\"meta\">Extras " + esc(c.extras) + "</p>" : "")).join("");
    return "<div class=\"views\">" + buttons + "</div>" + body;
  }
  function graphView() {
    const inns = (pack && pack.innings) || [];
    if (!inns.length) return "<p class=\"meta\">Manhattan aur worm load ho rahe hain\u2026</p>";
    if (graphInn >= inns.length) graphInn = inns.length - 1;
    const buttons = inns.map((inn, i) => "<button type=\"button\" data-g=\"" + i + "\" class=\"" + (i === graphInn ? "on" : "") + "\">" +
      esc(inn.team) + " inns</button>").join("");
    const cur = inns[graphInn];
    const sum = cur.overs.reduce((n, o) => n + o.runs, 0);
    return "<div class=\"views\">" + buttons + "</div><h2>Manhattan</h2><p class=\"meta\">" + cur.overs.length +
      " overs \u00b7 " + sum + " runs</p>" + manhattan(cur.overs) + "<h2>Worm</h2>" + worm(cur.overs);
  }
  function paint() {
    const box = document.getElementById("cardbox");
    if (!box) return;
    painting = true;
    const dom = readDom();
    const body = view === "score" ? scoreView(dom) : view === "graph" ? graphView() : liveView(dom);
    box.innerHTML = "<div class=\"views\"><button type=\"button\" data-view=\"live\" class=\"" + (view === "live" ? "on" : "") +
      "\">Live</button><button type=\"button\" data-view=\"score\" class=\"" + (view === "score" ? "on" : "") +
      "\">Scorecard</button><button type=\"button\" data-view=\"graph\" class=\"" + (view === "graph" ? "on" : "") + "\">Graphs</button></div>" + body;
    painting = false;
    if (!pack && !loading) {
      loading = true;
      loadPack(dom).then((data) => { pack = data; loading = false; paint(); }).catch(() => {
        loading = false;
        const note = document.getElementById("cardbox");
        if (note && view === "graph") note.insertAdjacentHTML("beforeend", "<p class=\"meta\">Graph load nahi hua. Dubara match kholo.</p>");
      });
    }
  }
  function arm() {
    if (painting) return;
    const box = document.getElementById("cardbox");
    if (!box || box.querySelector("[data-view]")) return;
    const text = box.textContent || "";
    if (text.indexOf("load ho raha") !== -1) return;
    pack = null;
    view = "live";
    inningsIndex = 0;
    graphInn = 0;
    paint();
  }
  new MutationObserver(arm).observe(detail, { childList: true, subtree: true });
  detail.addEventListener("click", (e) => {
    if (e.target.id === "back") { pack = null; view = "live"; return; }
    const viewBtn = e.target.closest("[data-view]");
    const innBtn = e.target.closest("[data-inn]");
    const gBtn = e.target.closest("[data-g]");
    if (!viewBtn && !innBtn && !gBtn) return;
    if (viewBtn) view = viewBtn.getAttribute("data-view");
    if (innBtn) { view = "score"; inningsIndex = Number(innBtn.getAttribute("data-inn")); }
    if (gBtn) { view = "graph"; graphInn = Number(gBtn.getAttribute("data-g")); }
    paint();
  });
})();
