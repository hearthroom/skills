#!/usr/bin/env node
// Turns kit.config.json into display rules for a Hearthroom card folder.
//
//   node build.mjs --config kit.config.json --card ./my-card      # merge into my-card/rules.json
//   node build.mjs --config kit.config.json --out rules.json      # write a standalone rule set
//   node build.mjs --config kit.config.json --check               # checks only, no files written
//
// Produces: hr-style (the compiled preset + kit CSS), hr-kit (the kit modules + boot), hr-status
// (the block → shell element rule) and, with pinned fields, hr-pinned. Everything else in the
// card's rules.json is kept. No dependencies beyond Node.
import { readFileSync, writeFileSync, existsSync } from 'node:fs';
import path from 'node:path';
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';

const HERE = path.dirname(fileURLToPath(import.meta.url));
const require = createRequire(import.meta.url);
const status = require(path.join(HERE, 'kit/hr-status.js'));

export const MODULES = ['hr-core.js', 'hr-status.js', 'hr-theme.js', 'hr-ui.js'];
export const OPTIONAL_MODULES = { page: 'hr-page.js' };
export const REPLACE_MAX_BYTES = 512 * 1024;
export const WARN_BYTES = 256 * 1024;
const TOKEN_KEYS = ['bg', 'surface', 'surface-2', 'text', 'muted', 'border', 'accent', 'on-accent', 'hp', 'mp', 'sp', 'xp', 'good', 'warn', 'bad', 'gap', 'pad', 'radius', 'shadow', 'glow', 'font-size', 'line-height'];
const CHAT_VARS = ['bg', 'surface', 'text', 'text-muted', 'border', 'accent', 'bubble-user-bg', 'bubble-ai-bg', 'bubble-text', 'share-pick-bg', 'composer-bg', 'composer-text', 'shortcut-bg', 'shortcut-text', 'input-bg', 'input-text', 'input-placeholder', 'input-border', 'modal-bg', 'modal-surface', 'modal-text', 'modal-muted', 'modal-accent', 'modal-input-bg', 'modal-input-text', 'modal-cancel-bg', 'modal-btn-bg', 'modal-btn-border', 'more-item-bg'];

export function bytes(s) { return Buffer.byteLength(String(s), 'utf8'); }

/** Drop comments, indentation and blank lines. Comments only where they start a line or trail
 *  after whitespace, so a `/*` inside a string literal is left alone. */
export function slim(code) {
  return String(code)
    .replace(/^\s*\/\*[\s\S]*?\*\/\s*$/gm, '')
    .replace(/(^|\s)\/\*[^\n]*?\*\/\s*$/gm, '$1')
    .replace(/^\s*\/\/[^\n]*$/gm, '')
    .replace(/^[ \t]+/gm, '')
    .replace(/\n{2,}/g, '\n')
    .trim();
}

/** WCAG relative luminance and contrast ratio for #rgb / #rrggbb. Returns null for other forms. */
export function contrast(a, b) {
  const lum = (hex) => {
    const m = /^#([0-9a-f]{3}|[0-9a-f]{6})$/i.exec(String(hex).trim());
    if (!m) return null;
    let h = m[1];
    if (h.length === 3) h = h.split('').map((c) => c + c).join('');
    const ch = [0, 2, 4].map((i) => parseInt(h.slice(i, i + 2), 16) / 255).map((v) => (v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4));
    return 0.2126 * ch[0] + 0.7152 * ch[1] + 0.0722 * ch[2];
  };
  const la = lum(a), lb = lum(b);
  if (la == null || lb == null) return null;
  const [hi, lo] = la > lb ? [la, lb] : [lb, la];
  return (hi + 0.05) / (lo + 0.05);
}

/** Pairs that must stay readable on both sides. */
export function contrastReport(tokens) {
  const checks = [
    ['text', 'bg', 4.5], ['text', 'surface', 4.5], ['text', 'surface-2', 4.5], ['muted', 'surface', 3],
    ['border', 'bg', 3], ['accent', 'surface', 3], ['on-accent', 'accent', 4.5],
    ['hp', 'surface', 3], ['mp', 'surface', 3], ['sp', 'surface', 3], ['xp', 'surface', 3],
  ];
  const out = [];
  for (const side of ['dark', 'light']) {
    const t = tokens[side] || {};
    for (const [fg, bg, min] of checks) {
      const ratio = contrast(t[fg], t[bg]);
      if (ratio == null) { out.push({ side, fg, bg, min, ratio: null, ok: false, note: 'not a hex colour' }); continue; }
      out.push({ side, fg, bg, min, ratio: Math.round(ratio * 100) / 100, ok: ratio >= min });
    }
  }
  return out;
}

