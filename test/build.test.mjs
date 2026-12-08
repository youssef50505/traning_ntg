// The publish gates refuse a page that would ship a dead link.
// Each case builds a copy of the page in a temporary directory, so the real
// dist/ is never touched by a failing build.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { promises as fs } from 'node:fs';
import os from 'node:os';
import path from 'node:path';

const root = path.join(import.meta.dirname, '..');

async function copyForBuild(mutate) {
  const dir = await fs.mkdtemp(path.join(os.tmpdir(), 'traning-ntg-build-'));
  for (const entry of ['index.html', 'style.css', 'build.mjs', 'assets']) {
    await fs.cp(path.join(root, entry), path.join(dir, entry), { recursive: true });
  }
  const html = await fs.readFile(path.join(dir, 'index.html'), 'utf8');
  await fs.writeFile(path.join(dir, 'index.html'), mutate(html));
  return dir;
}

function runBuild(dir) {
  try {
    execFileSync(process.execPath, ['build.mjs'], { cwd: dir, stdio: 'pipe' });
    return { code: 0, stderr: '' };
  } catch (error) {
    return { code: error.status ?? 1, stderr: String(error.stderr ?? '') };
  }
}

test('a dead in-page anchor refuses the build', async () => {
  const dir = await copyForBuild((html) => html.replace('</body>', '<a href="#nowhere">Nowhere</a>\n</body>'));
  const { code, stderr } = runBuild(dir);
  assert.equal(code, 1);
  assert.match(stderr, /#nowhere/);
});

test('the shipped page passes every gate', async () => {
  const dir = await copyForBuild((html) => html);
  const { code, stderr } = runBuild(dir);
  assert.equal(code, 0, stderr);
});
