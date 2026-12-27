import { it, expect } from 'vitest';
import { readFileSync } from 'node:fs';
import { films } from '../src/app/components/manual/films';
import { topics } from '../src/app/components/manual/topics';

it('keeps the training library aligned with its playable files and manual topics', () => {
  const topicIds = new Set(topics.map((t) => t.id));
  const shortcuts = films.flatMap((f) => f.topics);
  expect(new Set(shortcuts).size).toBe(shortcuts.length);
  for (const id of shortcuts) expect(topicIds.has(id), id).toBe(true);
  for (const film of films) {
    const mp4 = readFileSync('src/assets/lessons/' + film.id + '.mp4');
    expect(mp4.subarray(4, 8).toString()).toBe('ftyp');
    expect(mp4.indexOf('moov')).toBeLessThan(mp4.indexOf('mdat'));
    expect(mp4.includes('avc1')).toBe(true);
    expect(mp4.includes('mp4a')).toBe(true);
  }
});
it('gives every chapter readable instructions and a distinct seek position', () => {
  for (const { chapters, seconds } of films) {
    expect(chapters[0].at).toBe(0);
    expect(chapters.length).toBeGreaterThanOrEqual(10);
    for (const [i, s] of chapters.entries()) {
      expect((chapters[i + 1]?.at ?? seconds) - s.at).toBeGreaterThan(3);
      expect(s.heading.length).toBeGreaterThan(5);
      expect(s.caption.split(' ').length).toBeGreaterThanOrEqual(8);
    }
  }
});
