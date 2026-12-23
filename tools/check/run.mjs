// Several picture runs at once, then one contact sheet each.
// Usage: node tools/check/run.mjs <outDir> <runs.json>   runs: { name: { path?, w?, h?, phone?, cols?, cell?, steps: [...] } }
// In a step, { "lab": "Hundred Cuts" } presses the lab button with that label; the page helper `L` is window.__lofi.
import { spawn } from 'node:child_process';
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
const [out, file, only] = process.argv.slice(2);
const runs = Object.entries(JSON.parse(readFileSync(file, 'utf8'))).filter(([n]) => !only || only.split(',').includes(n));
const node = (args) => new Promise((ok) => { const p = spawn(process.execPath, args); let s = ''; p.stdout.on('data', (d) => { s += d; }); p.stderr.on('data', (d) => { s += d; }); p.on('exit', (c) => ok([c, s])); });
const one = async ([name, r]) => {
  const dir = join(out, name), steps = join(out, `${name}.json`);
  mkdirSync(dir, { recursive: true });
  writeFileSync(steps, JSON.stringify(r.steps.map(({ lab, js, tab, ...s }) => ({ ...s, js: `(()=>{const L=__lofi;const press=(t)=>{const q=[...document.querySelectorAll('.lab .list button')].find(e=>e.firstChild.textContent===t);if(!q)throw new Error('no button '+t);q.click();};const until=(f,n=300)=>{let i=0;L.quick=true;while(!f(L.game)&&i++<n)L.advance(1);L.quick=false;L.advance(1);return i;};${tab ? `[...document.querySelectorAll('.lab .tabs button')].find(b=>b.textContent===${JSON.stringify(tab)}).click();` : ''}${lab ? `press(${JSON.stringify(lab)});` : ''}${js ?? 'return null'}})()` }))));
  const [, log] = await node(['tools/check/shot.mjs', dir, steps, r.path ?? '/', String(r.w ?? 1280), String(r.h ?? 720), ...(r.phone ? ['phone'] : [])]);
  const shots = r.steps.filter((s) => s.shot).map((s) => join(dir, `${s.shot}.jpg`)).filter(existsSync);
  const [code, err] = await node(['tools/check/sheet.mjs', join(out, `${name}.jpg`), String(r.cols ?? 3), String(r.cell ?? 560), ...shots]);
  console.log(`--- ${name}\n${log.trim()}${code ? `\nsheet failed: ${err.slice(0, 300)}` : ''}`);
};
// three browsers at a time: more would starve each other on one graphics chip
for (let i = 0; i < runs.length; i += 3) await Promise.all(runs.slice(i, i + 3).map(one));
