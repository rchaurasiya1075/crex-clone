(function () {
  const style = document.createElement("style");
  style.textContent = ".views{display:flex;gap:8px;margin:12px 0}.views button{height:36px;border:0;border-radius:999px;padding:0 12px;background:#1c2733;color:#f4f7fb;font:inherit;font-weight:600;cursor:pointer}.views button.on{background:#1db954;color:#04140a}.rates{margin-top:12px;padding:10px 12px;border:1px solid #263140;border-radius:12px}.barline{display:flex;align-items:center;gap:8px;margin:8px 0}.barline i{display:block;height:10px;border-radius:99px;background:#1db954}.need{color:#f5c16c;font-weight:600}";
  document.head.appendChild(style);

  const detail = document.getElementById("detail");
  let view = "live";
  let inningsIndex = 0;
  let current = null;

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
    const part = Math.round((n - whole) * 10);
    return whole * 6 + part;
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
  function findData() {
    const names = [...detail.querySelectorAll(".team")].map((el) => (el.textContent || "").replace(/\s+/g, " ").trim().toLowerCase());
    const bits = names.map((n) => n.split(" ")[0]).filter((w) => w && w.length > 2);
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
  function formatLine() {
    const p = detail.querySelector(".meta");
    return p ? p.textContent : "";
  }
  function situation(data) {
    const rows = data.score || [];
    if (!rows.length) return "";
    const last = rows[rows.length - 1];
    const line = "CRR " + crr(last.r, last.o);
    if (rows.length < 2) return line;
    const first = rows[0];
    const cap = maxBalls(formatLine());
    const target = Number(first.r) + 1;
    const have = Number(last.r) || 0;
    const need = target - have;
    const left = cap ? cap - balls(last.o) : 0;
    if (!cap || need <= 0) return line + " \u00b7 Target " + target;
    const rrr = left > 0 ? (need / (left / 6)).toFixed(2) : "—";
    return line + " \u00b7 RRR " + rrr + " \u00b7 Target " + target +
      "<div class=\"need\">" + esc(last.inning || "Chasing") + " need " + need + " runs in " + left + " balls</div>";
  }
  function batterTable(list) {
    if (!list.length) return "";
    return "<table><thead><tr><th>Batter</th><th>R</th><th>B</th><th>4s</th><th>6s</th><th>SR</th></tr></thead><tbody>" +
      list.map((b) => "<tr><td>" + esc(person(b.batsman) || b.name) + "<div class=\"meta\">" + esc(b["dismissal-text"] || b.dismissal || "batting") +
        "</div></td><td>" + esc(b.r) + "</td><td>" + esc(b.b) + "</td><td>" + esc(b["4s"]) + "</td><td>" + esc(b["6s"]) + "</td><td>" + esc(b.sr) + "</td></tr>").join("") +
      "</tbody></table>";
  }
  function bowlTable(list) {
    if (!list.length) return "";
    return "<table><thead><tr><th>Bowler</th><th>W-R</th><th>Overs</th><th>Econ</th></tr></thead><tbody>" +
      list.map((b) => "<tr><td>" + esc(person(b.bowler) || b.name) + "</td><td>" + esc(b.w) + "-" + esc(b.r) +
        "</td><td>" + esc(b.o) + "</td><td>" + esc(b.eco) + "</td></tr>").join("") +
      "</tbody></table>";
  }
  function liveView(data) {
    const inns = data.scorecard || [];
    const cur = inns[inns.length - 1] || { batting: [], bowling: [] };
    const batting = cur.batting || [];
    const active = batting.filter(notOut);
    const gone = batting.filter((b) => !notOut(b));
    const last = gone[gone.length - 1];
    const runs = active.reduce((sum, b) => sum + (Number(b.r) || 0), 0);
    return "<div class=\"note\">" + situation(data) + "</div>" +
      "<p class=\"meta\">" + esc(data.status || "") + "</p>" +
      batterTable(active.length ? active : batting.slice(-2)) +
      (active.length >= 2 ? "<p class=\"meta\">Not-out batters: " + runs + " runs</p>" : "") +
      (last ? "<p class=\"meta\">Last wicket: " + esc(person(last.batsman) || last.name) + " " + esc(last.r) + " (" + esc(last.b) + ")</p>" : "") +
      bowlTable((cur.bowling || []).slice(-3)) +
      ratesNote();
  }
  function scoreView(data) {
    const inns = data.scorecard || [];
    if (!inns.length) return "<p class=\"meta\">Scorecard empty hai.</p>" + ratesNote();
    if (inningsIndex >= inns.length) inningsIndex = inns.length - 1;
    const buttons = inns.map((inn, i) => "<button type=\"button\" data-inn=\"" + i + "\" class=\"" + (i === inningsIndex ? "on" : "") + "\">" + esc(inn.inning || ("Innings " + (i + 1))) + "</button>").join("");
    const cur = inns[inningsIndex];
    const extra = cur.extras ? "<p class=\"meta\">Extras " + esc(cur.extras.r != null ? cur.extras.r : JSON.stringify(cur.extras)) + "</p>" : "";
    return "<div class=\"views\">" + buttons + "</div>" + batterTable(cur.batting || []) + extra + bowlTable(cur.bowling || []) + ratesNote();
  }
  function graphView(data) {
    const rows = data.score || [];
    if (!rows.length) return "<p class=\"meta\">Graph ke liye innings totals nahi mile.</p>" + ratesNote();
    const max = Math.max.apply(null, rows.map((r) => Number(r.r) || 0).concat([1]));
    const bars = rows.map((r) => "<div class=\"barline\"><span style=\"width:88px\">" + esc(r.inning || "") + "</span><i style=\"width:" + Math.max(8, Math.round((Number(r.r) || 0) / max * 180)) + "px\"></i><b>" + esc(r.r) + "/" + esc(r.w) + "</b></div>").join("");
    return "<h2>Innings totals</h2>" + bars + "<p class=\"meta\">Manhattan, worm aur odds chart ball-by-ball maangte hain. Free scorecard mein har over ka run nahi hota.</p>" + ratesNote();
  }
  function ratesNote() {
    return "<div class=\"rates\"><b>Back / lay</b><p class=\"meta\">Favourite team ka back-lay rate, session (6 over) yes/no aur per-ball odds is free feed mein nahi aate. Asli number ke bina rate nahi dikha raha, warna galat market lagta.</p></div>";
  }
  function paint(box) {
    const data = findData();
    current = data;
    if (!data) return;
    const body = view === "score" ? scoreView(data) : view === "graph" ? graphView(data) : liveView(data);
    box.innerHTML = "<div class=\"views\"><button type=\"button\" data-view=\"live\" class=\"" + (view === "live" ? "on" : "") +
      "\">Live</button><button type=\"button\" data-view=\"score\" class=\"" + (view === "score" ? "on" : "") +
      "\">Scorecard</button><button type=\"button\" data-view=\"graph\" class=\"" + (view === "graph" ? "on" : "") + "\">Graphs</button></div>" + body;
  }
  const obs = new MutationObserver(() => {
    const box = document.getElementById("cardbox");
    if (!box || box.dataset.centre === "1") return;
    const text = box.textContent || "";
    if (text.indexOf("load ho raha") !== -1) return;
    if (!findData()) return;
    box.dataset.centre = "1";
    view = "live";
    inningsIndex = 0;
    paint(box);
  });
  obs.observe(detail, { childList: true, subtree: true });
  detail.addEventListener("click", (e) => {
    const viewBtn = e.target.closest("[data-view]");
    const innBtn = e.target.closest("[data-inn]");
    const box = document.getElementById("cardbox");
    if (!box || !current) return;
    if (viewBtn) view = viewBtn.getAttribute("data-view");
    if (innBtn) { view = "score"; inningsIndex = Number(innBtn.getAttribute("data-inn")); }
    if (viewBtn || innBtn) paint(box);
  });
})();
