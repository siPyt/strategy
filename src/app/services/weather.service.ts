import { Game, Sector, Weather, now } from '../models/game.types';
import { geographic } from '../models/world';

const deg = 180 / Math.PI;

function coords(p: Sector): { lat: number; lon: number; alpine: boolean } {
  const [rlat, rlon] = geographic(p);
  const lat = p.lat ?? rlat * deg;
  const rawLon = p.lon ?? rlon * deg;
  const lon = ((((rawLon + 180) % 360) + 360) % 360) - 180;
  const alpine = p.terrain === 'mountain' || (p.elevation ?? 0) >= 1500;
  return { lat, lon, alpine };
}

function isArid(lat: number, lon: number, alpine: boolean): boolean {
  if (alpine) return false;
  // Sahara, North Africa, Sinai, Levant, Arabia & Mesopotamia
  if (lat >= 13 && lat <= 33.5 && lon >= -17 && lon <= 61) return true;
  // Interior & Western Australian Outback
  if (lat >= -31 && lat <= -19 && lon >= 114 && lon <= 141) return true;
  // Mojave / Sonoran Southwest
  if (lat >= 24 && lat <= 36 && lon >= -117 && lon <= -103) return true;
  return false;
}

function isMonsoon(lat: number, lon: number, arid: boolean): boolean {
  if (arid) return false;
  return (lat >= -11 && lat <= 27 && lon >= 70 && lon <= 155) || Math.abs(lat) < 10;
}

/** Human-readable climate zone for sector inspection. */
export function climateZone(p: Sector): string {
  const { lat, lon, alpine } = coords(p);
  if (alpine) return 'alpine';
  const arid = isArid(lat, lon, alpine);
  if (arid) return 'arid desert';
  if (Math.abs(lat) >= 57) return 'subarctic';
  if (isMonsoon(lat, lon, arid)) return 'tropical monsoon';
  if (lat >= 30 && lat <= 44 && lon >= -9 && lon <= 42) return 'mediterranean';
  if (lat >= 36 && lat <= 66 && lon >= 14 && lon <= 138) return 'continental';
  return 'temperate';
}

// Neighboring sectors share moving weather fronts modulated by real latitude, hemisphere season,
// Russian/continental Rasputitsa, Indo-Pacific monsoons and arid desert belts.
export function weather(g: Game) {
  const month = now(g).getUTCMonth();
  const northWinter = month === 11 || month <= 1;
  const northShoulder = month === 10 || month === 2;
  const southWinter = month >= 5 && month <= 7;

  for (const p of Object.values(g.land)) {
    const { lat, lon, alpine } = coords(p);
    const arid = isArid(lat, lon, alpine);
    const monsoon = isMonsoon(lat, lon, arid);

    const x = Math.floor((p.x - g.hour * 1.8) / 390),
      y = Math.floor(p.y / 340);
    const value =
      Math.abs(Math.sin(x * 13.1 + y * 21.71 + Math.floor(g.hour / 120) * 67.2) * 5371) % 1;

    if (arid) {
      // North African & Arabian desert: dry clear skies with rare coastal squalls or sand-haze fog.
      p.weather = value < 0.05 ? (p.coast ? 'Storm' : 'Fog') : 'Clear';
      continue;
    }

    const canBlizzard =
      (northWinter && (lat >= 43 || (alpine && lat >= 30))) ||
      (northShoulder && (lat >= 55 || (alpine && lat >= 40))) ||
      (southWinter && (lat <= -41 || (alpine && lat <= -27)));

    const deepRussianWinter = northWinter && lat >= 50 && lon >= 22 && lon <= 138;
    const rasputitsa =
      [2, 3, 9, 10].includes(month) && lat >= 36 && lat <= 66 && lon >= 14 && lon <= 138;
    const wetMonsoon =
      monsoon &&
      ((lat >= 0 && [5, 6, 7, 8].includes(month)) || (lat < 0 && [11, 0, 1, 2].includes(month)));

    let sky: Weather = 'Clear';
    if (value < 0.13 || (deepRussianWinter && value < 0.22)) {
      sky = canBlizzard ? 'Blizzard' : 'Storm';
    } else if (wetMonsoon && p.coast && value < 0.22) {
      sky = 'Storm';
    } else if (value < 0.21 && !monsoon) {
      sky = 'Fog';
    } else if ((rasputitsa && value < 0.47) || (wetMonsoon && value < 0.43)) {
      sky = 'Mud';
    }
    p.weather = sky;
  }
}
