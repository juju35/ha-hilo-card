// ── Model and formatting ─────────────────────────────────────────────────────
// Hilo's peak events run from December 1 to March 31, at most 30 a winter.
export var HL_SEASON_EVENTS = 30;
export var HL_ACTIVE = ['pre_cold', 'appreciation', 'pre_heat', 'reduction', 'recovery'];
export var HL_COLORS = {
  scheduled: '#039be5', pre_cold: '#5c6bc0', appreciation: '#5c6bc0', pre_heat: '#f4511e', reduction: '#ffa600',
  recovery: '#43a047', completed: '#43a047', off: '#78909c', offseason: '#9e9e9e', unavailable: '#9e9e9e',
};
// Participation modes: the reduction's setback in °C.
export var HL_MODES = { moderate: 3, bold: 4, extreme: 6 };
// The integration's placeholder for a phase Hilo did not send (pyhilo: December 31, 2099).
var HL_NO_PHASE = 4000000000000;

// The time zone the dates are shown in: Home Assistant's server zone when the profile asks for it
// (`locale.time_zone: server`), else the browser's (undefined).
export function hlZone(hass) {
  return hass?.locale?.time_zone === 'server' && hass?.config?.time_zone ? hass.config.time_zone : undefined;
}

// The calendar day of `t` in `tz` as days since 1970, for "today" / "tomorrow" across time zones and clock changes.
export function hlDayNumber(t, tz) {
  var p = {};
  new Intl.DateTimeFormat('en-US', { timeZone: tz, year: 'numeric', month: 'numeric', day: 'numeric' }).formatToParts(new Date(t))
    .forEach((x) => { p[x.type] = Number(x.value); });
  return Math.round(Date.UTC(p.year, p.month - 1, p.day) / 86400000);
}

// In season: December to March (in `tz`).
export function hlInSeason(date, tz) {
  var m = Number(new Intl.DateTimeFormat('en-US', { timeZone: tz, month: 'numeric' }).format(date || new Date())) - 1;
  return m === 11 || m <= 2;
}

// A phase time (ISO string or Date) as milliseconds, null for a missing one or pyhilo's 2099 placeholder.
export function hlTime(v) {
  var t = v instanceof Date ? v.getTime() : Date.parse(v);
  return Number.isFinite(t) && t < HL_NO_PHASE ? t : null;
}

// The participation mode of an event or of the `mode` option: moderate, bold or extreme, else null (Hilo's
// "Unknown"). Hilo's names vary with the app's language (Modéré, Audacieux, Extrême…).
export function hlMode(value) {
  var v = String(value || '').toLowerCase();
  if (/extr/.test(v)) return 'extreme';
  if (/aud|bold|plus/.test(v)) return 'bold';
  if (/mod/.test(v)) return 'moderate';
  return null;
}

// The card's phase: the challenge sensor's state, `offseason` for an idle sensor from April to November,
// `unavailable` when the sensor is missing or unavailable.
export function hlPhase(state, events, now, tz) {
  var s = state?.state;
  if (!s || s === 'unavailable') return 'unavailable';
  if (s === 'on') s = 'reduction';
  if (!HL_COLORS[s]) s = events?.length ? 'scheduled' : 'off';
  if ((s === 'off' || s === 'completed') && !events?.length && !hlInSeason(now, tz)) return 'offseason';
  return s;
}

// The event shown: the first of `next_events` (sorted by pre-heat start) with its phase times as milliseconds.
export function hlEvent(state) {
  var e = (state?.attributes?.next_events || [])[0];
  if (!e) return null;
  var p = e.phases || {};
  var ph = {};
  ['pre_cold_start', 'appreciation_start', 'preheat_start', 'preheat_end', 'reduction_start', 'reduction_end', 'recovery_start', 'recovery_end']
    .forEach((k) => { ph[k] = hlTime(p[k]); });
  if (!ph.reduction_start || !ph.reduction_end) return null;
  ph.preheat_start = ph.preheat_start || ph.reduction_start;
  ph.recovery_start = ph.recovery_start || ph.reduction_end;
  ph.recovery_end = ph.recovery_end || ph.recovery_start;
  var num = (v) => (Number.isFinite(Number(v)) ? Number(v) : 0);
  return {
    phases: ph, mode: hlMode(e.mode), allowed: num(e.allowed_kWh), used: num(e.used_kWh), reward: num(e.reward),
    devices: e.total_devices == null ? null : num(e.total_devices), optOut: num(e.opt_out_devices),
    participating: e.participating !== false,
  };
}

