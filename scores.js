const FEED = "https://site.web.api.espn.com/apis/v2/scoreboard/header?sport=cricket&region=in&lang=en";
const CD = "https://api.cricapi.com/v1";
const tabsEl = document.getElementById("tabs");
const listEl = document.getElementById("list");
const detailEl = document.getElementById("detail");
const seriesEl = document.getElementById("series");
const qEl = document.getElementById("q");
const stamp = document.getElementById("stamp");
const keyForm = document.getElementById("keyform");
const keyInput = document.getElementById("apikey");
const keyNote = document.getElementById("keynote");
let matches = [];
let tab = "live";
let openId = null;

function apiKey() {
  return localStorage.getItem("cd_key") || "";
}

function noteKey() {
  keyNote.textContent = apiKey()
    ? "Key is saved only in this browser. Open a match for the batting and bowling card."
    : "Scorecard ke liye cricketdata.org se free key yahan save karo. Key GitHub pe nahi jaati.";
}

keyForm.addEventListener("submit", (e) => {
  e.preventDefault();
  const value = keyInput.value.trim();
  if (value) localStorage.setItem("cd_key", value);
  else localStorage.removeItem("cd_key");
  keyInput.value = "";
  sessionStorage.removeItem("cd_current");
  noteKey();
});
noteKey();

function stateOf(event) {
  const s = (event.fullStatus && event.fullStatus.type && event.fullStatus.type.state) || event.status || "";
  if (s === "in") return "live";
  if (s === "post") return "finished";
  return "upcoming";
}

function normalize(payload) {
  const leagues = (((payload || {}).sports || [])[0] || {}).leagues || [];
  const out = [];
  for (const league of leagues) {
    for (const event of league.events || []) {
      const teams = (event.competitors || []).slice(0, 2).map((c) => ({
        name: c.displayName || c.name || "Team",
        score: (c.score || "").trim(),
        logo: c.logo || ""
      }));
      out.push({
        id: String(event.id || ""),
        name: event.name || event.shortName || "Match",
        title: event.title || "",
        series: league.name || "Series",
        seriesId: String(league.id || league.name || ""),
        format: (event.class && (event.class.generalClassCard || event.class.name)) || "Cricket",
        venue: event.location || "",
        date: event.date || "",
        state: stateOf(event),
        summary: (event.fullStatus && event.fullStatus.summary) || event.summary || "",
        detail: (event.fullStatus && event.fullStatus.longSummary) || event.description || "",
        teams
      });
    }
  }
  const rank = { live: 0, upcoming: 1, finished: 2 };
  out.sort((a, b) => rank[a.state] - rank[b.state] || String(a.date).localeCompare(String(b.date)));
  return out;
}

