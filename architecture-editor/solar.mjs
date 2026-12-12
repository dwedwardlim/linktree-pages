// Approximate survey locations. Model axes follow the named glazing in scene.mjs.
const sites = {
  'church-of-light': [34.818,135.536,'Asia/Tokyo'],
  farnsworth: [41.635, -88.5357, 'America/Chicago'],
  'glass-house': [41.1424, -73.5294, 'America/New_York'],
  'barcelona-pavilion': [41.3706, 2.15, 'Europe/Madrid'],
};
const rad = Math.PI / 180;
export function localDate(id) {
  return new Intl.DateTimeFormat('sv-SE', {timeZone: sites[id][2]}).format(new Date());
}
export function validDate(value) {
  return typeof value === 'string' && /^(19|20|21)\d\d-\d\d-\d\d$/.test(value)
    && Number.isFinite(Date.parse(value)) && new Date(value).toISOString().slice(0,10) === value;
}
export function clockLabel(minutes) {
  return [Math.floor(minutes/60), minutes%60].map(n=>String(n).padStart(2,'0')).join(':');
}
const offsets = new Map();
function zoneMinutes(zone, date, minutes) {
  // Derive the UTC offset at the site, including daylight saving time.
  const key = [zone,date,Math.floor(minutes/60)].join('/');
  if (offsets.has(key)) return offsets.get(key);
  const wall = Date.parse(date) + minutes * 60000;
  const formatter = new Intl.DateTimeFormat('en-US',{timeZone:zone,year:'numeric',month:'numeric',day:'numeric',hour:'numeric',minute:'numeric',hourCycle:'h23'});
  let offset = 0;
  for (let i=0; i<2; i++) {
    const utc = wall-offset*60000;
    const parts = Object.fromEntries(formatter.formatToParts(utc).map(({type,value})=>[type,Number(value)]));
    offset = (Date.UTC(parts.year,parts.month-1,parts.day,parts.hour,parts.minute)-utc)/60000;
  }
  if (offsets.size > 256) offsets.clear();
  offsets.set(key, offset);
  return offset;
}

// NOAA fractional-year solar equations, east-positive longitude.
export function sunAt(id, date, minutes) {
  const [latitude,longitude,zone] = sites[id];
  const year = Number(date.slice(0,4));
  const start = Date.UTC(year,0,1);
  const days = (Date.UTC(year+1,0,1)-start)/86400000;
  const gamma = 2*Math.PI/days*((Date.parse(date)-start)/86400000 + minutes/1440 - .5);
  const c = Math.cos, s = Math.sin;
  const eq = 229.18*(.000075+.001868*c(gamma)-.032077*s(gamma)-.014615*c(2*gamma)-.040849*s(2*gamma));
  const dec = .006918-.399912*c(gamma)+.070257*s(gamma)-.006758*c(2*gamma)+.000907*s(2*gamma)-.002697*c(3*gamma)+.00148*s(3*gamma);
  const ha = ((minutes+eq+4*longitude-zoneMinutes(zone,date,minutes))/4-180)*rad;
  const lat = latitude*rad;
  const east = -c(dec)*s(ha);
  const south = s(lat)*c(dec)*c(ha)-c(lat)*s(dec);
  const up = s(lat)*s(dec)+c(lat)*c(dec)*c(ha);
  const altitude = Math.asin(up)/rad;
  // Chapel +X points toward the altar, approximately southeast.
  const position = id==='church-of-light' ? [(east+south)*Math.SQRT1_2,up,(south-east)*Math.SQRT1_2]
    : id==='glass-house' ? [south,up,-east] : [east,up,south];
  return {altitude,position,night:up<=0};
}
