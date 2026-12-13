import assert from "node:assert/strict";
import { readdirSync, readFileSync } from "node:fs";
import { test } from "node:test";
import { loadCard } from "./load.mjs";
import { source } from "./source.mjs";

const {
  HiloCard, HiloMiniCard, HlI18n, hlLang, hlT, hlPhase, hlEvent, hlMode, hlSeason, hlTier, hlRooms, hlFindChallenge, hlFindRole,
  hlInSeason, hlTime, hlSceneSvg, hlMorph, HL_EDITOR_DEFAULTS, hlDayNumber, hlPeriodKey, hlZone, customElements,
} = loadCard("hilo-card.js", [
  "HiloCard", "HiloMiniCard", "HlI18n", "hlLang", "hlT", "hlPhase", "hlEvent", "hlMode", "hlSeason", "hlTier", "hlRooms",
  "hlFindChallenge", "hlFindRole", "hlInSeason", "hlTime", "hlSceneSvg", "hlMorph", "HL_EDITOR_DEFAULTS", "hlDayNumber", "hlPeriodKey", "hlZone",
], { CustomEvent: class { constructor(type, init) { this.type = type; Object.assign(this, init); } } });

const st = (state, attributes = {}) => ({ state, attributes, last_updated: new Date().toISOString() });
const H = 3600000;
// An event of the Hilo integration (pyhilo's Event.as_dict), its reduction starting `h` hours from now (or at the
// time `at`, in ms).
const event = (h, extra = {}, at = Date.now() + h * H) => {
  const t = (x) => new Date(at + (x - h) * H).toISOString();
  return {
    event_id: 1, participating: true, mode: "Extrême", total_devices: 10, opt_out_devices: 2, allowed_kWh: 5, used_kWh: 2, reward: 0,
    phases: { preheat_start: t(h - 2), preheat_end: t(h), reduction_start: t(h), reduction_end: t(h + 4), recovery_start: t(h + 4), recovery_end: t(h + 5),
      pre_cold_start: "2099-12-31T00:00:00+00:00", appreciation_start: "2099-12-31T00:00:00+00:00" },
    ...extra,
  };
};
const hassWith = (state, events, extra = {}) => ({
  language: "en", locale: { language: "en", time_format: "24" }, config: { currency: "CAD" }, themes: { darkMode: false },
  states: { "sensor.defi_hilo": st(state, { next_events: events }), ...extra },
});
const html = (Card, config, hass) => {
  const card = new Card();
  card.setConfig({ type: "custom:hilo-card", ...config });
  card.hass = hass;
  return card.shadowRoot.innerHTML;
};

test("both cards and the editor are registered for the card picker", () => {
  for (const tag of ["hilo-card", "hilo-mini-card", "hilo-card-editor"]) assert.ok(customElements.get(tag), tag);
});

test("I18N parity: every language has exactly the English keys and placeholders", () => {
  const ref = HlI18n.en;
  const holes = (v) => (String(v).match(/\{\w+\}/g) || []).sort();
  for (const lang of ["fr", "de", "es", "sr", "sr-Latn", "it", "nl", "pt", "pl", "ro", "da", "sv", "bg", "ru", "uk", "hu", "sk", "cs", "sl", "lv", "el"]) {
    assert.ok(HlI18n[lang], lang);
    assert.deepEqual(Object.keys(HlI18n[lang]).sort(), Object.keys(ref).sort(), lang);
    for (const k of Object.keys(ref)) {
      assert.deepEqual(holes(HlI18n[lang][k]), holes(ref[k]), `${lang}.${k}`);
      assert.ok(String(HlI18n[lang][k]).trim(), `${lang}.${k} is empty`);
    }
  }
});

test("Serbian: no Latin letters in sr (apart from Hilo, kWh and entity ids), no Cyrillic in sr-Latn", () => {
  const ok = /\b(Hilo|kWh|sensor\.defi_hilo)\b|\{\w+\}/g;
  for (const [k, v] of Object.entries(HlI18n.sr)) assert.ok(!/[A-Za-z]/.test(v.replace(ok, "")), `sr.${k}: ${v}`);
  for (const [k, v] of Object.entries(HlI18n["sr-Latn"])) assert.ok(!/[\u0400-\u04ff]/.test(v), `sr-Latn.${k}: ${v}`);
});