function esc(s) {
  return String(s == null ? "" : s)
    .replace(/&/g, "&" + "amp;")
    .replace(/</g, "&" + "lt;")
    .replace(/>/g, "&" + "gt;")
    .replace(/"/g, "&" + "quot;");
}

function pill(m) {
  const extra = m.summary ? " \u00b7 " + esc(m.summary) : "";
  if (m.state === "live") return "<span class=\"pill live\">LIVE" + extra + "</span>";
  if (m.state === "finished") return "<span class=\"pill done\">RESULT" + extra + "</span>";
  return "<span class=\"pill up\">UPCOMING" + extra + "</span>";
}

function teamRow(t) {
  const img = t.logo ? "<img alt=\"\" src=\"" + esc(t.logo) + "\">" : "";
  return "<div class=\"team\"><span>" + img + " " + esc(t.name) + "</span><span class=\"score\">" + esc(t.score || "\u2014") + "</span></div>";
}

function counts() {
  return {
    live: matches.filter((m) => m.state === "live").length,
    upcoming: matches.filter((m) => m.state === "upcoming").length,
    finished: matches.filter((m) => m.state === "finished").length
  };
}

function filtered() {
  const q = qEl.value.trim().toLowerCase();
  const series = seriesEl.value;
  return matches.filter((m) => {
    if (m.state !== tab) return false;
    if (series !== "all" && m.seriesId !== series) return false;
    if (!q) return true;
    return (m.name + " " + m.series + " " + m.venue + " " + m.teams.map((t) => t.name).join(" ")).toLowerCase().includes(q);
  });
}

function renderTabs() {
  const c = counts();
  const items = [["live", "Live", c.live], ["upcoming", "Upcoming", c.upcoming], ["finished", "Finished", c.finished]];
  tabsEl.innerHTML = items.map(([id, label, n]) =>
    "<button type=\"button\" class=\"tab" + (tab === id ? " on" : "") + "\" data-tab=\"" + id + "\">" + label + " (" + n + ")</button>"
  ).join("");
}

function renderSeries() {
  const prev = seriesEl.value;
  const map = new Map();
  matches.forEach((m) => map.set(m.seriesId, m.series));
  seriesEl.innerHTML = "<option value=\"all\">All series</option>" +
    [...map.entries()].map(([id, name]) => "<option value=\"" + esc(id) + "\">" + esc(name) + "</option>").join("");
  if ([...map.keys()].includes(prev)) seriesEl.value = prev;
}

function renderList() {
  const rows = filtered();
  if (!rows.length) {
    listEl.innerHTML = "<p class=\"empty\">Is filter mein koi match nahi.</p>";
    return;
  }
  listEl.innerHTML = rows.map((m) =>
    "<button class=\"card\" type=\"button\" data-id=\"" + esc(m.id) + "\">" +
      "<div class=\"row\"><span class=\"series\">" + esc(m.series) + "</span>" + pill(m) + "</div>" +
      "<div class=\"meta\">" + esc(m.format) + (m.title ? " \u00b7 " + esc(m.title) : "") + "</div>" +
      "<div class=\"teams\">" + m.teams.map(teamRow).join("") + "</div>" +
      "<p class=\"note\">" + esc(m.detail || m.summary || "") + "</p>" +
      "<p class=\"meta\">" + esc(m.venue) + "</p></button>"
  ).join("");
}

function person(value) {
  if (!value) return "";
  if (typeof value === "string") return value;
  return value.name || "";
}

function inningsHtml(data) {
  const inns = data.scorecard || [];
  if (!inns.length) {
    const line = (data.score || []).map((s) => (s.inning || "") + " " + s.r + "/" + s.w + " (" + s.o + ")").join(" \u00b7 ");
    return line ? "<p class=\"note\">" + esc(line) + "</p>" : "<p class=\"meta\">Scorecard abhi empty hai.</p>";
  }
  return inns.map((inn) => {
    const bat = (inn.batting || []).map((b) =>
      "<tr><td>" + esc(person(b.batsman) || b.name) + "</td><td>" + esc(b["dismissal-text"] || b.dismissal || "") +
      "</td><td>" + esc(b.r) + "</td><td>" + esc(b.b) + "</td><td>" + esc(b["4s"]) + "</td><td>" + esc(b["6s"]) + "</td><td>" + esc(b.sr) + "</td></tr>"
    ).join("");
    const bowl = (inn.bowling || []).map((b) =>
      "<tr><td>" + esc(person(b.bowler) || b.name) + "</td><td>" + esc(b.o) + "</td><td>" + esc(b.m) +
      "</td><td>" + esc(b.r) + "</td><td>" + esc(b.w) + "</td><td>" + esc(b.eco) + "</td></tr>"
    ).join("");
    return "<h2>" + esc(inn.inning || "Innings") + "</h2>" +
      (bat ? "<table><thead><tr><th>Batter</th><th></th><th>R</th><th>B</th><th>4</th><th>6</th><th>SR</th></tr></thead><tbody>" + bat + "</tbody></table>" : "") +
      (bowl ? "<table><thead><tr><th>Bowler</th><th>O</th><th>M</th><th>R</th><th>W</th><th>Eco</th></tr></thead><tbody>" + bowl + "</tbody></table>" : "");
  }).join("");
}

async function cdCurrent() {
  const key = apiKey();
  if (!key) return [];
  const raw = sessionStorage.getItem("cd_current");
  if (raw) {
    const parsed = JSON.parse(raw);
    if (Date.now() - parsed.at < 10 * 60 * 1000) return parsed.data;
  }
  const res = await fetch(CD + "/currentMatches?apikey=" + encodeURIComponent(key) + "&offset=0");
  const json = await res.json();
  if (json.status && json.status !== "success") throw new Error(json.status);
  const data = json.data || [];
  sessionStorage.setItem("cd_current", JSON.stringify({ at: Date.now(), data }));
  return data;
}

function findCd(match, list) {
  const bits = match.teams.map((t) => t.name.toLowerCase().split(/\s+/)[0]).filter((w) => w.length > 2);
  return list.find((item) => {
    const blob = ((item.name || "") + " " + (item.teams || []).join(" ")).toLowerCase();
    return bits.length > 0 && bits.every((bit) => blob.includes(bit));
  });
}

async function loadCard(match) {
  const box = document.getElementById("cardbox");
  if (!box || openId !== match.id) return;
  if (!apiKey()) {
    box.innerHTML = "<p class=\"meta\">Batting/bowling card ke liye upar CricketData key save karo.</p>";
    return;
  }
  box.innerHTML = "<p class=\"meta\">Scorecard load ho raha hai\u2026</p>";
  try {
    const list = await cdCurrent();
    if (openId !== match.id) return;
    const hit = findCd(match, list);
    if (!hit) {
      box.innerHTML = "<p class=\"meta\">CricketData ke current matches mein yeh game nahi mila. Free plan sirf recent/current matches deta hai.</p>";
      return;
    }
    const cacheId = "cd_card_" + hit.id;
    let data = null;
    const saved = sessionStorage.getItem(cacheId);
    if (saved) data = JSON.parse(saved);
    if (!data) {
      const res = await fetch(CD + "/match_scorecard?apikey=" + encodeURIComponent(apiKey()) + "&id=" + encodeURIComponent(hit.id));
      const json = await res.json();
      if (json.status && json.status !== "success") throw new Error(json.status);
      data = json.data || {};
      sessionStorage.setItem(cacheId, JSON.stringify(data));
    }
    if (openId !== match.id) return;
    box.innerHTML = "<p class=\"meta\">" + esc(data.status || data.name || "") + "</p>" + inningsHtml(data);
  } catch (err) {
    box.innerHTML = "<p class=\"note\">" + esc(err.message || "CricketData failed") + "</p>";
  }
}

function renderDetail(m) {
  detailEl.hidden = false;
  listEl.hidden = true;
  document.querySelectorAll(".controls").forEach((el) => { el.hidden = el.id !== "keyform"; });
  tabsEl.hidden = true;
  detailEl.innerHTML =
    "<button class=\"back\" id=\"back\" type=\"button\">\u2190 All matches</button>" +
    "<article class=\"card\" style=\"cursor:default;margin-top:12px\">" +
      "<div class=\"series\">" + esc(m.series) + "</div>" +
      "<h1 style=\"margin:6px 0 0;font-size:28px\">" + esc(m.name) + "</h1>" +
      "<p class=\"meta\">" + esc(m.format) + (m.venue ? " \u00b7 " + esc(m.venue) : "") + "</p>" +
      "<div class=\"teams\">" + m.teams.map(teamRow).join("") + "</div>" +
      "<p class=\"note\">" + esc(m.detail || m.summary) + "</p>" +
      "<p class=\"meta\">" + (m.date ? esc(new Date(m.date).toLocaleString("en-IN")) : "") + "</p>" +
      "<div id=\"cardbox\"></div>" +
    "</article>";
  loadCard(m);
}

function showList() {
  openId = null;
  detailEl.hidden = true;
  listEl.hidden = false;
  document.querySelectorAll(".controls").forEach((el) => { el.hidden = false; });
  tabsEl.hidden = false;
  renderList();
}

async function load() {
  try {
    const res = await fetch(FEED);
    if (!res.ok) throw new Error("Feed " + res.status);
    matches = normalize(await res.json());
    stamp.textContent = "Updated " + new Date().toLocaleTimeString("en-IN", { hour: "2-digit", minute: "2-digit" });
    if (openId && document.getElementById("cardbox")) return;
    renderSeries();
    renderTabs();
    if (openId) {
      const found = matches.find((m) => m.id === openId);
      if (found) renderDetail(found);
      else showList();
    } else renderList();
  } catch (err) {
    if (!openId) listEl.innerHTML = "<p class=\"empty\">" + esc(err.message || "Scores load nahi hue") + "</p>";
  }
}

tabsEl.addEventListener("click", (e) => {
  const btn = e.target.closest("button");
  if (!btn) return;
  tab = btn.dataset.tab;
  renderTabs();
  renderList();
});
listEl.addEventListener("click", (e) => {
  const card = e.target.closest("[data-id]");
  if (!card) return;
  openId = card.dataset.id;
  const found = matches.find((m) => m.id === openId);
  if (found) renderDetail(found);
});
detailEl.addEventListener("click", (e) => {
  if (e.target.id === "back") showList();
});
qEl.addEventListener("input", renderList);
seriesEl.addEventListener("change", renderList);
load();
setInterval(load, 20000);
