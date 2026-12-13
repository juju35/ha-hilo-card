// ── Entity discovery ─────────────────────────────────────────────────────────
// The Hilo integration (dvd-dev/hilo) names its gateway sensors in French ("Defi Hilo", "Recompenses Hilo") and
// prefixes the cost sensors with the gateway's device name (`sensor.<gateway>_hilo_rate_current`): each role is found
// by the end of its entity id, the first match in the states, unless `entities:` names it.
export var HL_ROLES = {
  rewards: /^sensor\.(?:.+_)?recompenses_hilo$/,
  outdoor: /^sensor\.(?:.+_)?outdoor_weather_hilo$/,
  energy_low: /^sensor\.hilo_energy_total_low$/,
  energy_medium: /^sensor\.hilo_energy_total_medium$/,
  energy_high: /^sensor\.hilo_energy_total_high$/,
  // The utility meters' tariff select: the tier the integration counts in now (low, medium, high).
  tariff: /^select\.hilo_energy_total$/,
  rate_current: /^sensor\.(?:.+_)?hilo_rate_current$/,
  rate_low: /^sensor\.(?:.+_)?hilo_rate_low$/,
  rate_medium: /^sensor\.(?:.+_)?hilo_rate_medium$/,
  cost_total: /^sensor\.(?:.+_)?hilo_cost_total$/,
  // The smart meter's live power (`sensor.meter00_power`, in W), read by the gateway from the Hydro-Québec meter.
  power: /^sensor\.(?:.+_)?meter\d*_power$/,
};
// The roles the editor lets the user set (the others follow from these). `sensor.hilo_energy_total` is not one: it
// is the integration's lifetime counter (the source of the utility meters), the period's total is the tiers' sum.
export var HL_OVERRIDABLE = ['rewards', 'outdoor', 'energy_low', 'energy_medium', 'energy_high', 'rate_current', 'cost_total', 'power'];

// The challenge sensor: the configured one, else `sensor.defi_hilo`, else any sensor carrying `next_events`
// (a renamed entity).
export function hlFindChallenge(hass) {
  var states = hass?.states || {};
  if (states['sensor.defi_hilo']) return 'sensor.defi_hilo';
  return Object.keys(states).find((id) => id.startsWith('sensor.') && Array.isArray(states[id].attributes?.next_events)) || null;
}

export function hlFindRole(hass, role, overrides) {
  var id = overrides?.[role];
  if (id) return hass?.states?.[id] ? id : null;
  var re = HL_ROLES[role];
  return Object.keys(hass?.states || {}).find((k) => re.test(k)) || null;
}

// The per-device energy meters the integration creates, in either of its two layouts: one meter per device
// (`sensor.<device>_hilo_energy_total`, the single tariff "total"), or one per tier (`sensor.<device>_hilo_energy_low`,
// `_medium`, `_high`, switched by `select.<device>_hilo_energy`) summed here — both over the integration's meter period.
// The home total and its tier meters are left out. The meter of the consumption Hilo does not see
// (`unknown_source_tracker`) comes last, as "other loads" (also when listed in `rooms`). `rooms` (YAML) replaces the
// list: entity ids, or { entity, name } objects; a room's tariff select (`select.<device>_hilo_energy`) stands for its
// tier meters. Without that meter (the integration retires it), the card works the other loads out itself.
var HL_TIER_METER = /^sensor\.(.+)_hilo_energy_(low|medium|high)$/;
export function hlRooms(hass, rooms) {
  var states = hass?.states || {};
  var name = (id) => {
    var n = String(states[id]?.attributes?.friendly_name || id.replace(/^(sensor|select)\./, ''));
    return n.replace(/\s*hilo energy( total| low| medium| high)?\s*$/i, '').replace(/_hilo_energy(_total|_low|_medium|_high)?$/, '')
      .replace(/_/g, ' ').trim().replace(/^\S/, (x) => x.toUpperCase());
  };
  var tiers = (dev) => ['low', 'medium', 'high'].map((t) => `sensor.${dev}_hilo_energy_${t}`).filter((id) => states[id]);
  var room = (dev, entities, label) => ({ entity: entities[0], entities, name: label || name(entities[0]), other: /unknown_source_tracker/.test(dev) });
  if (Array.isArray(rooms)) {
    return rooms.map((r) => (typeof r === 'string' ? { entity: r } : r || {})).flatMap((r) => {
      var sel = /^select\.(.+)_hilo_energy$/.exec(r.entity || '');
      var ids = sel ? tiers(sel[1]) : states[r.entity] ? [r.entity] : [];
      return ids.length ? [room(sel ? sel[1] : r.entity, ids, r.name)] : [];
    });
  }
  var ids = Object.keys(states);
  var out = ids.filter((id) => /^sensor\..+_hilo_energy_total$/.test(id) && id !== 'sensor.hilo_energy_total')
    .map((id) => room(id, [id]));
  var seen = new Set(out.map((r) => r.entity.replace(/^sensor\.|_hilo_energy_total$/g, '')));
  for (var id of ids) {
    var m = HL_TIER_METER.exec(id);
    if (!m || m[1] === 'hilo_energy_total' || m[1].endsWith('_hilo_energy_total') || seen.has(m[1])) continue;
    seen.add(m[1]);
    out.push(room(m[1], tiers(m[1])));
  }
  return out.sort((a, b) => a.other - b.other);
}