test("language: the full code when known, else its base, else English; placeholders filled", () => {
  assert.equal(hlLang("fr-CA"), "fr");
  assert.equal(hlLang("sr-Latn"), "sr-Latn");
  assert.equal(hlLang("ja"), "en");
  assert.equal(hlT("fr", "devices", { n: 12 }), "12 appareils pilotés");
});

test("mode: Hilo's names in any language, Unknown left out", () => {
  assert.equal(hlMode("Extrême"), "extreme");
  assert.equal(hlMode("Audacieux"), "bold");
  assert.equal(hlMode("Bold"), "bold");
  assert.equal(hlMode("Modéré"), "moderate");
  assert.equal(hlMode("Unknown"), null);
  assert.equal(hlMode("auto"), null);
});

test("phase times: pyhilo's 2099 placeholder counts as no phase", () => {
  assert.equal(hlTime("2099-12-31T00:00:00+00:00"), null);
  assert.equal(hlTime("garbage"), null);
  assert.equal(hlTime("2026-12-08T21:00:00Z"), Date.parse("2026-12-08T21:00:00Z"));
});

test("event: phases in ms, mode, allowance, devices; missing pre-heat falls back to the reduction", () => {
  const e = hlEvent(st("scheduled", { next_events: [event(10)] }));
  assert.equal(e.mode, "extreme");
  assert.equal(e.allowed, 5);
  assert.equal(e.devices, 10);
  assert.equal(e.optOut, 2);
  assert.equal(e.phases.pre_cold_start, null);
  assert.equal(e.phases.reduction_end - e.phases.reduction_start, 4 * H);
  const bare = event(10);
  delete bare.phases.preheat_start;
  assert.equal(hlEvent(st("scheduled", { next_events: [bare] })).phases.preheat_start, hlEvent(st("x", { next_events: [bare] })).phases.reduction_start);
  assert.equal(hlEvent(st("off", { next_events: [] })), null);
});

test("phase: the sensor's state, `on` as reduction, off season when idle from April to November", () => {
  const dec = new Date("2026-12-15T12:00:00");
  const jul = new Date("2026-07-15T12:00:00");
  assert.equal(hlPhase(st("reduction"), [{}], dec), "reduction");
  assert.equal(hlPhase(st("on"), [{}], dec), "reduction");
  assert.equal(hlPhase(st("off"), [], dec), "off");
  assert.equal(hlPhase(st("off"), [], jul), "offseason");
  assert.equal(hlPhase(st("scheduled"), [{}], jul), "scheduled");
  assert.equal(hlPhase(st("unavailable"), [], dec), "unavailable");
  assert.equal(hlPhase(undefined, [], dec), "unavailable");
  assert.equal(hlPhase(st("weird"), [{}], dec), "scheduled");
  assert.equal(hlInSeason(new Date("2026-03-31T12:00:00")), true);
  assert.equal(hlInSeason(new Date("2026-04-01T12:00:00")), false);
});

test("season: the latest season of the reward history, its events and total", () => {
  const s = hlSeason(st("10", { history: [{ season: 2025, events: [1, 2, 3], totalReward: 12.5 }, { season: 2024, events: [1], totalReward: 4 }] }));
  assert.deepEqual({ ...s }, { label: "2025", events: 3, total: 12.5 });
  assert.equal(hlSeason(st("0", {})), null);
});

test("tier: the tariff select first, else the current rate matched against the tier rates", () => {
  assert.equal(hlTier(st("medium"), st("0.4521"), st("0.0458"), st("0.0707")), "medium");
  assert.equal(hlTier(st("unknown"), st("0.0458"), st("0.0458"), st("0.0707")), "low");
  assert.equal(hlTier(undefined, st("0.0707"), st("0.0458"), st("0.0707")), "medium");
  assert.equal(hlTier(undefined, st("0.4521"), st("0.0458"), st("0.0707")), "high");
  assert.equal(hlTier(undefined, undefined, st("0.0458"), st("0.0707")), null);
});