/** A preset from a flat palette (any design tool's export): each side needs at least
 *  bg, surface, text, accent; muted/border/on-accent and the tones are derived when missing.
 *  The result goes through the same contrast checks as a shipped preset. */
export function presetFromPalette(input, name = 'custom') {
  const side = (p = {}) => {
    const bg = p.bg || p.background, surface = p.surface || p.card || bg, text = p.text || p.foreground, accent = p.accent || p.primary;
    if (!bg || !surface || !text || !accent) throw new Error('a palette side needs bg, surface, text and accent');
    const lum = (hex) => { const h = hex.replace('#', ''); const v = h.length === 3 ? h.split('').map((c) => c + c).join('') : h; return [0, 2, 4].map((i) => parseInt(v.slice(i, i + 2), 16)).reduce((a, c, i) => a + c * [0.2126, 0.7152, 0.0722][i], 0) / 255; };
    const dark = lum(bg) < 0.5;
    return {
      bg, surface, 'surface-2': p['surface-2'] || p.surface2 || surface, text, muted: p.muted || p['text-muted'] || (dark ? '#a8adb5' : '#5b6270'),
      border: p.border || (dark ? '#6b7280' : '#7d8794'), accent, 'on-accent': p['on-accent'] || p.onAccent || (lum(accent) < 0.5 ? '#ffffff' : '#111111'),
      hp: p.hp || p.danger || (dark ? '#d4645f' : '#b7322c'), mp: p.mp || p.info || (dark ? '#5b8def' : '#2a57b7'), sp: p.sp || p.success || (dark ? '#5fb77a' : '#237a46'), xp: p.xp || p.warning || (dark ? '#d9a441' : '#8f6a12'),
      good: p.good || p.success || (dark ? '#5fb77a' : '#237a46'), warn: p.warn || p.warning || (dark ? '#d9a441' : '#8f6a12'), bad: p.bad || p.danger || (dark ? '#d4645f' : '#b7322c'),
      gap: p.gap || 'calc(12 * var(--rpx))', pad: p.pad || 'calc(16 * var(--rpx))', radius: p.radius || 'calc(12 * var(--rpx))',
      shadow: p.shadow || (dark ? '0 2px 10px rgba(0, 0, 0, .3)' : '0 2px 10px rgba(0, 0, 0, .1)'), glow: p.glow || '0', 'font-size': p['font-size'] || '15px', 'line-height': p['line-height'] || '1.6',
    };
  };
  const chat = { bg: 'bg', surface: 'surface', text: 'text', 'text-muted': 'muted', border: 'border', accent: 'accent', 'bubble-user-bg': 'surface-2', 'bubble-ai-bg': 'surface', 'bubble-text': 'text', 'input-bg': 'surface', 'input-text': 'text', 'input-border': 'border', 'composer-bg': 'bg', 'composer-text': 'text' };
  return { name, intent: input.intent || 'from a palette', dark: side(input.dark), light: side(input.light), chat: { dark: chat, light: chat } };
}

export function loadPreset(name, root = HERE) {
  const file = /[\\/]|\.json$/.test(name) ? path.resolve(name) : path.join(root, 'presets', `${name}.json`);
  if (!existsSync(file)) throw new Error(`preset not found: ${file}`);
  return JSON.parse(readFileSync(file, 'utf8'));
}

export function mergeTokens(preset, overrides = {}) {
  const out = { dark: { ...(preset.dark || {}) }, light: { ...(preset.light || {}) }, chat: preset.chat || {} };
  for (const side of ['dark', 'light']) for (const [k, v] of Object.entries(overrides[side] || {})) if (!k.startsWith('$')) out[side][k] = v;
  return out;
}

/** The preset as CSS: --hr-* on [data-chat="root"][data-theme=side] (specificity 0,2,0 beats the
 *  shell's 0,1,0 without !important) and, when retheme is on, the platform's --chat-* mapped to
 *  the same tokens so the author stage, status panel, choices and dialogs follow the preset. */
