// Full-quality Meshy weapons and props -> public/weapons and public/props.
// Usage: node tools/pipeline/assets.mjs [name ...]   (no names: everything that has been downloaded)
import { execFileSync } from 'node:child_process';
import { existsSync, mkdirSync, rmSync, statSync } from 'node:fs';
import { resolve } from 'node:path';

const BLENDER = process.env.BLENDER ?? 'C:/Program Files/Blender Foundation/Blender 4.5/blender.exe';
const CLI = resolve('node_modules/@gltf-transform/cli/bin/cli.js');
const ASSETS = {
  katana: { kind: 'weapon', tris: 9000, tex: 1024, grip: 0.22 },
  cane: { kind: 'weapon', tris: 6000, tex: 1024, grip: 0.24 },
  hammer: { kind: 'weapon', tris: 9000, tex: 1024, grip: 0.2, wide: 'head' },
  harpoon: { kind: 'weapon', tris: 9000, tex: 1024, grip: 0.42, wide: 'head' },
  trident: { kind: 'weapon', tris: 10000, tex: 1024, grip: 0.4, wide: 'head' },
  candle: { kind: 'weapon', tris: 8000, tex: 1024, grip: 0.24, wide: 'head' },
  glove: { kind: 'weapon', tris: 8000, tex: 1024, grip: 0.02, wide: 'head' },
  torii: { kind: 'prop', tris: 12000, tex: 1024 },
  stonelantern: { kind: 'prop', tris: 7000, tex: 1024 },
  paperlantern: { kind: 'prop', tris: 5000, tex: 512 },
  pine: { kind: 'prop', tris: 16000, tex: 1024 },
  dummy: { kind: 'prop', tris: 14000, tex: 1024 },
  helmet: { kind: 'prop', tris: 9000, tex: 1024 },
  kasa: { kind: 'prop', tris: 9000, tex: 1024, wide: 'hollow' },
};

const names = process.argv.slice(2).length ? process.argv.slice(2) : Object.keys(ASSETS);
for (const name of names) {
  const a = ASSETS[name], src = `assets/source/full/${name}/meshy.glb`;
  if (!a) throw new Error(`unknown asset ${name}`);
  if (!existsSync(src)) { console.log(`${name}: not downloaded, skipped`); continue; }
  const work = resolve(`assets/work/${name}`), out = `public/${a.kind === 'weapon' ? 'weapons' : 'props'}`;
  mkdirSync(work, { recursive: true });
  mkdirSync(out, { recursive: true });
  const log = execFileSync(BLENDER, ['-b', '--factory-startup', '--python-exit-code', '1', '-P', 'tools/pipeline/prep_asset.py', '--',
    resolve(src), `${work}/prep.glb`, a.kind, String(a.tris), String(a.grip ?? 0), `${work}/preview.png`, a.wide ?? 'grip'], { encoding: 'utf8' });
  console.log(log.split('\n').filter((l) => l.startsWith('[prep]')).map((l) => `${name}: ${l.trim()}`).join('\n'));
  const run = (...args) => execFileSync(process.execPath, [CLI, ...args], { stdio: 'pipe' });
  run('resize', `${work}/prep.glb`, `${work}/1.glb`, '--width', String(a.tex), '--height', String(a.tex));
  run('webp', `${work}/1.glb`, `${work}/2.glb`, '--quality', '86');
  run('meshopt', `${work}/2.glb`, `${out}/${name}.glb`);
  for (const f of ['prep', '1', '2']) rmSync(`${work}/${f}.glb`, { force: true });
  console.log(`${name}: ${out}/${name}.glb ${(statSync(`${out}/${name}.glb`).size / 1024).toFixed(0)} KB`);
}