test("period: the meters' meter_period names the total, a day by default", () => {
  assert.equal(hlPeriodKey(st("1", { meter_period: "weekly" })), "kwh_weekly");
  assert.equal(hlPeriodKey(st("1", {})), "kwh_daily");
  assert.equal(hlPeriodKey(st("1", { meter_period: "quarter-hourly" })), "kwh_period");
});

test("time zone: the server's when the profile asks for it; calendar days across zones", () => {
  assert.equal(hlZone({ locale: { time_zone: "server" }, config: { time_zone: "America/Toronto" } }), "America/Toronto");
  assert.equal(hlZone({ locale: { time_zone: "local" }, config: { time_zone: "America/Toronto" } }), undefined);
  const t = Date.parse("2026-12-09T03:00:00Z"); // 22:00 on the 8th in Quebec, 04:00 on the 9th in Paris
  assert.equal(hlDayNumber(t, "Europe/Paris") - hlDayNumber(t, "America/Toronto"), 1);
  assert.equal(hlInSeason(new Date("2026-04-01T02:00:00Z"), "America/Toronto"), true);
  assert.equal(hlInSeason(new Date("2026-04-01T02:00:00Z"), "Europe/Paris"), false);
});

test("discovery: the challenge sensor, a renamed one by its next_events, roles behind the gateway's prefix", () => {
  assert.equal(hlFindChallenge({ states: { "sensor.defi_hilo": st("off") } }), "sensor.defi_hilo");
  assert.equal(hlFindChallenge({ states: { "sensor.my_challenge": st("off", { next_events: [] }) } }), "sensor.my_challenge");
  const hass = { states: { "sensor.bureau_hilo_gateway_hilo_rate_current": st("0.1"), "sensor.hilo_energy_total_low": st("1"), "select.hilo_energy_total": st("low") } };
  assert.equal(hlFindRole(hass, "rate_current"), "sensor.bureau_hilo_gateway_hilo_rate_current");
  assert.equal(hlFindRole(hass, "energy_low"), "sensor.hilo_energy_total_low");
  assert.equal(hlFindRole(hass, "tariff"), "select.hilo_energy_total");
  assert.equal(hlFindRole(hass, "energy_low", { energy_low: "sensor.missing" }), null);
});

test("rooms: the per-device meters, total left out, the unknown source as other loads; `rooms` replaces them", () => {
  const hass = { states: {
    "sensor.hilo_energy_total": st("9"), "sensor.salon_hilo_energy_total": st("2", { friendly_name: "Salon Hilo Energy Total" }),
    "sensor.unknown_source_tracker_hilo_energy_total": st("1"), "sensor.salon_hilo_energy": st("5"),
  } };
  const r = hlRooms(hass);
  assert.deepEqual(JSON.parse(JSON.stringify(r.map((x) => [x.entity, x.name, x.other]))), [
    ["sensor.salon_hilo_energy_total", "Salon", false], ["sensor.unknown_source_tracker_hilo_energy_total", "Unknown source tracker", true]]);
  assert.deepEqual([...hlRooms(hass, [{ entity: "sensor.salon_hilo_energy_total", name: "Living" }, "sensor.nope"]).map((x) => x.name)], ["Living"]);
});