export function compileCss(tokens, { retheme = true } = {}) {
  let css = '';
  for (const side of ['dark', 'light']) {
    const t = tokens[side] || {};
    const decl = [];
    for (const k of TOKEN_KEYS) if (t[k] != null) decl.push(`--hr-${k}:${t[k]}`);
    if (retheme) {
      const map = (tokens.chat && tokens.chat[side]) || {};
      for (const [chatVar, token] of Object.entries(map)) {
        if (!CHAT_VARS.includes(chatVar)) continue;
        decl.push(`--chat-${chatVar}:${t[token] != null ? t[token] : token}`);
      }
    }
    css += `[data-chat="root"][data-theme="${side}"]{${decl.join(';')}}\n`;
  }
  return css;
}

/** modes.choices: false | 'draft' (tap fills the composer; the default for an assist card) | 'send' (tap sends).
 *  `true` keeps the old meaning: draft for assist, send for core. */
export function choicesModeOf(config) {
  const m = config.modes || {};
  if (m.choices === false) return null;
  if (m.choices === 'draft' || m.choices === 'send') return m.choices;
  return (config.uiRole === 'core') ? 'send' : 'draft';
}

/** The model-side protocol paragraph, generated from the same schema the kit draws from, so the
 *  render rule and the generation rule cannot disagree. Paste it into card.json outputContract
 *  (or the definition); for a long card repeat it in one constant Lorebook entry. */
/* The model-side protocol, in the card's language (`language` in the config: "en" or "zh-Hant";
   other values fall back to English with a warning). A field on a non-English card should carry
   `example`; the English fallback samples (Port > North pier) are what a weak model copies. */
