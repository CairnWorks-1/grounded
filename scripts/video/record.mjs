#!/usr/bin/env node
// Records the demo video from real runs: terminal scenes are real command output (captured, then
// replayed line by line in a terminal-styled page), browser scenes are the real local web UI driven
// through the Chrome DevTools Protocol. Frames are stitched with ffmpeg. Captions are burned in.
// Usage: node scripts/video/record.mjs   (needs google-chrome and ffmpeg on PATH)
import { spawn, spawnSync, execFileSync } from 'node:child_process';
import { mkdirSync, writeFileSync, readFileSync, rmSync, existsSync, copyFileSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..', '..');
const WORK = join(ROOT, 'video', 'work');
const OUT = join(ROOT, 'video', 'grounded-demo.mp4');
const UI_PORT = 8799;
const CDP_PORT = 9339;
const W = 1280, H = 720, SCALE = 1.5;
const HERO = 'GM8EysYT8NRSsoULdeYShbRsUdhoUoiB9EN4eW3YETCH';
const PYUSD = '2b1kV6DkPAnxd5ixfnxCpjxmKwqjjaYmCZfHsFu24GXo';
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

rmSync(WORK, { recursive: true, force: true });
mkdirSync(join(WORK, 'frames'), { recursive: true });

// ---------- 1. Real terminal runs
const runs = {};
function capture(key, display, cmd, args, { env = {} } = {}) {
  const r = spawnSync(cmd, args, { cwd: ROOT, env: { ...process.env, FORCE_COLOR: '1', ...env }, encoding: 'utf8', maxBuffer: 1 << 24 });
  runs[key] = { display, out: `${r.stderr || ''}${r.stdout || ''}`.replace(/\s+$/, '') };
  console.error(`captured ${key} (exit ${r.status})`);
}
const node = process.execPath;
capture('report', `node bin/grounded.js report ${HERO} --fresh --quiet`, node, ['bin/grounded.js', 'report', HERO, '--fresh', '--quiet']);
const reportJson = `reports/ETCHY-${HERO.slice(0, 6)}/report.json`;
capture('verify', `node bin/grounded.js verify ${reportJson}`, node, ['bin/grounded.js', 'verify', reportJson]);
capture('rebuild', `node bin/grounded.js rebuild ${reportJson}`, node, ['bin/grounded.js', 'rebuild', reportJson]);
// Tamper with one figure (the FDV) in a copy of the report, then verify the copy.
const rj = JSON.parse(readFileSync(join(ROOT, reportJson), 'utf8'));
const fdv = rj.ledger.facts.find((f) => f.label.startsWith('Fully diluted'));
const forged = String(fdv.raw).replace(/^\d/, (d) => String((Number(d) % 9) + 1));
copyFileSync(join(ROOT, reportJson), join(ROOT, reportJson.replace('report.json', 'tampered.json')));
const tampered = reportJson.replace('report.json', 'tampered.json');
const sedExpr = `s/"${fdv.raw}"/"${forged}"/g`;
execFileSync('sed', ['-i', sedExpr, join(ROOT, tampered)]);
runs.sed = { display: `sed -i '${sedExpr}' ${tampered}`, out: '' };
capture('tamper', `node bin/grounded.js verify ${tampered}`, node, ['bin/grounded.js', 'verify', tampered]);
capture('diff', `node bin/grounded.js diff docs/examples/ETCHY/report.json ${reportJson}`, node, ['bin/grounded.js', 'diff', 'docs/examples/ETCHY/report.json', reportJson]);
capture('mcp', `node scripts/mcp-demo.mjs ${HERO}`, node, ['scripts/mcp-demo.mjs', HERO]);
capture('tests', 'npm test 2>&1 | tail -9', 'bash', ['-c', 'npm test 2>&1 | tail -9']);

// ---------- 2. Pages
const ansiToHtml = (s) => {
  const esc = (t) => t.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
  let cls = new Set();
  let html = '';
  for (const part of s.split(/(\x1b\[[0-9;]*m)/)) {
    const m = part.match(/^\x1b\[([0-9;]*)m$/);
    if (!m) { html += cls.size ? `<span class="${[...cls].join(' ')}">${esc(part)}</span>` : esc(part); continue; }
    for (const code of (m[1] || '0').split(';')) {
      if (code === '0' || code === '') cls = new Set();
      else cls.add(`a${code}`);
    }
  }
  return html;
};
const CAPTION_CSS = `#cap{position:fixed;left:0;right:0;bottom:0;z-index:99999;background:rgba(17,17,15,.9);color:#fff;font:500 21px/1.35 system-ui,"Segoe UI",sans-serif;padding:14px 60px 16px;text-align:center;min-height:62px;display:flex;align-items:center;justify-content:center}
#cap:empty{display:none}#cursor{position:fixed;z-index:99998;width:22px;height:22px;pointer-events:none;transition:none}`;
writeFileSync(join(WORK, 'term.html'), `<!doctype html><meta charset="utf-8"><style>
html,body{margin:0;height:100%;background:#15171a}body{font:13px/1.32 "DejaVu Sans Mono","Noto Sans Mono",monospace;color:#d8dbe0}
.bar{height:30px;background:#24272c;display:flex;align-items:center;padding:0 12px;gap:8px;color:#8b9099;font:12px system-ui}.bar i{width:11px;height:11px;border-radius:50%;background:#4a4f57;display:inline-block}
#scr{position:absolute;top:30px;left:0;right:0;bottom:66px;overflow:hidden;padding:10px 18px;white-space:pre}
.p{color:#7fd1b9}.c{color:#fff}.k{background:#d8dbe0;color:#15171a}
.a1{font-weight:700;color:#fff}.a2{color:#80858e}.a31{color:#ff7b72}.a32{color:#7ee787}.a33{color:#e3b341}.a36{color:#79c0ff}.a7{background:#d8dbe0;color:#15171a}
${CAPTION_CSS}</style><div class="bar"><i></i><i></i><i></i><span style="margin-left:10px">grounded: bash</span></div><div id="scr"></div><div id="cap"></div>
<script>
window.render=(blocks)=>{const s=document.getElementById('scr');s.innerHTML=blocks.join('\\n');s.scrollTop=s.scrollHeight;};
</script>`);
const card = (name, body) => writeFileSync(join(WORK, `${name}.html`), `<!doctype html><meta charset="utf-8"><style>
html,body{margin:0;height:100%;background:#f6f4ee;color:#1c1b17;font-family:system-ui,"Segoe UI",sans-serif}
.wrap{position:absolute;inset:0;display:flex;flex-direction:column;justify-content:center;padding:0 110px}
.k{font:600 14px/1 "DejaVu Sans Mono",monospace;letter-spacing:.14em;text-transform:uppercase;color:#6b675c;margin-bottom:18px}
h1{font:600 76px/1.05 Georgia,"Iowan Old Style",serif;margin:0 0 18px;letter-spacing:-.01em}h2{font:400 32px/1.3 Georgia,serif;margin:0 0 26px;color:#33312b}
p{font-size:22px;line-height:1.5;color:#4a473f;max-width:980px;margin:6px 0}.chip{font:600 15px "DejaVu Sans Mono",monospace;color:#0f5f5c;border:1px solid #b7d6d3;background:#eef6f5;border-radius:4px;padding:1px 6px;vertical-align:3px}
${CAPTION_CSS}</style><div class="wrap">${body}</div><div id="cap"></div>`);
card('title', `<div class="k">Long Tail · CoinGecko API hackathon on Solana</div><h1>Grounded</h1><h2>Due diligence for long-tail Solana tokens,<br>where every figure has a receipt.</h2><p>CoinGecko on-chain data + the Solana mint account · CLI · web UI · MCP server</p>`);
card('problem', `<div class="k">The problem</div><h2 style="font-size:40px">A token page shows you numbers.<br>It rarely shows where each number came from,<br>or whether the chain agrees.</h2><p>Grounded tags every figure with the API response it came from <span class="chip">S2</span>, keeps the raw responses, and can re-check the whole report.</p>`);
card('end', `<div class="k">Grounded · open source (MIT) · by Cairn Works</div><h1 style="font-size:60px">Every figure, with its receipt.</h1><p>Runs with no API key (public GeckoTerminal API), a free CoinGecko Demo key, or a Pro / Analyst key.</p><p style="margin-top:22px"><b>Powered by CoinGecko API</b> · on-chain data provided by GeckoTerminal. Research tool, not financial advice.</p>`);

// ---------- 3. Browser + a static file server for the web app (web/ imports ../src/)
const { startStaticServer } = await import('../../src/static-server.js');
const server = await startStaticServer(ROOT, { port: UI_PORT });

const chrome = spawn('google-chrome', ['--headless=new', '--disable-gpu', '--no-sandbox', '--hide-scrollbars', `--remote-debugging-port=${CDP_PORT}`, `--user-data-dir=${join(WORK, 'chrome')}`, 'about:blank'], { stdio: 'ignore' });
await sleep(2500);

const target = await (await fetch(`http://127.0.0.1:${CDP_PORT}/json/new?about:blank`, { method: 'PUT' })).json();
const ws = new WebSocket(target.webSocketDebuggerUrl);
await new Promise((r) => ws.addEventListener('open', r, { once: true }));
let msgId = 0;
const pending = new Map();
const waiters = [];
ws.addEventListener('message', (e) => {
  const m = JSON.parse(e.data);
  if (m.id && pending.has(m.id)) { pending.get(m.id)(m); pending.delete(m.id); }
  if (m.method) for (const w of waiters.splice(0)) w(m);
});
const send = (method, params = {}) => new Promise((resolve, reject) => {
  const id = ++msgId;
  pending.set(id, (m) => (m.error ? reject(new Error(`${method}: ${m.error.message}`)) : resolve(m.result)));
  ws.send(JSON.stringify({ id, method, params }));
});
const evaluate = async (expression) => (await send('Runtime.evaluate', { expression, awaitPromise: true, returnByValue: true })).result?.value;
await send('Page.enable');
await send('Emulation.setDeviceMetricsOverride', { width: W, height: H, deviceScaleFactor: SCALE, mobile: false });

async function navigate(url) {
  await send('Page.navigate', { url });
  for (let i = 0; i < 200; i++) {
    if ((await evaluate('document.readyState')) === 'complete') break;
    await sleep(100);
  }
  await evaluate(`(()=>{if(!document.getElementById('cap')){const st=document.createElement('style');st.textContent=${JSON.stringify(CAPTION_CSS)};document.head.appendChild(st);const c=document.createElement('div');c.id='cap';document.body.appendChild(c);}
    if(!document.getElementById('cursor')){const k=document.createElement('div');k.id='cursor';k.style.display='none';k.innerHTML='<svg viewBox="0 0 24 24" width="22" height="22"><path d="M3 2l7 19 2.5-8.5L21 10z" fill="#111" stroke="#fff" stroke-width="1.5"/></svg>';document.body.appendChild(k);}
    document.fonts && document.fonts.ready; return true;})()`);
  await sleep(300);
}
// Open the static web app and wait until it has finished its (real, rate-limited) API calls.
async function openApp(query) {
  const t = Date.now();
  await navigate(`http://127.0.0.1:${UI_PORT}/web/?${query}`);
  for (let i = 0; i < 360; i++) {
    const log = await evaluate(`document.getElementById('log') ? document.getElementById('log').textContent : ''`);
    if (/\n?done: /.test(log) || /error: /.test(log)) break;
    await sleep(500);
  }
  await sleep(1500); // images and layout
  console.error(`web app ${query} ready in ${Date.now() - t} ms`);
}
const caption = (text) => evaluate(`document.getElementById('cap').textContent=${JSON.stringify(text)}`);

// ---------- 4. Frames
const frames = [];
let n = 0;
async function shot(seconds) {
  const { data } = await send('Page.captureScreenshot', { format: 'png' });
  const file = join(WORK, 'frames', `f${String(++n).padStart(5, '0')}.png`);
  writeFileSync(file, Buffer.from(data, 'base64'));
  frames.push({ file, seconds });
}

// Stills for the README (same real pages, caption band hidden).
mkdirSync(join(ROOT, 'docs', 'screenshots'), { recursive: true });
async function still(name) {
  const cap = await evaluate(`(()=>{const c=document.getElementById('cap');const t=c.textContent;c.textContent='';return t})()`);
  const { data } = await send('Page.captureScreenshot', { format: 'png' });
  writeFileSync(join(ROOT, 'docs', 'screenshots', `${name}.png`), Buffer.from(data, 'base64'));
  await caption(cap);
}

const PROMPT = '<span class="p">~/grounded $</span> ';
async function termScene(steps) {
  await navigate(`file://${join(WORK, 'term.html')}`);
  let blocks = [];
  for (const st of steps) {
    if (st.caption !== undefined) await caption(st.caption);
    if (st.run) {
      const r = runs[st.run];
      const cmd = r.display;
      const chunks = Math.min(14, Math.max(6, Math.ceil(cmd.length / 8)));
      for (let k = 1; k <= chunks; k++) {
        const typed = cmd.slice(0, Math.ceil((cmd.length * k) / chunks));
        await evaluate(`render(${JSON.stringify([...blocks, `${PROMPT}<span class="c">${ansiToHtml(typed)}</span><span class="k"> </span>`])})`);
        await shot(0.07);
      }
      blocks.push(`${PROMPT}<span class="c">${ansiToHtml(cmd)}</span>`);
      await evaluate(`render(${JSON.stringify(blocks)})`);
      await shot(0.5);
      const lines = r.out ? r.out.split('\n') : [];
      const step = Math.max(1, Math.ceil(lines.length / 10));
      for (let k = step; k < lines.length + step; k += step) {
        await evaluate(`render(${JSON.stringify([...blocks, ...lines.slice(0, k).map(ansiToHtml)])})`);
        await shot(0.06);
      }
      blocks = [...blocks, ...lines.map(ansiToHtml)];
      await evaluate(`render(${JSON.stringify([...blocks, `${PROMPT}<span class="k"> </span>`])})`);
    }
    if (st.still) await still(st.still);
    if (st.hold) await shot(st.hold);
  }
}

async function cardScene(name, steps) {
  await navigate(`file://${join(WORK, `${name}.html`)}`);
  for (const st of steps) { await caption(st.caption || ''); await shot(st.hold); }
}

async function smoothScroll(toY, seconds = 1.2) {
  const from = await evaluate('window.scrollY');
  const steps = Math.round(seconds * 15);
  for (let k = 1; k <= steps; k++) {
    const t = k / steps, e = t < 0.5 ? 2 * t * t : 1 - (-2 * t + 2) ** 2 / 2;
    await evaluate(`window.scrollTo(0, ${Math.round(from + (toY - from) * e)})`);
    await shot(1 / 15);
  }
}
const yOf = (sel, offset = 90) => evaluate(`(()=>{const el=[...document.querySelectorAll('h2')].find(h=>h.textContent.startsWith(${JSON.stringify(sel)}));return el?Math.max(0,el.getBoundingClientRect().top+window.scrollY-${offset}):0})()`);

async function moveCursorTo(selector, seconds = 0.8) {
  const pos = await evaluate(`(()=>{const el=document.querySelector(${JSON.stringify(selector)});if(!el)return null;el.scrollIntoView({block:'center'});const r=el.getBoundingClientRect();return {x:r.left+r.width/2,y:r.top+r.height/2}})()`);
  if (!pos) return false;
  const steps = Math.round(seconds * 15);
  for (let k = 0; k <= steps; k++) {
    const t = k / steps;
    const x = W * 0.75 + (pos.x - W * 0.75) * t, y = H * 0.7 + (pos.y - H * 0.7) * t;
    await evaluate(`(()=>{const c=document.getElementById('cursor');c.style.display='block';c.style.left='${x - 3}px';c.style.top='${y - 2}px';})()`);
    await shot(1 / 15);
  }
  return true;
}

// Scene list
await cardScene('title', [{ caption: '', hold: 4 }, { caption: 'A research tool for long-tail Solana tokens, built on CoinGecko on-chain data.', hold: 3.5 }]);
await cardScene('problem', [{ caption: '', hold: 6 }]);

await termScene([
  { caption: 'Paste a Solana mint address. No API key is needed: this run uses the keyless public API.' },
  { run: 'report', hold: 4, still: 'terminal' },
  { caption: 'Five API calls: four to CoinGecko on-chain endpoints, one to the token’s mint account on Solana.', hold: 4.5 },
  { caption: 'Every figure carries a tag: its fact ID and the API response (S1 to S5) it came from.', hold: 4.5 },
  { caption: 'Signals are mechanical checks against published thresholds. Here: thin liquidity, concentrated holders.', hold: 4.5 },
]);
await termScene([
  { caption: 'The report bundle keeps every API response byte for byte. verify re-checks the whole report offline.' },
  { run: 'verify', hold: 3.5 },
  { caption: 'rebuild goes further: it replays the saved responses offline and regenerates every fact and signal exactly.' },
  { run: 'rebuild', hold: 4 },
  { caption: 'Now forge one number: change the FDV in a copy of the report.' },
  { run: 'sed', hold: 0.6 },
  { run: 'tamper', hold: 1 },
  { caption: 'Verification fails and names the fact. A figure cannot be invented or edited without it showing.', hold: 5 },
]);

await termScene([
  { caption: 'Because snapshots are verifiable, you can track a token over time. diff compares an earlier report with today\u2019s.' },
  { run: 'diff', hold: 4.5 },
  { caption: 'Both bundles are verified first, and every before and after figure keeps its citation.', hold: 4 },
]);

await openApp(`address=${HERO}`);
await caption('No install needed: the same code runs as a static web page, live against the keyless API.');
await shot(4.5);
await smoothScroll(await yOf('In brief', 230), 1);
await still('report');
await caption('It opens with a brief assembled only from cited facts: every number keeps its citation chip.');
await shot(4.5);
await caption('Signals first, each with its figures, citation chips and the exact rule that raised it.');
await smoothScroll(await yOf('Signals', 20), 1);
await shot(3.5);
await caption('Market and liquidity: depth against valuation, pool spread, volume against depth.');
await smoothScroll(await yOf('Market'), 1.2);
await shot(3.5);
await caption('Holder concentration from CoinGecko token info, with the top-10 share and the developer wallet.');
await smoothScroll(await yOf('Holders'), 1.2);
await shot(3.5);
await caption('On Solana: mint and freeze authority read from the mint account, and cross-checked against CoinGecko.');
await smoothScroll(await yOf('On Solana'), 1.2);
await shot(4.5);
await caption('Click any citation chip...');
await smoothScroll(await yOf('Market'), 0.8);
const sel = '.cell:nth-child(5) .cite';
if (await moveCursorTo(sel)) {
  await shot(0.6);
  await evaluate(`document.querySelector(${JSON.stringify(sel)}).click()`);
  await sleep(1200);
  await evaluate(`document.getElementById('cursor').style.display='none'`);
  await still('ledger');
  await caption('...and the claims ledger opens at that fact: its formula and inputs, each traced to a source and JSON Pointer.');
  await shot(6);
}
await caption('Sources: each request, when it was fetched, and the SHA-256 of the saved response.');
await smoothScroll(await yOf('Sources'), 1.2);
await shot(4);

await openApp(`address=${PYUSD}`);
await caption('Token-2022 powers show up too. PayPal USD, a regulated stablecoin, carries several.');
await smoothScroll(await yOf('Signals', 20), 0.6);
await shot(4.5);
await caption('Permanent delegate, transfer hook, live mint and freeze authorities: read straight from the chain.');
await smoothScroll(await yOf('On Solana'), 1.2);
await shot(5);
await caption('Grounded shows who holds which powers. Whether that is acceptable is the reader’s call.');
await shot(3.5);

await openApp('scan=trending');
await smoothScroll(await yOf('What the screen says', 150), 0.8);
await still('scan');
await caption('Screen: today’s trending Solana pools, each checked for holders, liquidity and on-chain authorities.');
await shot(4.5);
await smoothScroll((await evaluate('window.scrollY')) + 240, 1);
await caption('Every cell is cited, so the screen is as checkable as a full report.');
await shot(4);

await termScene([
  { caption: 'MCP server: Claude Desktop or Claude Code drive Grounded with the user’s own model. No LLM key in this project.' },
  { run: 'mcp', hold: 4.5 },
  { caption: 'explain_fact traces any figure back to its formula, API response and JSON Pointer, so an agent can show its sources.', hold: 5.5 },
]);
await termScene([
  { caption: `${runs.tests.out.match(/# pass (\d+)/)?.[1] ?? 'All'} tests pass, offline, against real recorded API responses, including forged-report checks.` },
  { run: 'tests', hold: 4 },
]);
await cardScene('end', [{ caption: '', hold: 5.5 }]);

ws.close();
chrome.kill();
server.close();

// ---------- 5. Stitch
const list = frames.map((f) => `file '${f.file}'\nduration ${f.seconds.toFixed(3)}`).join('\n') + `\nfile '${frames.at(-1).file}'\n`;
writeFileSync(join(WORK, 'frames.txt'), list);
const total = frames.reduce((s, f) => s + f.seconds, 0);
console.error(`${frames.length} frames, ${total.toFixed(1)} s`);
execFileSync('ffmpeg', ['-y', '-hide_banner', '-loglevel', 'error', '-f', 'concat', '-safe', '0', '-i', join(WORK, 'frames.txt'),
  '-vf', `fps=30,scale=${W * SCALE}:${H * SCALE}:flags=lanczos,format=yuv420p`, '-c:v', 'libx264', '-preset', 'medium', '-crf', '20', '-movflags', '+faststart', OUT], { stdio: 'inherit' });
console.error(`wrote ${OUT}`);