test("rooms: the per-tier meters of the current integration, summed per device; a tariff select in `rooms`", () => {
  const hass = { states: {
    "select.hilo_energy_total": st("low"), "sensor.hilo_energy_total_low": st("9"), "sensor.hilo_energy_total_low_cost": st("1"),
    "select.salon_hilo_energy": st("low"), "sensor.salon_salon_hilo_energy": st("900"),
    "sensor.salon_hilo_energy_low": st("2", { friendly_name: "Salon Hilo Energy Low" }), "sensor.salon_hilo_energy_medium": st("1"),
    "sensor.unknown_source_tracker_hilo_energy_low": st("1"), "sensor.ch_invites_hilo_energy_high": st("0.5"),
  } };
  assert.deepEqual(JSON.parse(JSON.stringify(hlRooms(hass).map((x) => [x.entities, x.name, x.other]))), [
    [["sensor.salon_hilo_energy_low", "sensor.salon_hilo_energy_medium"], "Salon", false],
    [["sensor.ch_invites_hilo_energy_high"], "Ch invites", false],
    [["sensor.unknown_source_tracker_hilo_energy_low"], "Unknown source tracker", true]]);
  assert.deepEqual(JSON.parse(JSON.stringify(hlRooms(hass, [{ entity: "select.salon_hilo_energy", name: "Living" }, "select.nope_hilo_energy"])
    .map((x) => [x.entities, x.name]))), [[["sensor.salon_hilo_energy_low", "sensor.salon_hilo_energy_medium"], "Living"]]);
});

test("render: a room's tier meters are summed", () => {
  const card = new HiloCard();
  card.setConfig({ type: "custom:hilo-card" });
  card.hass = hassWith("off", [], { "sensor.hilo_energy_total_low": st("24.8"),
    "sensor.salon_hilo_energy_low": st("4", { friendly_name: "Salon Hilo Energy Low" }), "sensor.salon_hilo_energy_medium": st("2.5") });
  card._open = true;
  card._sig = null;
  card._update();
  assert.match(card.shadowRoot.innerHTML, /data-entity="sensor.salon_hilo_energy_low">Salon<\/button>.*?<span class="rv">6\.5<\/span>/s);
});

test("rooms: the unknown source meter listed in `rooms` is still the other loads", () => {
  const hass = { states: { "sensor.salon_hilo_energy_low": st("2"), "sensor.unknown_source_tracker_hilo_energy_low": st("1") } };
  assert.deepEqual(JSON.parse(JSON.stringify(hlRooms(hass, ["select.salon_hilo_energy", "select.unknown_source_tracker_hilo_energy"]).map((x) => x.other))), [false, true]);
});

test("render: without the unknown source meter, the other loads are the total less the rooms", () => {
  const card = new HiloCard();
  card.setConfig({ type: "custom:hilo-card", rooms: [{ entity: "select.salon_hilo_energy", name: "Salon" }] });
  card.hass = hassWith("off", [], { "sensor.hilo_energy_total_low": st("10"), "sensor.salon_hilo_energy_low": st("4"), "sensor.salon_hilo_energy_medium": st("2.5") });
  card._open = true;
  card._sig = null;
  card._update();
  assert.match(card.shadowRoot.innerHTML, /<span class="rn other">Other loads<\/span>.*?<span class="rv">3\.5<\/span>/s);
});

test("render: an unavailable unknown source meter (retired) leaves the other loads computed", () => {
  const card = new HiloCard();
  card.setConfig({ type: "custom:hilo-card" });
  card.hass = hassWith("off", [], { "sensor.hilo_energy_total_low": st("10"), "sensor.salon_hilo_energy_low": st("4"),
    "sensor.unknown_source_tracker_hilo_energy_low": st("unavailable", { restored: true }) });
  card._open = true;
  card._sig = null;
  card._update();
  assert.match(card.shadowRoot.innerHTML, /<span class="rn other">Other loads<\/span>.*?<span class="rv">6\.0<\/span>/s);
});

test("render: the unknown source meter wins over the computed other loads; nothing left, no line", () => {
  const card = new HiloCard();
  card.setConfig({ type: "custom:hilo-card" });
  card.hass = hassWith("off", [], { "sensor.hilo_energy_total_low": st("10"), "sensor.salon_hilo_energy_low": st("4"),
    "sensor.unknown_source_tracker_hilo_energy_low": st("1") });
  card._open = true;
  card._sig = null;
  card._update();
  assert.equal((card.shadowRoot.innerHTML.match(/Other loads/g) || []).length, 1);
  assert.match(card.shadowRoot.innerHTML, /data-entity="sensor.unknown_source_tracker_hilo_energy_low">Other loads/);
  card.setConfig({ type: "custom:hilo-card", rooms: ["select.salon_hilo_energy"] });
  card.hass = hassWith("off", [], { "sensor.hilo_energy_total_low": st("4"), "sensor.salon_hilo_energy_low": st("4") });
  card._open = true;
  card._sig = null;
  card._update();
  assert.doesNotMatch(card.shadowRoot.innerHTML, /Other loads/);
});

