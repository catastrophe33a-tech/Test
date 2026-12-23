// Map projections shared by plates.mjs (the printed pictures) and build.mjs (the lines, pins and labels on top of them).
import {readFileSync} from 'node:fs';
import {geoAlbersUsa, geoMercator, geoPath} from 'd3-geo';
import {feature} from 'topojson-client';

const topo = JSON.parse(readFileSync(new URL('./node_modules/world-atlas/countries-10m.json', import.meta.url)));
export const countries = feature(topo, topo.objects.countries).features;
export const PLACE = {baghdad: [44.36, 33.31], basra: [47.78, 30.51], batha: [45.95, 31.12], jurf: [44.21, 32.86], tehran: [51.39, 35.69], washington: [-77.04, 38.91]};
export const highway = {type: 'LineString', coordinates: JSON.parse(readFileSync(new URL('./data/highway.json', import.meta.url)))};
const view = (w, h, center, scale, at, glow, line) => ({w, h, glow, line, proj: geoMercator().center(center).scale(scale).translate(at)});
export const MAPS = {
  wide: view(1240, 2080, [43.75, 33.15], 5700, [620, 930], PLACE.batha, 3), // all of Iraq
  close: view(1500, 2400, PLACE.batha, 19000, [750, 1120], PLACE.batha, 6), // Dhi Qar, centred on Batha
};
/* whole countries for the reactions part, each in its own w x h frame */
export const SHAPES = {w: 1080, h: 1000};
const FRAME = {iran: ['364', geoMercator(), 'tehran'], usa: ['840', geoAlbersUsa(), 'washington'], iraq: ['368', geoMercator(), 'baghdad']};
export const shape = (k) => {
  const [id, proj, city] = FRAME[k], land = countries.find((c) => c.id === id);
  proj.fitExtent([[60, 60], [SHAPES.w - 60, SHAPES.h - 60]], land);
  return {d: geoPath(proj).digits(1)(land), city: proj(PLACE[city]).map(Math.round)};
};
