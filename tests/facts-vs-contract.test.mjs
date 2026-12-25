import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readdirSync, readFileSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

// The Stage API documentation describes every name in the contract and is checked where it is
// written. Here the direction is the other one: what this toolkit says about the chat page must
// exist, and a topic it sends an agent to must be one the documentation has.
const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const read = (file) => readFileSync(path.join(ROOT, file), 'utf8');
const contract = JSON.parse(read('scripts/sandbox-contract.json'));
const pages = ['references', 'skills', 'assets'].flatMap((dir) => readdirSync(path.join(ROOT, dir), { recursive: true, withFileTypes: true })
  .filter((f) => f.isFile() && f.name.endsWith('.md')).map((f) => path.relative(ROOT, path.join(f.parentPath, f.name))));
const facts = read('references/platform-facts.md');
const topics = [...facts.matchAll(/^\| `([a-z-]+)` \| /gm)].map((m) => m[1]);

/** sdk names used in a text that the contract does not have. */
export function unknownNames(text) {
  const known = new Set(contract.sdk.capabilities), roots = new Set([...known].map((c) => c.split('.')[0]));
  const absent = new Set([...contract.sdk.notProvided, 'sdk.vars'].map((n) => n.replace(/^sdk\./, '')));
  return [...text.matchAll(/\bsdk\.([a-z][A-Za-z]*)(?:\.([a-z][A-Za-z]*))?(?:\.([a-z][A-Za-z]*))?/g)].flatMap(([all, a, b, c]) => {
    if (absent.has(a) || absent.has(`${a}.${b}`)) return [];
    const isKnown = [...known].some((k) => k === a || k === `${a}.${b}` || k === `${a}.${b}.${c}` || (!b && roots.has(a)) || (!c && k.startsWith(`${a}.${b}.`)));
    return isKnown ? [] : [all];
  });
}

test('every sdk name the toolkit uses exists in the contract', () => {
  assert.deepEqual(pages.flatMap((p) => unknownNames(read(p)).map((n) => `${p}: ${n}`)), []);
});

test('an sdk name that does not exist is reported', () => {
  assert.deepEqual(unknownNames('`sdk.save.put(1)`, `sdk.save.get("a")` and `sdk.teleport()`'), ['sdk.save.put', 'sdk.teleport']);
});

test('a Stage API topic named anywhere is in the topic table', () => {
  assert.ok(topics.length > 20);
  const unknown = pages.flatMap((p) => [...read(p).matchAll(/(?:Stage API topics?|topic|docs stage) `?([a-z-]+)`/g), ...read(p).matchAll(/developers\/stage\/([a-z-]+)\.md/g)]
    .map((m) => m[1]).filter((t) => !topics.includes(t)).map((t) => `${p}: ${t}`));
  assert.deepEqual(unknown, []);
});

test('the not-provided list and the provider limits appear in the facts sheet', () => {
  for (const n of contract.sdk.notProvided) assert.ok(facts.includes(n), n);
  assert.ok(facts.includes('512 KiB'));
  assert.ok(facts.includes('32 MiB'));
});