test("render: a reduction shows its phases, the cursor, the allowance and what is left", () => {
  const out = html(HiloCard, {}, hassWith("reduction", [event(-1)]));
  assert.match(out, /phase-reduction/);
  assert.match(out, /class="cursor"/);
  assert.match(out, /Used \/ allowed/);
  assert.match(out, /Remaining/);
  assert.match(out, /Extreme −6 °C/);
  assert.match(out, /10 devices controlled · 2 opted out/);
});

test("render: over the limit turns the bar and the tile red; a known reward replaces what is left", () => {
  assert.match(html(HiloCard, {}, hassWith("reduction", [event(-1, { used_kWh: 6 })])), /pbar over[\s\S]*Over the limit/);
  assert.match(html(HiloCard, {}, hassWith("recovery", [event(-4.5, { reward: 3.2 })])), /Reward[\s\S]*\$3\.20/);
});

test("render: pre-heating tells when the allowance will be known", () => {
  assert.match(html(HiloCard, {}, hassWith("pre_heat", [event(1, { allowed_kWh: 0 })])), /Known about 30 min into pre-heating/);
});

test("render: the next event tomorrow in the subtitle, with the mode option overriding Hilo's", () => {
  // Tomorrow at 16:00 local time, a calendar day ahead whatever the clock changes in between.
  const d = new Date();
  d.setDate(d.getDate() + 1);
  d.setHours(16, 0, 0, 0);
  const out = html(HiloCard, { mode: "moderate" }, hassWith("scheduled", [event(0, {}, d.getTime())]));
  assert.match(out, /Tomorrow \d\d:\d\d–\d\d:\d\d · Moderate −3 °C/);
});

test("render: a missing challenge sensor says so, without a body", () => {
  const out = html(HiloCard, {}, { language: "en", states: {} });
  assert.match(out, /No Hilo challenge sensor found/);
  assert.doesNotMatch(out, /class="section"/);
});

test("render: the server's time zone when the profile asks for it", () => {
  const at = Date.UTC(2030, 0, 15, 21); // 16:00 in Quebec, 22:00 in Paris
  const hass = hassWith("scheduled", [event(0, {}, at)]);
  hass.locale = { language: "en", time_format: "24", time_zone: "server" };
  hass.config.time_zone = "America/Toronto";
  assert.match(html(HiloCard, {}, hass), /16:00–20:00/);
  hass.config.time_zone = "Europe/Paris";
  assert.match(html(HiloCard, {}, hass), /22:00–02:00/);
});

test("render: the period's total is the tiers' sum, never the integration's lifetime counter", () => {
  const extra = {
    "sensor.hilo_energy_total": st("18342.6"), "sensor.hilo_energy_total_low": st("17.4", { meter_period: "daily" }),
    "sensor.hilo_energy_total_medium": st("7.4", { meter_period: "daily" }), "select.hilo_energy_total": st("medium"),
  };
  const card = new HiloCard();
  card.setConfig({ type: "custom:hilo-card" });
  card.hass = hassWith("off", [], extra);
  assert.match(card.shadowRoot.innerHTML, /24\.8 kWh today/);
  assert.doesNotMatch(card.shadowRoot.innerHTML, /18,342/);
  card._open = true;
  card._sig = null;
  card._update();
  assert.match(card.shadowRoot.innerHTML, /chip medium/);
  extra["sensor.hilo_energy_total_low"] = st("40", { meter_period: "weekly" });
  card.hass = hassWith("off", [], extra);
  assert.match(card.shadowRoot.innerHTML, /47\.4 <small>kWh/);
  assert.doesNotMatch(html(HiloCard, {}, hassWith("off", [], { "sensor.hilo_energy_total": st("18342.6") })), /Consumption/i);
});