const CONTRACT_TEXT = {
  en: {
    head: (b) => `End every reply with one [${b}] block, after the prose, one key per line, nothing else inside it:`,
    volatile: (list) => `Add these lines only while they apply to the scene and drop them when they stop applying: ${list}.`,
    rules: (list) => `How each value moves: ${list}.`,
    choices: 'When the player has a decision to make, add a [choices] block after it with two to four short options, one per line; the player may also type anything else.',
    example: "Example of an ordinary turn's block (values are illustrative):",
    ph: { current: 'current', max: 'max', number: 'number', name: 'name', a: 'a', b: 'b', k: 'k', v: 'v', text: 'short text' },
    samples: { bar: '72/100', num: '12', level: 'Adept|120/300', tags: 'cold, watched', entities: 'Mara=61, Tove=25', stats: 'atk:12 def:8', kvlist: 'head:hood|body:cloak', path: 'Port > North pier', text: 'steady' },
  },
  'zh-Hant': {
    head: (b) => `每則回覆的正文之後，附上一個 [${b}] 區塊，一行一個鍵，裡面不放其他東西：`,
    volatile: (list) => `下列各行只在場景用得上時才寫，不再適用就整行拿掉：${list}。`,
    rules: (list) => `各值怎麼動：${list}。`,
    choices: '玩家要做決定時，在正文後加一個 [choices] 區塊，列二到四個短選項、一行一個；玩家也可以自己打任何內容。',
    example: '一個普通回合的區塊範例（數值僅供示意）：',
    ph: { current: '目前值', max: '上限', number: '數字', name: '名稱', a: '甲', b: '乙', k: '鍵', v: '值', text: '短句' },
    samples: { bar: '72/100', num: '12', level: '入門|120/300', tags: '濕冷, 被盯上', entities: '阿梅=61, 阿托=25', stats: '攻:12 防:8', kvlist: '頭:兜帽|身:斗篷', path: '港口 > 北碼頭', text: '平穩' },
  },
};
export function contractLanguage(config) {
  if (config.language == null) {
    // no declaration: a schema written in CJK (keys, labels, examples, rules) is a Chinese card
    const fields = ((config.schema && config.schema.fields) || []);
    const cjk = fields.some((f) => f && /[\u3400-\u9fff]/.test([f.key, f.label, f.example, f.rule, ...(f.values || [])].filter(Boolean).join(' ')));
    return cjk ? 'zh-Hant' : 'en';
  }
  const l = String(config.language);
  if (CONTRACT_TEXT[l]) return l;
  if (/^zh/i.test(l)) return 'zh-Hant';
  return 'en';
}
export function emitContract(config) {
  const block = config.block || status.DEFAULT_BLOCK;
  const lang = contractLanguage(config);
  const T = CONTRACT_TEXT[lang];
  const warnings = [];
  if (config.language && lang !== config.language) warnings.push(`language "${config.language}" has no contract text; emitted in ${lang}; translate the framing sentences before pasting`);
  const fields = ((config.schema && config.schema.fields) || []).filter((f) => f && f.key);
  const always = fields.filter((f) => !f.volatile);
  const volatile = fields.filter((f) => f.volatile);
  const P = T.ph;
  const shape = (f) => {
    const t = f.type || 'text';
    if (t === 'bar') return `${f.key}: <${P.current}>/<${P.max}>`;
    if (t === 'num') return `${f.key}: <${P.number}>`;
    if (t === 'level') return `${f.key}: <${P.name}>|<${P.current}>/<${P.max}>`;
    if (t === 'tags') return `${f.key}: <${P.a}>, <${P.b}>`;
    if (t === 'entities') return `${f.key}: <${P.name}>=<${P.number}>, <${P.name}>=<${P.number}>`;
    if (t === 'stats') return `${f.key}: <${P.k}>:<${P.v}> <${P.k}>:<${P.v}>`;
    if (t === 'kvlist') return `${f.key}: <${P.k}>:<${P.v}>|<${P.k}>:<${P.v}>`;
    if (t === 'path') return `${f.key}: <${P.a}> > <${P.b}>`;
    return `${f.key}: ${f.values ? f.values.join(' | ') : `<${P.text}>`}`;
  };
  const lines = [];
  lines.push(T.head(block));
  lines.push(`[${block}]`);
  for (const f of always) lines.push(shape(f));
  lines.push(`[/${block}]`);
  if (volatile.length) lines.push(T.volatile(volatile.map(shape).join(lang === 'en' ? '; ' : '；')));
  const rulesText = fields.filter((f) => f.rule).map((f) => `${f.key}: ${f.rule}`);
  if (rulesText.length) lines.push(T.rules(rulesText.join(lang === 'en' ? '. ' : '。')));
  const mode = choicesModeOf(config);
  if (mode) lines.push(T.choices);
  lines.push(T.example);
  lines.push(`[${block}]`);
  for (const f of always) {
    if (f.example == null && lang !== 'en' && !(f.values && f.values.length)) warnings.push(`field "${f.key}" has no example; the sample value is a generic placeholder a weak model may copy — add "example" in the card's language`);
    lines.push(`${f.key}: ${f.example != null ? f.example : exampleFor(f, T)}`);
  }
  lines.push(`[/${block}]`);
  const text = lines.join('\n');
  return { text, chars: text.length, keys: always.map((f) => f.key), volatileKeys: volatile.map((f) => f.key), language: lang, warnings };
}
function exampleFor(f, T) {
  const t = f.type || 'text';
  if (f.values && f.values.length) return f.values[0];
  return T.samples[t] || T.samples.text;
}

/* The kit's own interface strings (the write-your-own button, the busy toast, the settings
   pane) follow the card's language; HR.t still converts the player's Chinese script after. */
