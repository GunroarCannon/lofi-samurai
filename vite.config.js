import { createHash } from 'node:crypto';
import { readFileSync, readdirSync, statSync, writeFileSync } from 'node:fs';
import { join, relative } from 'node:path';
import { defineConfig } from 'vite';

/** Only for the browser or the host: nothing the game asks for while it runs. */
const ASIDE = /^(index\.html|sw\.js|files\.json|vercel\.json|shots\/.*|\..*)$/;
/** After a build: a list of every file with its fingerprint and size, for the copy that plays offline (public/sw.js). */
const offlineList = () => ({
  name: 'offline-list', apply: 'build',
  closeBundle() {
    const files = {}, sum = (b) => createHash('sha256').update(b).digest('hex').slice(0, 12);
    const walk = (d) => { for (const n of readdirSync(d).sort()) { const p = join(d, n), r = relative('dist', p).replaceAll('\\', '/'); if (ASIDE.test(r) || n.startsWith('.')) continue; if (statSync(p).isDirectory()) walk(p); else { const b = readFileSync(p); files[r] = [sum(b), b.length]; } } };
    walk('dist');
    const html = readFileSync('dist/index.html', 'utf8'), build = sum(html + JSON.stringify(files));
    writeFileSync('dist/index.html', html.replace('<title>', `<meta name="build" content="${build}">\n<title>`));
    writeFileSync('dist/files.json', JSON.stringify({ build, files }));
  },
});
export default defineConfig({ plugins: [offlineList()] });