test("render: the entities found are kept while the set of entities stays the same", () => {
  const card = new HiloCard();
  card.setConfig({ type: "custom:hilo-card" });
  const hass = hassWith("off", [], { "sensor.recompenses_hilo": st("1") });
  card.hass = hass;
  let reads = 0;
  const states = new Proxy(hass.states, { ownKeys: (t) => { reads++; return Reflect.ownKeys(t); } });
  card.hass = { ...hass, states };
  const once = reads;
  card.hass = { ...hass, states };
  assert.equal(reads, once * 2, "a new hass with the same entities looks nothing up again (one key count per render)");
});

test("render: a name and hidden parts; the consumption folded until clicked", () => {
  const extra = { "sensor.hilo_energy_total_low": st("24.8"), "sensor.salon_hilo_energy_total": st("6") };
  const card = new HiloCard();
  card.setConfig({ type: "custom:hilo-card", name: "Maison", show_devices: false });
  card.hass = hassWith("reduction", [event(-1)], extra);
  let out = card.shadowRoot.innerHTML;
  assert.match(out, /Maison/);
  assert.doesNotMatch(out, /devices controlled/);
  assert.match(out, /24\.8 kWh today/);
  assert.doesNotMatch(out, /class="rooms"/);
  card._open = true;
  card._sig = null;
  card._update();
  out = card.shadowRoot.innerHTML;
  assert.match(out, /class="rooms"/);
  assert.match(out, /<button class="rn" data-action="more" data-entity="sensor.salon_hilo_energy_total">/);
});

test("live power: the meter's sensor found, W under 1 kW and kW above, in the full and the mini card; show_power hides it", () => {
  assert.equal(hlFindRole({ states: { "sensor.salon_power": st("900"), "sensor.meter00_power": st("1840") } }, "power"), "sensor.meter00_power");
  const hass = (v, unit = "W") => hassWith("off", [], { "sensor.meter00_power": { entity_id: "sensor.meter00_power", ...st(v, { unit_of_measurement: unit }) } });
  const full = html(HiloCard, {}, hass("1840"));
  assert.match(full, /class="live"[^>]*data-entity="sensor\.meter00_power"/);
  assert.match(full, /Live power/);
  assert.match(full, /1\.84 <small>kW<\/small>/);
  assert.match(html(HiloCard, {}, hass("640")), /640 <small>W<\/small>/);
  assert.match(html(HiloCard, {}, hass("2.5", "kW")), /2\.50 <small>kW<\/small>/);
  assert.match(html(HiloMiniCard, { type: "custom:hilo-mini-card" }, hass("1840")), /class="mini"><button class="live"/);
  assert.doesNotMatch(html(HiloCard, { show_power: false }, hass("1840")), /class="live"/);
  assert.doesNotMatch(html(HiloCard, {}, hass("unavailable")), /class="live"/);
  assert.doesNotMatch(html(HiloCard, { entities: { power: "sensor.nope" } }, hass("1840")), /class="live"/);
});

test("mini card: compact by default, a zoom button, two rows in the grid", () => {
  const card = new HiloMiniCard();
  card.setConfig({ type: "custom:hilo-mini-card" });
  card.hass = hassWith("reduction", [event(-1)]);
  const out = card.shadowRoot.innerHTML;
  assert.match(out, /data-action="zoom"/);
  assert.doesNotMatch(out, /This winter/);
  assert.equal(card.getCardSize(), 2);
  assert.deepEqual({ ...card.getGridOptions() }, { columns: 6, min_columns: 6 });
});

test("scene: smoke while heating in season, none during the reduction or off season", () => {
  assert.match(hlSceneSvg("pre_heat", true), /hl-smoke strong/);
  assert.doesNotMatch(hlSceneSvg("reduction", true), /hl-smoke/);
  assert.doesNotMatch(hlSceneSvg("off", false), /hl-smoke/);
  assert.match(hlSceneSvg("off", false), /hl-sun/);
});

