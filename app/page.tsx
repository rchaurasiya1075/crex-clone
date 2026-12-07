"use client";

import { useState } from "react";

// Temporary mock data - later replace with real API / scraper
const mockMatches = {
  live: [
    {
      id: "1",
      series: "BAN vs SA 2026",
      match: "3rd ODI",
      team1: "South Africa",
      team2: "Bangladesh",
      score1: "287/6",
      overs1: "48.2",
      score2: "145/4",
      overs2: "32.1",
      status: "BAN need 143 runs in 107 balls",
      venue: "Centurion",
    },
    {
      id: "2",
      series: "ILT20 2026",
      match: "22nd T20",
      team1: "Gulf Giants",
      team2: "MI Emirates",
      score1: "168/7",
      overs1: "20.0",
      score2: "92/3",
      overs2: "12.4",
      status: "MIE need 77 runs in 44 balls",
      venue: "Dubai",
    },
  ],
  upcoming: [
    {
      id: "3",
      series: "ENG-A vs SA-A 2026",
      match: "3rd One Day",
      team1: "England A",
      team2: "South Africa A",
      time: "Starting in 03h 17m",
      venue: "Cape Town",
    },
    {
      id: "4",
      series: "Super 90 2026",
      match: "8th Match",
      team1: "Eldoret Tigers",
      team2: "Delhi Royals",
      time: "Starting in 17m",
      venue: "Nairobi",
    },
  ],
  finished: [
    {
      id: "5",
      series: "ILT20 2026",
      match: "21st T20",
      team1: "DC",
      team2: "DV",
      score1: "154/6",
      overs1: "20.0",
      score2: "150/8",
      overs2: "20.0",
      result: "DC won by 4 runs",
    },
    {
      id: "6",
      series: "SMAT Elite T20 2026",
      match: "Final",
      team1: "ANDR",
      team2: "BRD",
      score1: "150",
      overs1: "20.0",
      score2: "154/3",
      overs2: "17.0",
      result: "BRD won by 7 wickets",
    },
  ],
};

type Tab = "live" | "upcoming" | "finished";

