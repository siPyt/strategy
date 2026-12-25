import { topics } from './topics';

const ignore = new Set(
  'how do does can cant cannot could you did to the a an and for of by i is it are my in get more what why where when were me have need with on if we our they their your'.split(
    ' ',
  ),
);
const forms: Record<string, string> = {
  armies: 'army',
  raising: 'raise',
  raised: 'raise',
  rules: 'rule',
  attacking: 'attack',
  attacked: 'attack',
  attacks: 'attack',
  fighting: 'fight',
  fights: 'fight',
  recruiting: 'recruit',
  recruitment: 'recruit',
  countries: 'country',
  winning: 'win',
  building: 'build',
  units: 'unit',
  troops: 'troop',
  soldiers: 'soldier',
  supplies: 'supply',
  surrounded: 'encircled',
  encirclements: 'encirclement',
};

function words(text: string) {
  return text
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f'’,]/g, '')
    .replace(/ł/g, 'l')
    .split(/[^a-z0-9]+/)
    .filter((word) => word && !ignore.has(word))
    .map((word) => (Object.hasOwn(forms, word) ? forms[word] : word));
}

const entries = topics.map((topic) => ({
  topic,
  fields: [
    words(topic.title),
    words(topic.section + ' ' + topic.keywords),
    words([...topic.steps, topic.note].join(' ')),
  ],
}));

// Each meaningful query word must match. Rank exact titles before aliases and body text.
export function searchManual(query: string, section = '') {
  const raw = query.trim().toLowerCase();
  const terms = [...new Set(words(query))];
  const results = [];
  for (const { topic, fields } of entries) {
    if (section && topic.section !== section) continue;
    let score = raw.length >= 4 && topic.title.toLowerCase().includes(raw) ? 5 : 0;
    let matches = true;
    for (const word of terms) {
      const points = fields.map((field, i) => {
        if (field.includes(word)) return [12, 7, 4][i];
        if (word.length >= 2 && field.some((w) => w.startsWith(word))) return [8, 5, 2][i];
        return 0;
      });
      const best = Math.max(...points);
      if (!best) {
        matches = false;
        break;
      }
      // A term that also occurs in the visible instructions beats a tag alone.
      score += best + (points[2] === 4 ? 1 : 0);
    }
    if (matches) results.push({ topic, score });
  }
  return results.sort((a, b) => b.score - a.score).map((item) => item.topic);
}
