// Days are 'YYYY-MM-DD' strings. Arithmetic runs on UTC midnight, so it never meets a clock change.
const DAY = 86400000;
const toMs = day => Date.parse(`${day}T00:00:00Z`);
const toDay = ms => new Date(ms).toISOString().slice(0, 10);
const weekday = day => new Date(toMs(day)).getUTCDay(); // Sunday is 0

export const DAY_NAMES = ['السبت', 'الأحد', 'الاثنين', 'الثلاثاء', 'الأربعاء', 'الخميس'];

export const isDay = value => typeof value === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(value)
  && !Number.isNaN(toMs(value)) && toDay(toMs(value)) === value;
export const isMonth = value => typeof value === 'string' && isDay(`${value}-01`);

export const addDays = (day, n) => toDay(toMs(day) + n * DAY);
export const isFriday = day => weekday(day) === 5;
// Saturday is 0 and Thursday is 5. Friday, 6, belongs to the week that just ended.
export const dayIndex = day => (weekday(day) + 1) % 7;
export const weekStart = day => addDays(day, -dayIndex(day));
export const weekDays = day => {
  const start = weekStart(day);
  return DAY_NAMES.map((_, i) => addDays(start, i));
};
export const dayName = day => DAY_NAMES[dayIndex(day)] ?? 'الجمعة';

export const monthOf = week => addDays(week, 5).slice(0, 7);
export function weeksOf(month) {
  const weeks = [];
  for (let week = weekStart(addDays(`${month}-01`, -7)); monthOf(week) <= month; week = addDays(week, 7)) {
    if (monthOf(week) === month) weeks.push(week);
  }
  return weeks;
}
export const addMonths = (month, n) => {
  const [year, number] = month.split('-').map(Number);
  return new Date(Date.UTC(year, number - 1 + n, 1)).toISOString().slice(0, 7);
};

const formats = new Map();
export function localNow(ms, zone) {
  if (!formats.has(zone)) {
    formats.set(zone, new Intl.DateTimeFormat('en-CA', {
      timeZone: zone, year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', hourCycle: 'h23'
    }));
  }
  const part = Object.fromEntries(formats.get(zone).formatToParts(ms).map(p => [p.type, p.value]));
  return { day: `${part.year}-${part.month}-${part.day}`, hour: Number(part.hour) };
}

export function isZone(zone) {
  try {
    new Intl.DateTimeFormat('en', { timeZone: zone });
    return typeof zone === 'string' && zone !== '';
  } catch {
    return false;
  }
}

export const showDay = day => day.split('-').reverse().join('/');

const clocks = new Map();
export function showTime(ms, zone) {
  if (!clocks.has(zone)) clocks.set(zone, new Intl.DateTimeFormat('en-GB', { timeZone: zone, day: '2-digit', month: '2-digit', year: 'numeric', hour: '2-digit', minute: '2-digit', hourCycle: 'h23' }));
  return clocks.get(zone).format(ms).replace(',', '');
}

const MONTHS = ['كانون الثاني', 'شباط', 'آذار', 'نيسان', 'أيار', 'حزيران', 'تموز', 'آب', 'أيلول', 'تشرين الأول', 'تشرين الثاني', 'كانون الأول'];
export const showMonth = month => `${MONTHS[Number(month.slice(5)) - 1]} ${month.slice(0, 4)}`;
export const showWeek = week => `${showDay(week)} – ${showDay(addDays(week, 5))}`;
