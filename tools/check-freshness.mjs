// Daily freshness check for shorelist.net (runs after the events refresh in .github/workflows/refresh-events.yml).
// It never edits the site. It reports what is stale or unverifiable so a broken feed cannot silently leave old data live:
//   - events-data.json not refreshed for today (Wilmington time)
//   - a calendar feed that used to work and has failed for 2+ days (its old entries are being kept)
//   - the live site serving an older events-data.json than the repo (deploy problem)
//   - a curated event in the next 45 days whose official source page now returns 404 or 410
// Usage: node tools/check-freshness.mjs [--live] [--links] [--out file.md]
// Writes a Markdown report (stdout, --out, $GITHUB_STEP_SUMMARY) and alert=true|false to $GITHUB_OUTPUT. Always exits 0.
import { readFileSync, writeFileSync, appendFileSync, existsSync } from 'node:fs';
import { etDate } from './refresh-core.mjs';

const DAY = 864e5;
const daysBetween = (a, b) => Math.round((Date.parse(b + 'T00:00:00Z') - Date.parse(a + 'T00:00:00Z')) / DAY);
const addDays = (d, n) => new Date(Date.parse(d + 'T00:00:00Z') + n * DAY).toISOString().slice(0, 10);

// Pure: decide alerts and notes from data already loaded. live = { updated } | { error } | null; links = [{ url, status, titles }].
// etHour: current hour in Wilmington. A run before noon may simply not have refreshed yet, so one missed day only alerts after noon.
export function assess({ data, health, cfg, today, etHour = 23, live = null, links = [] }) {
  const alerts = [], notes = [];
  const upd = data.updated || '';
  const lag = upd ? daysBetween(upd, today) : 99;
  if (lag >= 2 || (lag >= 1 && etHour >= 12)) alerts.push(`Events data was last refreshed on ${upd || 'an unknown date'}; today is ${today}. The daily refresh did not run or did not commit.`);
  else if (lag >= 1) notes.push(`Events data is from ${upd}; today's refresh has not landed yet. Will alert if it is still missing after noon.`);
  for (const f of cfg.feeds) {
    if (f.enabled === false) continue;
    const h = (health.sources || {})[f.id];
    if (!h) { notes.push(`${f.name}: no health record yet.`); continue; }
    if (h.ok) continue;
    const last = h.lastSuccess ? etDate(new Date(h.lastSuccess)) : null;
    if (!last) notes.push(`${f.name}: has never loaded (${h.error || 'unknown error'}). Known gap; its events are not on the site.`);
    else if (daysBetween(last, today) >= 2) alerts.push(`${f.name}: failing since ${last} (${h.error || 'unknown error'}). Its last good entries are still showing and may be out of date.`);
    else notes.push(`${f.name}: failed today (${h.error || 'unknown error'}); last good load ${last}. Will alert if it is still failing in 2 days.`);
  }
  if (live) {
    if (live.error) notes.push(`Could not read the live events data (${live.error}).`);
    else if (live.updated && upd && daysBetween(live.updated, upd) >= 1 && daysBetween(live.updated, today) >= 2) alerts.push(`The live site still serves events data from ${live.updated} while the repo has ${upd}. The deploy may be failing.`);
    else if (live.updated && upd && live.updated < upd) notes.push(`The live site shows events data from ${live.updated}; the ${upd} update is still deploying.`);
  }
  for (const l of links) {
    if (l.status === 404 || l.status === 410) alerts.push(`Official page for ${l.titles.join(', ')} returns ${l.status}: ${l.url}. Check whether the event is cancelled or moved before it stays listed.`);
  }
  const week = (data.events || []).filter((e) => e.end >= today && e.start <= addDays(today, 7)).length;
  if (!week) alerts.push('No confirmed events in the next 7 days. The events page will show an empty week.');
  return { alerts, notes, week, total: (data.events || []).length };
}