const UI_TEXT = {
  'zh-Hant': { 'Write your own': '自己寫', 'Still writing…': '還在寫…', Settings: '設定', 'Text size': '字級', 'Line height': '行距',
    Motion: '動畫', 'Follow system': '跟隨系統', Reduced: '減少', Density: '密度', Comfortable: '寬鬆', Compact: '緊湊',
    'Reset all': '全部恢復預設', Chat: '聊天', 'Writing…': '撰寫中…', Menu: '選單' },
};
export function bootScript(config) {
  const modes = config.modes || {};
  const lines = ['(function(){', 'var HR=window.HR; if(!HR||!HR.status){return;}'];
  const ui = UI_TEXT[contractLanguage(config)];
  if (ui) lines.push(`(function(){var Z=${JSON.stringify(ui)},t0=HR.t;HR.t=function(s){var k=String(s==null?'':s);return t0(Object.prototype.hasOwnProperty.call(Z,k)?Z[k]:k);};})();`);
  lines.push(`HR.status.config(${JSON.stringify({ block: config.block || status.DEFAULT_BLOCK, schema: config.schema || null })});`);
  if (modes.status !== false) lines.push('HR.status.auto();');
  if (modes.dock) {
    const d = typeof modes.dock === 'object' ? modes.dock : {};
    lines.push(`var dock=HR.ui.dock(${JSON.stringify({ side: d.side || 'right', icon: d.icon || '☰', label: d.label || 'Menu' })});`);
    if (d.settings !== false) lines.push('dock.add(HR.ui.settingsPane());');
  }
  if (Array.isArray(modes.pinned) && modes.pinned.length) {
    const labels = {};
    for (const f of (config.schema && config.schema.fields) || []) if (f.key && f.label) labels[f.key] = f.label;
    lines.push(`HR.settled(function(){HR.ui.pinned(${JSON.stringify(modes.pinned.slice(0, 3))},${JSON.stringify(labels)});});`);
  }
  if (modes.choices !== false) lines.push('HR.ui.choices();');
  if (modes.intro) lines.push(`HR.settled(function(){HR.ui.intro(${JSON.stringify(typeof modes.intro === 'object' ? modes.intro : {})});});`);
  if (modes.page) lines.push(`HR.page.auto=${modes.page === 'auto'};` + (modes.page === 'on' ? 'HR.settled(function(){HR.page.on();});' : ''));
  lines.push('})();');
  return lines.join('\n');
}

export function buildRules(config, root = HERE) {
  const preset = loadPreset(config.preset || 'quiet-reading', root);
  const tokens = mergeTokens(preset, config.overrides);
  const report = contrastReport(tokens);
  const css = slim(readFileSync(path.join(root, 'kit/hr-base.css'), 'utf8')) + '\n' + compileCss(tokens, { retheme: config.retheme !== false }) + (config.extra && config.extra.css ? '\n' + slim(config.extra.css) : '');
  const mods = MODULES.slice();
  if (config.modes && config.modes.page) mods.push(OPTIONAL_MODULES.page);
  const js = mods.map((m) => slim(readFileSync(path.join(root, 'kit', m), 'utf8'))).join('\n') + '\n' + bootScript(config) + (config.extra && config.extra.js ? '\n' + slim(config.extra.js) : '');
  const rules = [
    { id: 'hr-style', name: 'hr kit styles', find: '{{hr-style}}', replace: `<style>\n${css}\n</style>`, enabled: true },
    { id: 'hr-kit', name: 'hr kit script', find: '{{hr-kit}}', replace: `<script>\n${js}\n</script>`, enabled: true },
    status.rule(config.block || status.DEFAULT_BLOCK),
  ];
  const choicesMode = choicesModeOf(config);
  if (choicesMode) rules.push(status.choicesRule('choices', choicesMode));
  const pinned = Array.isArray(config.modes && config.modes.pinned) && config.modes.pinned.length > 0;
  if (pinned) rules.push({ id: 'hr-pinned', name: 'hr pinned bar host', find: '[[hr-pinned]]', replace: '', enabled: true });
  const problems = [];
  const warnings = [];
  for (const r of rules) {
    const b = bytes(r.replace);
    if (b > REPLACE_MAX_BYTES) problems.push(`${r.id}: replacement is ${b} bytes, over the ${REPLACE_MAX_BYTES / 1024} KiB limit`);
    else if (b > WARN_BYTES) {
      const warning = `${r.id}: replacement is ${b} bytes and may slow down play; consider splitting this rule into smaller rules.`;
      warnings.push(warning);
      problems.push(warning);
    }
  }
  for (const c of report) if (!c.ok) problems.push(`${c.side}: ${c.fg} on ${c.bg} is ${c.ratio ?? c.note}, needs ${c.min}:1`);
  if (pinned && config.modes.pinned.length > 3) problems.push('modes.pinned: at most three fields');
  for (const f of (config.schema && config.schema.fields) || []) if (f.type && !['num', 'text', 'bar', 'level', 'tags', 'entities', 'stats', 'kvlist', 'path'].includes(f.type)) problems.push(`schema field ${f.key}: unknown type ${f.type}`);
  if (config.uiRole && !['assist', 'core'].includes(config.uiRole)) problems.push(`uiRole must be assist or core`);
  if (config.modes && config.modes.page && !(config.gates && config.gates.page)) problems.push('modes.page is gated: set gates.page to the reason this card reads better as pages (and verify text-only and reading-first in the preview)');
  if (config.modes && config.modes.intro && !(config.gates && config.gates.intro)) problems.push('modes.intro is gated: set gates.intro to what the intro says that the opening does not');
  return { rules, report, problems, warnings, pinned, sizes: Object.fromEntries(rules.map((r) => [r.id, bytes(r.replace)])) };
}

