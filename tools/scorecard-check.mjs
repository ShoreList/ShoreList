// Scorecard presence check. Run: node tools/scorecard-check.mjs
// Fails if the standing scorecard or the RJ hold list is missing a required heading.
import fs from 'node:fs';

const fails = [];
const scorecard = fs.readFileSync('docs/command-center/SCORECARD.md', 'utf8');
const needs = fs.readFileSync('docs/command-center/needs-rj.md', 'utf8');
for (const heading of [
  '## Current scores',
  '## 1. Speed',
  '## 2. Accessibility and best practices',
  '## 3. SEO',
  '## 4. AI search',
  '## 5. Navigation',
  '## 6. Design and brand',
  '## 7. Sales',
  '## 8. Engagement',
]) {
  if (!scorecard.includes(heading)) fails.push('SCORECARD.md missing ' + heading);
}
if (!/98 or higher/.test(scorecard)) fails.push('SCORECARD.md does not state the 98 target');
if (!needs.includes('## Needs RJ') && !needs.startsWith('# Needs RJ')) fails.push('needs-rj.md missing title');
if (/[—–]/.test(scorecard) || /[—–]/.test(needs)) fails.push('scorecard docs use a dash character the copy rule bans');
if (fails.length) {
  console.error(fails.join('\n'));
  process.exit(1);
}
console.log('scorecard ok');
