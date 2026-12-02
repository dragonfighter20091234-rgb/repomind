"use client";

import { FormEvent, useState } from "react";

type Analysis = {
  repository: { name: string; owner: string; description: string; url: string; stars: number; forks: number; open_issues: number; default_branch: string; updated_at: string };
  summary: string;
  summary_source: "llm" | "heuristic";
  languages: Record<string, number>;
  files: string[];
  stack: string[];
  insights: { title: string; detail: string; tone: "good" | "note" }[];
};

const examples = ["vercel/next.js", "fastapi/fastapi", "shadcn-ui/ui"];
const formatNumber = (value: number) => new Intl.NumberFormat("en", { notation: value > 9999 ? "compact" : "standard" }).format(value);

export default function Home() {
  const [repository, setRepository] = useState("vercel/next.js");
  const [analysis, setAnalysis] = useState<Analysis | null>(null);
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);

  async function analyze(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setLoading(true); setError(""); setAnalysis(null);
    try {
      const response = await fetch("/api/analyze", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ repository }) });
      const payload = await response.json();
      if (!response.ok) throw new Error(payload.detail || "Analysis could not be completed.");
      setAnalysis(payload);
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : "Could not reach the analysis service. Check that FastAPI is running.");
    } finally { setLoading(false); }
  }

  const totalBytes = analysis ? Object.values(analysis.languages).reduce((sum, value) => sum + value, 0) : 0;

  return (
    <main className="shell">
      <header className="topbar">
        <a className="brand" href="#top" aria-label="RepoMind home"><span className="brand-mark">R</span><span>repo<span className="brand-light">mind</span></span></a>
        <nav className="toplinks" aria-label="Main navigation"><a href="#analysis">Workspace</a><a href="https://github.com/dragonfighter20091234-rgb/repomind" target="_blank" rel="noreferrer">GitHub ↗</a><span className="status-pill"><i /> PUBLIC API</span></nav>
      </header>

      <section className="hero" id="top">
        <div className="hero-copy"><div className="eyebrow"><span className="eyebrow-line" /> REPOSITORY INTELLIGENCE <span className="eyebrow-line" /></div>
          <h1>Understand any<br /><em>codebase</em> at a glance.</h1>
          <p>Map the structure, spot the stack, and turn a GitHub repository into a clear starting point for your next decision.</p>
        </div>
        <div className="hero-note"><span>01 / DISCOVER</span><p>From repo URL<br />to useful context.</p><div className="orbit">⌘</div></div>
      </section>

      <section className="search-panel" aria-label="Repository search">
        <div className="search-label"><span className="tiny-dot" /> ANALYZE A PUBLIC REPOSITORY</div>
        <form onSubmit={analyze} className="search-form">
          <span className="github-glyph" aria-hidden="true">⌘</span>
          <label className="sr-only" htmlFor="repo-input">GitHub repository in owner/name format</label>
          <input id="repo-input" autoComplete="off" spellCheck="false" value={repository} onChange={(event) => setRepository(event.target.value)} placeholder="owner / repository" />
          <button type="submit" disabled={loading || !repository.trim()}>{loading ? <><span className="spinner" /> Mapping</> : <>Map repository <span aria-hidden="true">↗</span></>}</button>
        </form>
        <div className="examples"><span>TRY AN EXAMPLE</span>{examples.map((example) => <button key={example} onClick={() => setRepository(example)} type="button">{example}</button>)}</div>
        {error && <p className="error-banner" role="alert">{error}</p>}
      </section>

      <section className="workspace" id="analysis" aria-live="polite">
        <div className="section-heading"><div><span className="section-kicker">YOUR WORKSPACE</span><h2>{analysis ? analysis.repository.name : "A clearer view of the code"}</h2></div><span className="section-index">{analysis ? `${analysis.repository.owner} / ${analysis.repository.default_branch}` : "WAITING FOR A REPOSITORY"}</span></div>
        {analysis ? <>
          <div className="overview-grid">
            <article className="card summary-card"><div className="card-head"><span>01 / REPOSITORY BRIEF</span><a href={analysis.repository.url} target="_blank" rel="noreferrer">Open on GitHub ↗</a></div><p className="repo-description">{analysis.repository.description || "No description provided by the repository owner."}</p><p className="summary-text">{analysis.summary}</p><div className="summary-foot"><span className="source-tag">{analysis.summary_source === "llm" ? "AI SUMMARY" : "STRUCTURE SUMMARY"}</span><span>Updated {new Date(analysis.repository.updated_at).toLocaleDateString()}</span></div></article>
            <article className="card metrics-card"><div className="card-head"><span>02 / REPOSITORY PULSE</span><span className="pulse-dot">● LIVE</span></div><div className="metric-row"><div><strong>{formatNumber(analysis.repository.stars)}</strong><span>STARS</span></div><div><strong>{formatNumber(analysis.repository.forks)}</strong><span>FORKS</span></div><div><strong>{formatNumber(analysis.repository.open_issues)}</strong><span>OPEN ISSUES</span></div></div><div className="metric-caption">Signals from the GitHub repository API</div></article>
          </div>
          <div className="detail-grid">
            <article className="card language-card"><div className="card-head"><span>03 / LANGUAGE MIX</span><span>{analysis.stack.length} STACK SIGNALS</span></div><div className="language-list">{Object.entries(analysis.languages).slice(0, 6).map(([name, bytes], index) => <div className="language-item" key={name}><div className="language-label"><span className={`language-dot dot-${index % 5}`} />{name}<span>{totalBytes ? `${Math.round(bytes / totalBytes * 100)}%` : "0%"}</span></div><div className="bar-track"><div className={`bar-fill fill-${index % 5}`} style={{ width: `${totalBytes ? Math.max(2, bytes / totalBytes * 100) : 0}%` }} /></div></div>)}</div><div className="stack-tags">{analysis.stack.map((item) => <span key={item}>{item}</span>)}</div></article>
            <article className="card tree-card"><div className="card-head"><span>04 / FILE MAP</span><span>{analysis.files.length} KEY PATHS</span></div><div className="file-list">{analysis.files.slice(0, 9).map((path) => <div className="file-row" key={path}><span className="file-icon">{path.includes("/") ? "↳" : "◇"}</span><code>{path}</code></div>)}</div></article>
            <article className="card insight-card"><div className="card-head"><span>05 / CODEBASE NOTES</span><span>HEURISTIC REVIEW</span></div><div className="insight-list">{analysis.insights.map((insight) => <div className="insight-row" key={insight.title}><span className={`insight-mark ${insight.tone}`}>{insight.tone === "good" ? "✓" : "↗"}</span><div><strong>{insight.title}</strong><p>{insight.detail}</p></div></div>)}</div><p className="disclaimer">Signals are based on public repository metadata and file names, not a security audit.</p></article>
          </div>
        </> : <div className="empty-workspace"><div className="empty-graphic"><div className="empty-orbit orbit-one" /><div className="empty-orbit orbit-two" /><span>R</span></div><div><h3>Good context changes everything.</h3><p>Enter a public repository above to see its languages, structure, practical notes, and a concise codebase brief.</p><div className="empty-chips"><span>STACK MAP</span><span>STRUCTURE</span><span>AI BRIEF</span></div></div><span className="empty-count">01 — 05<br />SIGNALS</span></div>}
      </section>
      <footer className="footer"><span>REPOMIND <span className="footer-light">/ PUBLIC REPOSITORY ANALYSIS</span></span><span>Built to make unfamiliar code feel navigable.</span></footer>
    </main>
  );
}
