(function () {
  const style = document.createElement("style");
  style.textContent = ".views{display:flex;gap:8px;margin:12px 0;overflow:auto}.views button{height:36px;border:0;border-radius:999px;padding:0 12px;background:#1c2733;color:#f4f7fb;font:inherit;font-weight:600;cursor:pointer;white-space:nowrap}.views button.on{background:#1db954;color:#04140a}.rates{margin-top:12px;padding:10px 12px;border:1px solid #263140;border-radius:12px}.barline{display:flex;align-items:center;gap:8px;margin:8px 0}.barline i{display:block;height:12px;border-radius:99px;background:#1db954}.need{color:#f5c16c;font-weight:600;margin-top:6px}";
  document.head.appendChild(style);

  const detail = document.getElementById("detail");
  let view = "live";
  let inningsIndex = 0;

  function esc(s) {
    return String(s == null ? "" : s)
      .replace(/&/g, "&" + "amp;")
      .replace(/</g, "&" + "lt;")
      .replace(/>/g, "&" + "gt;")
      .replace(/"/g, "&" + "quot;");
  }
  function person(v) {
    if (!v) return "";
    return typeof v === "string" ? v : (v.name || "");
  }
  function balls(overs) {
    const n = Number(overs);
    if (!isFinite(n)) return 0;
    const whole = Math.floor(n);
    return whole * 6 + Math.round((n - whole) * 10);
  }
  function crr(runs, overs) {
    const b = balls(overs);
    if (!b) return "—";
    return (Number(runs) / (b / 6)).toFixed(2);
  }
  function maxBalls(format) {
    const f = (format || "").toLowerCase();
    if (f.includes("t20") || f.includes("twenty")) return 120;
    if (f.includes("odi") || f.includes("one-day") || f.includes("one day") || f.includes("list a")) return 300;
    return 0;
  }
  function notOut(b) {
    const d = String(b["dismissal-text"] || b.dismissal || "").toLowerCase();
    return !d || d === "batting" || d === "not out";
  }
  function readDom() {
    const teams = [...detail.querySelectorAll(".team")].map((el) => {
      const bits = el.querySelectorAll("span");
      return {
        name: (bits[0] ? bits[0].textContent : el.textContent).replace(/\s+/g, " ").trim(),
        score: bits[1] ? bits[1].textContent.trim() : ""
      };
    });
    const metas = [...detail.querySelectorAll(".meta")].map((el) => el.textContent.trim());
    const note = detail.querySelector(".note");
    return {
      format: metas[0] || "",
      note: note ? note.textContent.trim() : "",
      teams: teams
    };
  }
  function findData(dom) {
    const bits = dom.teams.map((t) => t.name.toLowerCase().split(" ")[0]).filter((w) => w.length > 2);
    const found = [];
    for (let i = 0; i < sessionStorage.length; i++) {
      const key = sessionStorage.key(i);
      if (!key || key.indexOf("cd_card_") !== 0) continue;
      try { found.push(JSON.parse(sessionStorage.getItem(key))); } catch (e) { /* ignore */ }
    }
    return found.find((data) => {
      const blob = ((data.name || "") + " " + (data.teams || []).join(" ")).toLowerCase();
      return bits.length && bits.every((bit) => blob.includes(bit));
    }) || null;
  }
  function splitScore(score) {
    const m = String(score || "").match(/(\d+)\s*[\/-]\s*(\d+)/);
    if (!m) return null;
    const over = String(score).match(/\(([\d.]+)/);
    return { r: Number(m[1]), w: Number(m[2]), o: over ? Number(over[1]) : 0 };
  }
  function rowsFrom(dom, data) {
    if (data && data.score && data.score.length) {
      return data.score.map((s) => ({ name: s.inning || "", r: Number(s.r) || 0, w: Number(s.w) || 0, o: Number(s.o) || 0 }));
    }
    return dom.teams.map((t) => {
      const p = splitScore(t.score);
      return p ? { name: t.name, r: p.r, w: p.w, o: p.o } : null;
    }).filter(Boolean);
  }
  function situation(dom, data) {
    const rows = rowsFrom(dom, data);
    if (!rows.length) return "<p class=\"meta\">Score abhi update ho raha hai.</p>";
    const last = rows[rows.length - 1];
    let html = "<b>CRR " + (last.o ? crr(last.r, last.o) : "—") + "</b>";
    if (rows.length >= 2) {
      const target = rows[0].r + 1;
      const need = target - last.r;
      const cap = maxBalls(dom.format);
      const left = cap ? cap - balls(last.o) : 0;
      html += " \u00b7 Target " + target;
      if (cap && last.o) html += " \u00b7 RRR " + (left > 0 ? (Math.max(need, 0) / (left / 6)).toFixed(2) : "—");
      if (cap && need > 0) html += "<div class=\"need\">" + esc(last.name) + " need " + need + " runs" + (left ? " in " + left + " balls" : "") + "</div>";
    }
    if (dom.note) html += "<p class=\"meta\">" + esc(dom.note) + "</p>";
    return html;
  }
  function batterTable(list) {
    if (!list || !list.length) return "<p class=\"meta\">Batter list ke liye upar free CricketData key save karo. Login nahi chahiye, sirf key.</p>";
    return "<table><thead><tr><th>Batter</th><th>R</th><th>B</th><th>4s</th><th>6s</th><th>SR</th></tr></thead><tbody>" +
      list.map((b) => "<tr><td>" + esc(person(b.batsman) || b.name) + "<div class=\"meta\">" + esc(b["dismissal-text"] || b.dismissal || "batting") +
        "</div></td><td>" + esc(b.r) + "</td><td>" + esc(b.b) + "</td><td>" + esc(b["4s"]) + "</td><td>" + esc(b["6s"]) + "</td><td>" + esc(b.sr) + "</td></tr>").join("") +
      "</tbody></table>";
  }
  function bowlTable(list) {
    if (!list || !list.length) return "";
    return "<table><thead><tr><th>Bowler</th><th>W-R</th><th>Overs</th><th>Econ</th></tr></thead><tbody>" +
      list.map((b) => "<tr><td>" + esc(person(b.bowler) || b.name) + "</td><td>" + esc(b.w) + "-" + esc(b.r) +
        "</td><td>" + esc(b.o) + "</td><td>" + esc(b.eco) + "</td></tr>").join("") +
      "</tbody></table>";
  }
  function ratesNote() {
    return "<div class=\"rates\"><b>Back / lay</b><p class=\"meta\">Favourite ka back-lay, session yes/no aur har ball ka rate free API mein nahi hai. Login se bhi yeh numbers nahi aate, isliye fake rate nahi dikha raha.</p></div>";
  }
  function liveView(dom, data) {
    const inns = (data && data.scorecard) || [];
    const cur = inns[inns.length - 1] || {};
    const batting = cur.batting || [];
    const active = batting.filter(notOut);
    const gone = batting.filter((b) => !notOut(b));
    const last = gone[gone.length - 1];
    return situation(dom, data) +
      (data && data.status ? "<p class=\"meta\">" + esc(data.status) + "</p>" : "") +
      batterTable(active.length ? active : batting.slice(-2)) +
      (last ? "<p class=\"meta\">Last wicket: " + esc(person(last.batsman) || last.name) + " " + esc(last.r) + " (" + esc(last.b) + ")</p>" : "") +
      bowlTable((cur.bowling || []).slice(-3)) +
      ratesNote();
  }
  function scoreView(dom, data) {
    const inns = (data && data.scorecard) || [];
    if (!inns.length) {
      const rows = rowsFrom(dom, data);
      const line = rows.map((r) => esc(r.name) + " " + r.r + "/" + r.w + (r.o ? " (" + r.o + ")" : "")).join("<br>");
      return "<p>" + (line || "Scorecard abhi nahi hai.") + "</p><p class=\"meta\">Poori batting/bowling card optional hai. cricketdata.org se free key paste karo. Account login nahi karna.</p>" + ratesNote();
    }
    if (inningsIndex >= inns.length) inningsIndex = 0;
    const buttons = inns.map((inn, i) => "<button type=\"button\" data-inn=\"" + i + "\" class=\"" + (i === inningsIndex ? "on" : "") + "\">" + esc(inn.inning || ("Innings " + (i + 1))) + "</button>").join("");
    const cur = inns[inningsIndex];
    const extra = cur.extras ? "<p class=\"meta\">Extras " + esc(cur.extras.r != null ? cur.extras.r : "") + "</p>" : "";
    return "<div class=\"views\">" + buttons + "</div>" + batterTable(cur.batting || []) + extra + bowlTable(cur.bowling || []) + ratesNote();
  }
  function graphView(dom, data) {
    const rows = rowsFrom(dom, data);
    if (!rows.length) return "<p class=\"meta\">Graph ke liye score nahi mila.</p>";
    const max = Math.max.apply(null, rows.map((r) => r.r).concat([1]));
    const bars = rows.map((r) => "<div class=\"barline\"><span style=\"width:110px\">" + esc(r.name) + "</span><i style=\"width:" +
      Math.max(8, Math.round(r.r / max * 160)) + "px\"></i><b>" + r.r + "/" + r.w + "</b></div>").join("");
    return "<h2>Innings</h2>" + bars + "<p class=\"meta\">Yeh asli totals hain. Manhattan, worm aur odds line har ball ka data maangte hain, jo free feed mein nahi hai.</p>" + ratesNote();
  }
  function paint() {
    const box = document.getElementById("cardbox");
    if (!box) return;
    const dom = readDom();
    const data = findData(dom);
    const body = view === "score" ? scoreView(dom, data) : view === "graph" ? graphView(dom, data) : liveView(dom, data);
    box.innerHTML = "<div class=\"views\"><button type=\"button\" data-view=\"live\" class=\"" + (view === "live" ? "on" : "") +
      "\">Live</button><button type=\"button\" data-view=\"score\" class=\"" + (view === "score" ? "on" : "") +
      "\">Scorecard</button><button type=\"button\" data-view=\"graph\" class=\"" + (view === "graph" ? "on" : "") + "\">Graphs</button></div>" + body;
  }
  function arm() {
    const box = document.getElementById("cardbox");
    if (!box) return;
    const text = box.textContent || "";
    if (text.indexOf("load ho raha") !== -1) return;
    if (box.dataset.centre === view) return;
    box.dataset.centre = view;
    paint();
  }
  const obs = new MutationObserver(arm);
  obs.observe(detail, { childList: true, subtree: true });
  detail.addEventListener("click", (e) => {
    if (e.target.id === "back") { view = "live"; inningsIndex = 0; return; }
    const viewBtn = e.target.closest("[data-view]");
    const innBtn = e.target.closest("[data-inn]");
    if (!viewBtn && !innBtn) return;
    if (viewBtn) view = viewBtn.getAttribute("data-view");
    if (innBtn) { view = "score"; inningsIndex = Number(innBtn.getAttribute("data-inn")); }
    const box = document.getElementById("cardbox");
    if (box) box.dataset.centre = "";
    paint();
    if (box) box.dataset.centre = view;
  });
})();