/** Merge kit rules into an existing rules.json object: kit rules first, in order; others kept. */
export function mergeInto(existing, built) {
  const ids = new Set(built.rules.map((r) => r.id));
  const rest = (existing && Array.isArray(existing.rules) ? existing.rules : []).filter((r) => !ids.has(r.id));
  const out = { ...(existing || {}), rules: [...built.rules, ...rest] };
  if (!out.pageMode) out.pageMode = 'sandbox';
  if (built.pinned) {
    const trigger = String(out.mountTrigger || '');
    if (!trigger.includes('[[hr-pinned]]')) out.mountTrigger = (trigger + ' [[hr-pinned]]').trim();
  }
  return out;
}

function parseArgs(argv) {
  const out = { _: [] };
  for (let i = 0; i < argv.length; i++) {
    const a = argv[i];
    if (a.startsWith('--')) { const k = a.slice(2); const v = argv[i + 1] && !argv[i + 1].startsWith('--') ? argv[++i] : true; out[k] = v; }
    else out._.push(a);
  }
  return out;
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const args = parseArgs(process.argv.slice(2));
  const configFile = path.resolve(args.config || 'kit.config.json');
  if (!existsSync(configFile)) { console.error(`config not found: ${configFile}`); process.exit(2); }
  const config = JSON.parse(readFileSync(configFile, 'utf8'));
  const built = buildRules(config);
  for (const p of built.problems) console.log((p.includes('over the') || p.includes('needs') || p.includes('unknown') || p.includes('at most')) ? `✖ ${p}` : `△ ${p}`);
  const hard = built.problems.filter((p) => !built.warnings.includes(p));
  console.log(`rules: ${built.rules.map((r) => `${r.id} (${built.sizes[r.id]} B)`).join(', ')}`);
  if (hard.length && !args.force) { console.log(`✖ ${hard.length} problem(s); fix them or pass --force`); process.exit(1); }
  if (args['preset-from']) {
    const input = JSON.parse(readFileSync(path.resolve(args['preset-from']), 'utf8'));
    const preset = presetFromPalette(input, args.name || 'custom');
    const report = contrastReport(preset).filter((c) => !c.ok);
    for (const c of report) console.error(`✖ ${c.side}: ${c.fg} on ${c.bg} is ${c.ratio ?? c.note}, needs ${c.min}:1`);
    if (report.length && !args.force) { console.error('✖ palette fails the contrast checks; adjust it or pass --force'); process.exit(1); }
    const outFile = path.resolve(args.out || `${preset.name}.json`);
    writeFileSync(outFile, JSON.stringify(preset, null, 2) + '\n');
    console.log(`✔ wrote ${outFile}; use it with "preset": "${outFile}"`);
    process.exit(0);
  }
  if (args['emit-contract']) {
    const c = emitContract(config);
    process.stdout.write(c.text + '\n');
    for (const w of c.warnings) console.error(`△ ${w}`);
    console.error(`${c.chars} characters in ${c.language}; keys: ${c.keys.join(', ')}${c.volatileKeys.length ? `; volatile: ${c.volatileKeys.join(', ')}` : ''}`);
    process.exit(0);
  }
  if (args.check) process.exit(0);
  if (args.card) {
    const file = path.join(path.resolve(args.card), 'rules.json');
    const existing = existsSync(file) ? JSON.parse(readFileSync(file, 'utf8')) : { rules: [] };
    writeFileSync(file, JSON.stringify(mergeInto(existing, built), null, 2) + '\n');
    console.log(`✔ wrote ${file}`);
  } else if (args.out) {
    writeFileSync(path.resolve(args.out), JSON.stringify(mergeInto({ rules: [] }, built), null, 2) + '\n');
    console.log(`✔ wrote ${path.resolve(args.out)}`);
  } else {
    process.stdout.write(JSON.stringify(mergeInto({ rules: [] }, built), null, 2) + '\n');
  }
}
