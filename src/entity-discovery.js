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

// The per-device energy meters the integration creates (`sensor.<device>_hilo_energy_total`: a utility meter with the
// single tariff "total", over the integration's meter period),
// the home total and the tier meters left out. The meter of the consumption Hilo does not see
// (`unknown_source_tracker`) comes last, as "other loads". `rooms` (YAML) replaces the list: entity ids, or
// { entity, name } objects.
export function hlRooms(hass, rooms) {
  var states = hass?.states || {};
  var name = (id) => {
    var n = String(states[id]?.attributes?.friendly_name || id.replace(/^sensor\./, ''));
    return n.replace(/\s*hilo energy( total)?\s*$/i, '').replace(/_hilo_energy_total$/, '').replace(/_/g, ' ').trim().replace(/^\S/, (x) => x.toUpperCase());
  };
  if (Array.isArray(rooms)) {
    return rooms.map((r) => (typeof r === 'string' ? { entity: r } : r || {}))
      .filter((r) => r.entity && states[r.entity])
      .map((r) => ({ entity: r.entity, name: r.name || name(r.entity), other: false }));
  }
  return Object.keys(states)
    .filter((id) => /^sensor\..+_hilo_energy_total$/.test(id) && id !== 'sensor.hilo_energy_total')
    .map((id) => ({ entity: id, name: name(id), other: /unknown_source_tracker/.test(id) }));
}