// The winter in the reward sensor's history: the latest season, its number of events and its total.
export function hlSeason(rewards) {
  var hist = rewards?.attributes?.history;
  if (!Array.isArray(hist) || !hist.length) return null;
  var last = hist.reduce((a, b) => (String(b?.season) > String(a?.season) ? b : a), hist[0]);
  var events = Array.isArray(last?.events) ? last.events.length : Number(last?.events) || 0;
  return { label: String(last?.season ?? ''), events, total: Number(last?.totalReward) || 0 };
}

// The tariff tier now: the utility meters' tariff select when there is one (the integration switches it itself:
// low, medium past the daily threshold, high in a Flex D peak event), else the current rate matched against the tier
// rates (`high` above them both), else null.
export function hlTier(select, current, low, medium) {
  var s = String(select?.state || '').toLowerCase();
  if (s === 'low' || s === 'medium' || s === 'high') return s;
  var c = Number(current?.state), l = Number(low?.state), m = Number(medium?.state);
  if (!Number.isFinite(c) || !current) return null;
  if (Number.isFinite(l) && Math.abs(c - l) < 1e-6) return 'low';
  if (Number.isFinite(m) && Math.abs(c - m) < 1e-6) return 'medium';
  return Number.isFinite(l) && c > Math.max(l, Number.isFinite(m) ? m : 0) ? 'high' : 'low';
}

export function hlNum(v, lang, d = 1) {
  var n = Number(v);
  return Number.isFinite(n) ? n.toLocaleString(lang, { minimumFractionDigits: d, maximumFractionDigits: d }) : '–';
}

export function hlMoney(v, lang, currency) {
  var n = Number(v);
  if (!Number.isFinite(n)) return '–';
  try {
    return n.toLocaleString(lang, { style: 'currency', currency: currency || 'CAD', currencyDisplay: 'narrowSymbol' });
  } catch {
    return `${hlNum(n, lang, 2)} $`;
  }
}

// A clock time in Home Assistant's time format (12 / 24 h, else the language's own), in `tz`.
export function hlClock(t, lang, locale, tz) {
  var f = locale?.time_format;
  var opt = { hour: '2-digit', minute: '2-digit', timeZone: tz };
  if (f === '12') opt.hour12 = true;
  else if (f === '24') opt.hourCycle = 'h23';
  return new Date(t).toLocaleTimeString(lang, opt);
}

// The period of the integration's utility meters (`energy_meter_period`, daily by default), from their
// `meter_period` attribute: the text key of the period's total.
export function hlPeriodKey(meter) {
  var p = String(meter?.attributes?.meter_period || 'daily');
  return { daily: 'kwh_daily', weekly: 'kwh_weekly', monthly: 'kwh_monthly', yearly: 'kwh_yearly' }[p] || 'kwh_period';
}

// A power sensor's state as watts (its unit W, kW or MW), null when it is not a number.
export function hlWatts(state) {
  var n = Number(state?.state);
  if (!state || !Number.isFinite(n)) return null;
  var u = String(state.attributes?.unit_of_measurement || 'W');
  return n * (u === 'kW' ? 1000 : u === 'MW' ? 1e6 : 1);
}

// Watts as shown: whole watts under 1 kW, else kW with two decimals ([value, unit]).
export function hlPowerText(w, lang) {
  return Math.abs(w) < 1000 ? [hlNum(w, lang, 0), 'W'] : [hlNum(w / 1000, lang, 2), 'kW'];
}
