import { Game, now, Weather } from '../models/game.types';

// Neighboring sectors share a front moving east every few days.
export function weather(g: Game) {
  const month = now(g).getUTCMonth(),
    winter = month < 2 || month === 11;
  for (const p of Object.values(g.land)) {
    const x = Math.floor((p.x - g.hour * 1.8) / 390),
      y = Math.floor(p.y / 340);
    const value =
      Math.abs(Math.sin(x * 13.1 + y * 21.71 + Math.floor(g.hour / 120) * 67.2) * 5371) % 1;
    let sky: Weather = 'Clear';
    if (value < 0.12) sky = winter && p.y < 400 ? 'Blizzard' : 'Storm';
    else if (value < 0.21) sky = 'Fog';
    else if ([2, 3, 9, 10].includes(month) && value < 0.47 && p.x > 200) sky = 'Mud';
    p.weather = sky;
  }
}
