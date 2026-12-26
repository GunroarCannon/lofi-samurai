// The words in the game are the words in story.txt, letter for letter.
import { expect, it } from 'vitest';
import file_ from '../story.txt?raw';
import { ROSTER } from './sim/moves';
import { LEGEND, STORY, WHOLE_STORY } from './story';

const text = file_.replace(/\r/g, '');
const NAMES: Record<string, string> = { LOFI: 'lofi', FUD: 'fud', BLUB: 'blub', SUDENG: 'sudeng', WALRUS: 'walrus', 'BLAST GIRL': 'blast', BEAR: 'bear', 'TRY-HARD': 'tryhard', 'TRY-HARDER': 'harder' };
it('says exactly what story.txt says, in the same order', () => {
  const file = [...text.replace(/^.*\n/, '').matchAll(/^(?:\+ )?([A-Z][A-Z -]+): ?(.+)$/gm)].filter((m) => NAMES[m[1]!]).map((m) => `${NAMES[m[1]!]}: ${m[2]!.replace(' (now fomo)', '').trim()}`);
  const game = WHOLE_STORY.flatMap((c) => [...c.before, ...(c.lit ?? []), ...c.after]).filter(([who]) => who !== '*').map(([who, t]) => `${who === 'fomo' ? 'fud' : who}: ${t}`);
  expect(game).toEqual(file);
});
it('tells the legend as it is written', () => { const flat = text.replace(/\s+/g, ' '); for (const l of LEGEND) expect(flat).toContain(l); });
it('only sends him to fighters who exist', () => { for (const c of STORY) for (const who of [c.foe, c.meets, ...[...c.before, ...(c.lit ?? []), ...c.after].map(([w]) => w)]) if (who && who !== '*') expect(ROSTER).toHaveProperty(who); });
