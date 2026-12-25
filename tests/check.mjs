import { readFileSync, existsSync } from 'node:fs';
import { spawnSync } from 'node:child_process';
import assert from 'node:assert/strict';

const html = readFileSync(new URL('../fleet.html', import.meta.url), 'utf8');
const manifest = JSON.parse(readFileSync(new URL('../public/manifest.webmanifest', import.meta.url), 'utf8'));
assert.match(html, /const API_URL = 'https:\/\/script\.google\.com\//);
assert.doesNotMatch(html, /gmc-assistant|\/api\/assistant|\/api\/fleet/i);
for (const icon of manifest.icons) {
  assert.ok(existsSync(new URL('../public/' + icon.src.replace(/^\.\//, ''), import.meta.url)));
}
let count = 0;
for (const match of html.matchAll(/<script\b([^>]*)>([\s\S]*?)<\/script>/gi)) {
  if (/\bsrc=/.test(match[1]) || !match[2].trim()) continue;
  const result = spawnSync(process.execPath, ['--check'], { input: match[2], encoding: 'utf8' });
  assert.equal(result.status, 0, result.stderr);
  count++;
}
assert.ok(count > 0);
console.log('Static checks passed (' + count + ' inline scripts).');
