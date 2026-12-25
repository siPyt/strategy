import { topics, sections, number } from '../src/app/components/manual/topics';
import { demoForTopic } from '../src/app/components/manual/demos';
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
    ...sections.map((s) => '- [' + s + '](#' + s.toLowerCase().replaceAll(' ', '-') + ')'),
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