export function report({ alerts, notes, week, total }, today) {
  const lines = [`## ShoreList freshness check, ${today} (Wilmington time)`, '', `${total} upcoming events listed, ${week} in the next 7 days.`, ''];
  lines.push(alerts.length ? '### Needs attention' : '### All clear', '');
  alerts.forEach((a) => lines.push('- ' + a));
  if (!alerts.length) lines.push('- Events refreshed today, no working feed has been failing for 2 days, and nothing checked is out of date.');
  if (notes.length) { lines.push('', '### Notes'); notes.forEach((n) => lines.push('- ' + n)); }
  lines.push('', 'This check never edits the site. Events that cannot be confirmed on an official page are flagged here, not guessed.');
  return lines.join('\n') + '\n';
}

const UA = 'ShoreListFreshnessCheck/1.0 (+https://shorelist.net/how-we-verify)';
async function get(url, timeout = 15000) {
  const r = await fetch(url, { headers: { 'User-Agent': UA, Accept: 'text/html,application/json;q=0.9,*/*;q=0.5' }, redirect: 'follow', signal: AbortSignal.timeout(timeout) });
  return r;
}

async function main() {
  const args = process.argv.slice(2), has = (f) => args.includes(f), outIdx = args.indexOf('--out');
  const today = etDate(new Date());
  const data = JSON.parse(readFileSync('events-data.json', 'utf8'));
  const health = existsSync('tools/feed-health.json') ? JSON.parse(readFileSync('tools/feed-health.json', 'utf8')) : { sources: {} };
  const cfg = JSON.parse(readFileSync('tools/event-sources.json', 'utf8'));
  let live = null;
  if (has('--live')) {
    try {
      const r = await get('https://shorelist.net/events-data.json?fresh=' + Date.now());
      live = r.ok ? { updated: (await r.json()).updated } : { error: 'HTTP ' + r.status };
    } catch (e) { live = { error: String(e.message || e).slice(0, 120) }; }
  }
  const links = [];
  if (has('--links')) {
    const byUrl = new Map();
    for (const e of data.events) {
      if (e.source !== 'curated' || e.end < today || e.start > addDays(today, 45)) continue;
      const u = e.verified || e.url;
      if (!/^https:\/\//.test(u || '')) continue;
      if (!byUrl.has(u)) byUrl.set(u, []);
      byUrl.get(u).push(e.title);
    }
    for (const [url, titles] of byUrl) {
      let status = 0;
      try { status = (await get(url)).status; } catch { status = 0; }
      links.push({ url, status, titles: [...new Set(titles)] });
    }
  }
  const etHour = +new Intl.DateTimeFormat('en-US', { timeZone: 'America/New_York', hour: 'numeric', hourCycle: 'h23' }).format(new Date());
  const res = assess({ data, health, cfg, today, etHour, live, links });
  const unreachable = links.filter((l) => l.status === 0 || l.status >= 500).length;
  if (unreachable) res.notes.push(`${unreachable} official event page(s) could not be reached today (timeouts or server errors); not treated as removed.`);
  const md = report(res, today);
  process.stdout.write(md);
  if (outIdx > -1 && args[outIdx + 1]) writeFileSync(args[outIdx + 1], md);
  if (process.env.GITHUB_STEP_SUMMARY) appendFileSync(process.env.GITHUB_STEP_SUMMARY, md);
  if (process.env.GITHUB_OUTPUT) appendFileSync(process.env.GITHUB_OUTPUT, `alert=${res.alerts.length ? 'true' : 'false'}\n`);
}

if (import.meta.url === `file://${process.argv[1]}`) main().catch((e) => {
  const md = `## ShoreList freshness check could not run\n\n- ${String(e.message || e).slice(0, 200)}\n`;
  console.log(md);
  const outIdx = process.argv.indexOf('--out');
  if (outIdx > -1 && process.argv[outIdx + 1]) writeFileSync(process.argv[outIdx + 1], md);
  if (process.env.GITHUB_OUTPUT) appendFileSync(process.env.GITHUB_OUTPUT, 'alert=true\n');
});
