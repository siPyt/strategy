import { topics, sections, number } from '../src/app/components/manual/topics';
import { demoForTopic } from '../src/app/components/manual/demos';
import { films } from '../src/app/components/manual/films';
import { startingForces } from '../src/app/services/game-data.service';
import { navalForces, shipSpecs } from '../src/app/services/navy.service';

// Keep the portable guide and the searchable in-game text on the same source.
export function fieldManual() {
  const lines = [
    '# How to play Battleground · World War 1939',
    '',
    'Start with **First campaign** for a guided two-army advance. Press **F1** or **?** in the game, or select **How to play**. The in-game guide pauses the clock and can check your current resources. Here, use Ctrl+F or Cmd+F to search for a command, rule or place.',
    '',
    '## Contents',
    '',
    '- [Movement and battle videos](#movement-and-battle-videos)',
    ...sections.map((s) => '- [' + s + '](#' + s.toLowerCase().replaceAll(' ', '-') + ')'),
    '',
    '## Movement and battle videos',
    '',
    'Press **F1 → Movement & battle videos**. Choose a lesson and press Play. Use **Pause after each step** to practice. Close the manual to try an order, then reopen the video library in the same tab to resume. The recordings use Germany with opening orders off.',
    '',
    ...films.map((film, i) => {
      const duration =
        Math.floor(film.seconds / 60) +
        ':' +
        String(Math.floor(film.seconds) % 60).padStart(2, '0');
      return (
        i +
        1 +
        '. [' +
        film.title +
        '](src/assets/lessons/' +
        film.id +
        '.mp4) · ' +
        duration +
        ' · ' +
        film.chapters.length +
        ' steps'
      );
    }),
    '',
  ];
  for (const section of sections) {
    lines.push('## ' + section, '');
    if (section === 'Countries')
      lines.push(
        'These are starting strengths for the scenario on 1 September 1939. Open Intelligence for sightings in your current campaign.',
        '',
      );
    for (const t of topics.filter((t) => t.section === section)) {
      lines.push('### ' + t.title, '');
      if (t.country) {
        const c = startingForces[t.country];
        lines.push(
          '**' +
            number(c.troops) +
            ' fielded** · ' +
            number(c.reserves) +
            ' reserves · Capital at ' +
            c.capital,
          '',
          '| Formation | Troops | Sector | Commander | Trait |',
          '| --- | ---: | --- | --- | --- |',
          ...c.commands.map(
            (u) => '| ' + [u.name, number(u.troops), u.at, u.commander, u.trait].join(' | ') + ' |',
          ),
          '',
        );
        const fleets = navalForces[t.country];
        if (fleets?.length) {
          lines.push(
            '| Fleet | Base | Commander | Warships |',
            '| --- | --- | --- | --- |',
            ...fleets.map(
              ([fname, adm, port, ships]) =>
                '| ' +
                [
                  fname,
                  port,
                  adm,
                  ships.map(([sname, hull]) => `${sname} (${shipSpecs[hull].code})`).join(', '),
                ].join(' | ') +
                ' |',
            ),
            '',
          );
        }
      } else {
        const film = films.find((f) => f.topics.includes(t.id));
        if (film)
          lines.push('**Watch** [' + film.title + '](src/assets/lessons/' + film.id + '.mp4)', '');
        const demo = demoForTopic(t.id);
        if (demo) {
          lines.push(
            `![${demo.badge.replace('Tactical Demo · ', 'Video Walkthrough · ')}](src/assets/demos/${demo.kind}.svg)`,
            '',
          );
        }
        lines.push(...t.steps.map((step, i) => i + 1 + '. ' + step), '', '> ' + t.note, '');
      }
    }
  }
  return lines.join('\n');
}
