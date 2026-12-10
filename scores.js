const FEED = "https://site.web.api.espn.com/apis/v2/scoreboard/header?sport=cricket&region=in&lang=en";
const tabsEl = document.getElementById("tabs");
const listEl = document.getElementById("list");
const detailEl = document.getElementById("detail");
const seriesEl = document.getElementById("series");
const qEl = document.getElementById("q");
const stamp = document.getElementById("stamp");
let matches = [];
let tab = "live";
let openId = null;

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
  return String(s)
    .replace(/&/g, "&" + "amp;")
    .replace(/</g, "&" + "lt;")
    .replace(/>/g, "&" + "gt;")
    .replace(/"/g, "&" + "quot;");
}

function pill(m) {
  const extra = m.summary ? " · " + esc(m.summary) : "";
  if (m.state === "live") return "<span class=\"pill live\">LIVE" + extra + "</span>";
  if (m.state === "finished") return "<span class=\"pill done\">RESULT" + extra + "</span>";
  return "<span class=\"pill up\">UPCOMING" + extra + "</span>";
}

function teamRow(t) {
  const img = t.logo ? "<img alt=\"\" src=\"" + esc(t.logo) + "\">" : "";
  return "<div class=\"team\"><span>" + img + " " + esc(t.name) + "</span><span class=\"score\">" + esc(t.score || "—") + "</span></div>";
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
      "<div class=\"meta\">" + esc(m.format) + (m.title ? " · " + esc(m.title) : "") + "</div>" +
      "<div class=\"teams\">" + m.teams.map(teamRow).join("") + "</div>" +
      "<p class=\"note\">" + esc(m.detail || m.summary || "") + "</p>" +
      "<p class=\"meta\">" + esc(m.venue) + "</p></button>"
  ).join("");
}

function renderDetail(m) {
  detailEl.hidden = false;
  listEl.hidden = true;
  document.querySelector(".controls").hidden = true;
  tabsEl.hidden = true;
  detailEl.innerHTML =
    "<button class=\"back\" id=\"back\" type=\"button\">← All matches</button>" +
    "<article class=\"card\" style=\"cursor:default;margin-top:12px\">" +
      "<div class=\"series\">" + esc(m.series) + "</div>" +
      "<h1 style=\"margin:6px 0 0;font-size:28px\">" + esc(m.name) + "</h1>" +
      "<p class=\"meta\">" + esc(m.format) + (m.venue ? " · " + esc(m.venue) : "") + "</p>" +
      "<div class=\"teams\">" + m.teams.map(teamRow).join("") + "</div>" +
      "<p class=\"note\">" + esc(m.detail || m.summary) + "</p>" +
      "<p class=\"meta\">" + (m.date ? esc(new Date(m.date).toLocaleString("en-IN")) : "") + "</p>" +
    "</article>";
}

function showList() {
  openId = null;
  detailEl.hidden = true;
  listEl.hidden = false;
  document.querySelector(".controls").hidden = false;
  tabsEl.hidden = false;
  renderList();
}

async function load() {
  try {
    const res = await fetch(FEED);
    if (!res.ok) throw new Error("Feed " + res.status);
    matches = normalize(await res.json());
    stamp.textContent = "Updated " + new Date().toLocaleTimeString("en-IN", { hour: "2-digit", minute: "2-digit" });
    renderSeries();
    renderTabs();
    if (openId) {
      const found = matches.find((m) => m.id === openId);
      if (found) renderDetail(found);
      else showList();
    } else renderList();
  } catch (err) {
    listEl.innerHTML = "<p class=\"empty\">" + esc(err.message || "Scores load nahi hue") + "</p>";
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