export default function Home() {
  const [activeTab, setActiveTab] = useState<Tab>("live");

  const tabs: { key: Tab; label: string; count: number }[] = [
    { key: "live", label: "Live", count: mockMatches.live.length },
    { key: "upcoming", label: "Upcoming", count: mockMatches.upcoming.length },
    { key: "finished", label: "Finished", count: mockMatches.finished.length },
  ];

  return (
    <div className="min-h-screen">
      {/* Header */}
      <header className="sticky top-0 z-50 bg-crex-dark/95 backdrop-blur border-b border-slate-700">
        <div className="max-w-5xl mx-auto px-4 py-3 flex items-center justify-between">
          <div className="flex items-center gap-2">
            <div className="w-8 h-8 rounded-full bg-crex-green flex items-center justify-center font-bold text-sm">
              C
            </div>
            <h1 className="text-xl font-bold tracking-tight">
              Crex<span className="text-crex-green">Clone</span>
            </h1>
          </div>
          <div className="text-xs text-slate-400">Live Cricket Scores</div>
        </div>
      </header>

      {/* Tabs */}
      <div className="max-w-5xl mx-auto px-4 pt-4">
        <div className="flex gap-2 border-b border-slate-700 pb-2 overflow-x-auto">
          {tabs.map((tab) => (
            <button
              key={tab.key}
              onClick={() => setActiveTab(tab.key)}
              className={`px-4 py-2 rounded-full text-sm font-medium whitespace-nowrap transition ${
                activeTab === tab.key
                  ? "bg-crex-green text-white"
                  : "bg-slate-800 text-slate-300 hover:bg-slate-700"
              }`}
            >
              {tab.label}
              <span className="ml-1.5 opacity-80">({tab.count})</span>
            </button>
          ))}
        </div>
      </div>

      {/* Matches List */}
      <main className="max-w-5xl mx-auto px-4 py-4 space-y-3">
        {activeTab === "live" &&
          mockMatches.live.map((m) => (
            <div
              key={m.id}
              className="bg-crex-card rounded-xl p-4 border border-slate-700 hover:border-crex-green/50 transition cursor-pointer"
            >
              <div className="flex justify-between items-start mb-2">
                <div>
                  <span className="text-xs text-crex-green font-medium">{m.series}</span>
                  <span className="text-xs text-slate-400 ml-2">{m.match}</span>
                </div>
                <span className="text-[10px] bg-red-500/20 text-red-400 px-2 py-0.5 rounded-full animate-pulse">
                  LIVE
                </span>
              </div>

              <div className="grid grid-cols-2 gap-4 my-3">
                <div>
                  <div className="font-semibold">{m.team1}</div>
                  <div className="text-lg font-bold text-crex-green">
                    {m.score1} <span className="text-sm text-slate-400 font-normal">({m.overs1})</span>
                  </div>
                </div>
                <div className="text-right">
                  <div className="font-semibold">{m.team2}</div>
                  <div className="text-lg font-bold">
                    {m.score2} <span className="text-sm text-slate-400 font-normal">({m.overs2})</span>
                  </div>
                </div>
              </div>

              <div className="text-sm text-amber-400/90 mt-2">{m.status}</div>
              <div className="text-xs text-slate-500 mt-1">{m.venue}</div>
            </div>
          ))}

        {activeTab === "upcoming" &&
          mockMatches.upcoming.map((m) => (
            <div
              key={m.id}
              className="bg-crex-card rounded-xl p-4 border border-slate-700 hover:border-crex-green/50 transition cursor-pointer"
            >
              <div className="flex justify-between items-start mb-2">
                <div>
                  <span className="text-xs text-crex-green font-medium">{m.series}</span>
                  <span className="text-xs text-slate-400 ml-2">{m.match}</span>
                </div>
                <span className="text-[10px] bg-blue-500/20 text-blue-400 px-2 py-0.5 rounded-full">
                  UPCOMING
                </span>
              </div>

              <div className="flex justify-between items-center my-3">
                <div className="font-semibold">{m.team1}</div>
                <div className="text-slate-500 text-sm">vs</div>
                <div className="font-semibold text-right">{m.team2}</div>
              </div>

              <div className="text-sm text-crex-green font-medium">{m.time}</div>
              <div className="text-xs text-slate-500 mt-1">{m.venue}</div>
            </div>
          ))}

        {activeTab === "finished" &&
          mockMatches.finished.map((m) => (
            <div
              key={m.id}
              className="bg-crex-card rounded-xl p-4 border border-slate-700 hover:border-crex-green/50 transition cursor-pointer"
            >
              <div className="flex justify-between items-start mb-2">
                <div>
                  <span className="text-xs text-crex-green font-medium">{m.series}</span>
                  <span className="text-xs text-slate-400 ml-2">{m.match}</span>
                </div>
                <span className="text-[10px] bg-slate-600 text-slate-300 px-2 py-0.5 rounded-full">
                  RESULT
                </span>
              </div>

              <div className="grid grid-cols-2 gap-4 my-3">
                <div>
                  <div className="font-semibold">{m.team1}</div>
                  <div className="text-lg font-bold">
                    {m.score1} <span className="text-sm text-slate-400 font-normal">({m.overs1})</span>
                  </div>
                </div>
                <div className="text-right">
                  <div className="font-semibold">{m.team2}</div>
                  <div className="text-lg font-bold">
                    {m.score2} <span className="text-sm text-slate-400 font-normal">({m.overs2})</span>
                  </div>
                </div>
              </div>

              <div className="text-sm text-crex-green mt-2">{m.result}</div>
            </div>
          ))}
      </main>

      <footer className="text-center text-xs text-slate-600 py-8">
        Crex Clone • Demo with mock data • Real data integration coming next
      </footer>
    </div>
  );
}
