// Production build: dist/ holds exactly what a server publishes.
// Gates: no pictographic character in the interface, no third-party request,
// no reference to a file that is not in the tree.
import { promises as fs } from 'node:fs';
import path from 'node:path';
import { execFileSync } from 'node:child_process';

const root = process.cwd();
const dist = path.join(root, 'dist');
const PAGES = ['index.html'];
const ASSETS = ['style.css'];
const PICTOGRAPH = /[\u{1F000}-\u{1FAFF}\u{2600}-\u{27BF}\u{2B00}-\u{2BFF}\u{FE0F}]/gu;
const REMOTE = /\b(?:src|href)\s*=\s*["'](https?:\/\/[^"']+)["']/gi;

const problems = [];
const texts = {};
for (const file of [...PAGES, ...ASSETS]) {
  texts[file] = await fs.readFile(path.join(root, file), 'utf8');
  const lines = texts[file].split('\n');
  lines.forEach((line, index) => {
    const hits = line.match(PICTOGRAPH);
    if (hits) problems.push(`${file}:${index + 1} uses ${[...new Set(hits)].join(' ')}`);
  });
  for (const match of texts[file].match(REMOTE) ?? []) {
    problems.push(`${file} requests a third party: ${match}`);
  }
}
const html = texts['index.html'];
for (const match of html.matchAll(/\b(?:src|href)\s*=\s*["']([^"']+)["']/gi)) {
  const value = match[1];
  if (/^(https?:|data:|mailto:|#|\/\/)/i.test(value)) continue;
  const clean = value.split('?')[0].split('#')[0];
  if (!clean) continue;
  try {
    await fs.access(path.join(root, clean));
  } catch {
    problems.push(`index.html refers to ${clean}, which does not exist`);
  }
}
// A link to #section is a link to an id, and an id that no element carries is
// a nav item that goes nowhere, which is the same broken reference as a file.
const ids = new Set([...html.matchAll(/\bid\s*=\s*["']([^"']+)["']/gi)].map((match) => match[1]));
for (const match of html.matchAll(/\bhref\s*=\s*["']#([^"']+)["']/gi)) {
  if (!ids.has(match[1])) problems.push(`index.html links to #${match[1]}, which no element carries`);
}
if (problems.length) {
  for (const problem of problems) console.error(`build: ${problem}`);
  console.error('build: the publish gates refused this build');
  process.exit(1);
}

let commit = 'unknown';
try {
  commit = execFileSync('git', ['rev-parse', '--short', 'HEAD'], { cwd: root, encoding: 'utf8' }).trim();
} catch { /* not a git checkout */ }

await fs.rm(dist, { recursive: true, force: true });
await fs.mkdir(dist, { recursive: true });
const rows = [];
for (const file of ASSETS) {
  await fs.copyFile(path.join(root, file), path.join(dist, file));
  rows.push({ file, before: Buffer.byteLength(texts[file]), after: Buffer.byteLength(texts[file]) });
}
// Any folder the page references (images it downloads instead of hotlinking).
for (const dir of ['assets']) {
  try {
    await fs.cp(path.join(root, dir), path.join(dist, dir), { recursive: true });
    for (const entry of await fs.readdir(path.join(dist, dir))) {
      const size = (await fs.stat(path.join(dist, dir, entry))).size;
      rows.push({ file: `${dir}/${entry}`, before: size, after: size });
    }
  } catch { /* the site has no such folder */ }
}
const stripped = html
  .replace(/<!--(?!\[if)[\s\S]*?-->/g, '')
  .replace('</head>', `<meta name="build" content="${commit} ${new Date().toISOString()}">\n</head>`);
await fs.writeFile(path.join(dist, 'index.html'), stripped);
rows.push({ file: 'index.html', before: Buffer.byteLength(html), after: Buffer.byteLength(stripped) });

const kb = (n) => `${(n / 1024).toFixed(1)} kB`;
console.log('file'.padEnd(20) + 'before'.padStart(10) + 'after'.padStart(10));
let before = 0;
let after = 0;
for (const row of rows) {
  before += row.before;
  after += row.after;
  console.log(row.file.padEnd(20) + kb(row.before).padStart(10) + kb(row.after).padStart(10));
}
console.log('-'.repeat(40));
console.log(`${rows.length} files`.padEnd(20) + kb(before).padStart(10) + kb(after).padStart(10));
console.log(`build: dist/ is ${kb(after)}, commit ${commit}`);