test("editor: defaults are left out of the YAML", () => {
  const Editor = customElements.get("hilo-card-editor");
  const ed = new Editor();
  ed._config = { type: "custom:hilo-card" };
  let sent;
  ed.dispatchEvent = (e) => { sent = e; };
  ed._valueChanged({ stopPropagation() {}, detail: { value: { ...HL_EDITOR_DEFAULTS, name: "", show_season: false } } });
  assert.deepEqual({ ...sent.detail.config }, { type: "custom:hilo-card", show_season: false });
});

test("screenshot harness: every MDI icon the card names has a path", () => {
  const shots = readFileSync(new URL("../scripts/screenshots.mjs", import.meta.url), "utf8");
  const have = new Set([...shots.matchAll(/^\s*"([a-z0-9-]+)":\s*"M/gm)].map((m) => m[1]));
  for (const [, name] of source.matchAll(/mdi:([a-z0-9-]+)/g)) assert.ok(have.has(name), `mdi:${name} has no path in scripts/screenshots.mjs`);
});

test("screenshots: every file in screenshots/ is rendered by the script (no orphan)", () => {
  const shots = readFileSync(new URL("../scripts/screenshots.mjs", import.meta.url), "utf8");
  let files = [];
  try {
    files = readdirSync(new URL("../screenshots/", import.meta.url)).filter((f) => !f.startsWith("."));
  } catch {}
  for (const f of files) {
    const stem = f.replace(/\.(png|gif)$/, "").replace(/-dark$/, "");
    assert.ok(shots.includes(`"${stem}"`), `screenshots/${f} is not rendered by scripts/screenshots.mjs`);
  }
});

test("morph: keeps nodes of the same kind and updates their text", () => {
  const mk = (tag, kids = [], text) => ({
    nodeType: text === undefined ? 1 : 3, nodeName: text === undefined ? tag.toUpperCase() : "#text", nodeValue: text, localName: tag,
    childNodes: kids, attributes: [], hasAttribute: () => false, setAttribute() {}, getAttribute: () => null, removeAttribute() {},
    appendChild(n) { this.childNodes.push(n); }, replaceChild(n, o) { this.childNodes[this.childNodes.indexOf(o)] = n; },
    removeChild(n) { this.childNodes.splice(this.childNodes.indexOf(n), 1); },
  });
  const a = mk("div", [mk("span", [mk("", [], "old")])]);
  const keep = a.childNodes[0];
  hlMorph(a, mk("div", [mk("span", [mk("", [], "new")])]));
  assert.equal(a.childNodes[0], keep);
  assert.equal(keep.childNodes[0].nodeValue, "new");
});

test("charter: no filled button — only tiles, rows and the banner's frosted buttons, tiles with a 10 px radius", () => {
  for (const Card of [HiloCard, HiloMiniCard]) {
    const h = html(Card, {}, hassWith("scheduled", [event(5)]));
    const css = [...h.matchAll(/<style>([\s\S]*?)<\/style>/g)].map((m) => m[1]).join("\n");
    // No text button: the clickable rows and tiles are tiles (neutral face), the banner's buttons keep their frosted face.
    assert.doesNotMatch(h, /class="btn\b/);
    for (const [, sel, body] of css.matchAll(/([^{}]*\.btn\b[^{}]*)\{([^}]*)\}/g)) {
      if (/:hover/.test(sel)) continue;
      const bg = body.match(/background(?:-color)?:\s*([^;]+)/);
      if (bg) assert.equal(bg[1].trim(), "transparent", `${sel.trim()} is filled: ${bg[1]}`);
    }
    for (const sel of ["tile", "index", "live"]) {
      const rule = css.match(new RegExp(`(?:^|\\n)\\.${sel} \\{([^}]*)\\}`));
      if (rule) assert.match(rule[1], /border-radius: 10px/, sel);
    }
  }
});
