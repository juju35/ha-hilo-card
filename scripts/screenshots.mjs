// Renders the card with mock data and saves the README screenshots.
// Usage: npm run build && npm run screenshots
import { chromium } from "playwright";
import { execFileSync } from "node:child_process";
import { copyFileSync, existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { fileURLToPath } from "node:url";

const root = fileURLToPath(new URL("..", import.meta.url));
// Fixed clock and time zone (Quebec): 17:10 on a December day, in the 16:00–20:00 reduction of the mock event.
const NOW = Date.parse("2026-12-08T22:10:00Z");
const TZ = "America/Toronto";
const cardJs = readFileSync(`${root}dist/hilo-card.js`, "utf8");
// A new repository has no screenshots/ folder yet (git keeps no empty folder).
mkdirSync(`${root}screenshots`, { recursive: true });

// The decoded pixels (and, for a GIF, every frame and its timing) of an image: a re-render that only re-encodes the
// same picture (another zlib or ffmpeg build, other metadata) is not a change, so the file is left alone.
const pixels = (file) =>
  execFileSync("ffmpeg", ["-v", "error", "-i", file, "-pix_fmt", "rgba", "-f", "framemd5", "-"]).toString()
    .split("\n").filter((l) => !l.startsWith("#version")).join("\n");

// Moves a fresh render to screenshots/<name> only when its pixels differ from the committed file.
function keep(fresh, name) {
  const out = `${root}screenshots/${name}`;
  if (existsSync(out) && pixels(out) === pixels(fresh)) console.log(`screenshots/${name} (unchanged)`);
  else {
    copyFileSync(fresh, out);
    console.log(`screenshots/${name}`);
  }
  rmSync(fresh);
}

const THEMES = {
  light: {
    "--primary-background-color": "#e8eaed",
    "--secondary-background-color": "#ececec",
    "--card-background-color": "#ffffff",
    "--primary-text-color": "#212121",
    "--secondary-text-color": "#727272",
    "--divider-color": "rgba(0,0,0,.12)",
  },
  dark: {
    "--primary-background-color": "#111111",
    "--secondary-background-color": "#282828",
    "--card-background-color": "#1c1c1c",
    "--primary-text-color": "#e1e1e1",
    "--secondary-text-color": "#9b9b9b",
    "--divider-color": "rgba(225,225,225,.12)",
  },
};
const COMMON = {
  "--primary-color": "#03a9f4",
  "--info-color": "#039be5",
  "--success-color": "#43a047",
  "--warning-color": "#ffa600",
  "--error-color": "#db4437",
  "--text-primary-color": "#ffffff",
};

// Minimal stand-ins for Home Assistant's <ha-card> and <ha-icon> (Material Design Icons paths below).
const haElements = (icons) => `
const ICONS = ${JSON.stringify(icons)};
customElements.define("ha-card", class extends HTMLElement {
  constructor() {
    super();
    this.attachShadow({ mode: "open" }).innerHTML =
      "<style>:host{display:block;background:var(--card-background-color);border-radius:12px;" +
      "border:1px solid var(--divider-color);color:var(--primary-text-color);overflow:hidden}</style><slot></slot>";
  }
});
customElements.define("ha-icon", class extends HTMLElement {
  static get observedAttributes() { return ["icon"]; }
  connectedCallback() { this._draw(); }
  attributeChangedCallback() { this._draw(); }
  // Draws in its own shadow root, as the real (Lit) ha-icon does: the card's DOM patching never sees the <svg>.
  _draw() {
    const path = ICONS[(this.getAttribute("icon") || "").replace("mdi:", "")] || "";
    this.style.display = "inline-flex";
    (this.shadowRoot || this.attachShadow({ mode: "open" })).innerHTML = '<svg viewBox="0 0 24 24" style="width:var(--mdc-icon-size,24px);height:var(--mdc-icon-size,24px);fill:currentColor"><path d="' + path + '"/></svg>';
  }
});`;

const pageHtml = (theme, width) => `<!doctype html><html><head><meta charset="utf-8">
<style>
  :root { ${Object.entries({ ...THEMES[theme], ...COMMON }).map(([k, v]) => `${k}:${v};`).join("")} }
  body { margin: 0; padding: 16px; background: var(--primary-background-color); color: var(--primary-text-color);
         font-family: Roboto, "Segoe UI", Helvetica, Arial, sans-serif; width: ${width}px; }
</style></head><body><div id="root"></div></body></html>`;

// Opens one shot { file, type, theme, width, config, hass?, after? } in a fresh page and returns it.
// A fresh page per shot: re-running the scripts in the same realm would redeclare their globals.
async function openCard(browser, s, { icons = {}, hass = {}, extra = "" }) {
  const page = await browser.newPage({ deviceScaleFactor: 2, viewport: { width: 1000, height: 2000 }, timezoneId: TZ });
  page.on("pageerror", (err) => console.error(`${s.file}: ${err.message}`));
  await page.clock.setFixedTime(s.now || NOW);
  await page.setContent(pageHtml(s.theme, s.width));
  await page.addScriptTag({ content: haElements(icons) + extra });
  await page.addScriptTag({ content: cardJs });
  await page.evaluate(
    ({ type, config, hass, dark }) => {
      const el = document.createElement(type);
      el.setConfig({ type: `custom:${type}`, ...config });
      el.hass = { states: {}, entities: {}, devices: {}, language: "en", locale: { language: "en", time_format: "24" },
                  themes: { darkMode: dark }, callService: async () => {}, callWS: async () => ({}), ...hass, ...(window.__ws ? { callWS: window.__ws } : {}) };
      document.getElementById("root").appendChild(el);
    },
    { type: s.type, config: s.config || {}, hass: { ...hass, ...(s.hass || {}) }, dark: s.theme === "dark" }
  );
  if (s.after) await s.after(page);
  return page;
}

// --disable-partial-raster: a repaint redraws whole tiles. With partial raster, only the changed area of a tile is
// redrawn over its previous content, so anti-aliased edges depended on the frames drawn before (CI timing).
const launch = () =>
  chromium.launch({ args: ["--disable-partial-raster"], ...(process.env.CHROMIUM_PATH ? { executablePath: process.env.CHROMIUM_PATH } : {}) });

// Renders each shot { file, type, theme, width, config, hass?, after? } into screenshots/<file>.png.
// extra: more stand-in elements, as script source.
export async function render(shots, { icons = {}, hass = {}, extra = "" } = {}) {
  const browser = await launch();
  const dir = mkdtempSync(join(tmpdir(), "hl-shots-"));
  for (const s of shots) {
    const page = await openCard(browser, s, { icons, hass, extra });
    await page.waitForTimeout(400);
    // The card plus the 16px page padding around it, on the theme background.
    const box = await page.locator("#root").boundingBox();
    await page.screenshot({
      path: join(dir, `${s.file}.png`),
      clip: { x: 0, y: 0, width: s.width + 32, height: Math.ceil(box.height) + 32 },
      animations: "disabled",
    });
    keep(join(dir, `${s.file}.png`), `${s.file}.png`);
    await page.close();
  }
  await browser.close();
  rmSync(dir, { recursive: true });
}

// Records one shot as a looping GIF (screenshots/<file>.gif) — needs ffmpeg on PATH. Every animation is paused and
// stepped frame by frame, so the GIF is identical whatever the machine's speed.
export async function animate(shot, { icons = {}, hass = {}, extra = "", fps = 20, seconds = 3 } = {}) {
  const browser = await launch();
  const page = await openCard(browser, shot, { icons, hass, extra });
  await page.waitForTimeout(300);
  const box = await page.locator("#root").boundingBox();
  const clip = { x: 0, y: 0, width: shot.width + 32, height: Math.ceil(box.height) + 32 };
  const dir = mkdtempSync(join(tmpdir(), "hl-frames-"));
  const frames = Math.round(fps * seconds);
  for (let i = 0; i < frames; i++) {
    // document.getAnimations() does not see the card's shadow DOM: collect the animations of every shadow root, so
    // they are really paused and stepped (otherwise each frame catches them at wall-clock time and the GIF changes).
    const stepped = await page.evaluate((t) => {
      const all = [];
      const walk = (r) => {
        all.push(...r.getAnimations());
        for (const el of r.querySelectorAll("*")) if (el.shadowRoot) walk(el.shadowRoot);
      };
      walk(document);
      for (const a of all) { a.pause(); a.currentTime = t; }
      return all.length;
    }, (i * 1000) / fps);
    if (!stepped) throw new Error(`${shot.file}: no animation to record`);
    await page.screenshot({ path: join(dir, `f${String(i).padStart(3, "0")}.png`), clip });
  }
  await browser.close();
  const out = join(dir, `${shot.file}.gif`);
  execFileSync("ffmpeg", [
    "-y", "-loglevel", "error", "-framerate", String(fps), "-i", join(dir, "f%03d.png"),
    "-vf", `scale=${clip.width}:-1:flags=lanczos,split[a][b];[a]palettegen=max_colors=128[p];[b][p]paletteuse=dither=bayer:bayer_scale=4`,
    "-loop", "0", out,
  ]);
  keep(out, `${shot.file}.gif`);
  rmSync(dir, { recursive: true });
}

const icons = {
  "home-lightning-bolt-outline": "M5 20V12H2L12 3L22 12H19V20H5M12 5.69L7 10.19V18H17V10.19L12 5.69M11.5 18V14H9L12.5 7V11H15L11.5 18Z",
  "arrow-expand": "M10,21V19H6.41L10.91,14.5L9.5,13.09L5,17.59V14H3V21H10M14.5,10.91L19,6.41V10H21V3H14V5H17.59L13.09,9.5L14.5,10.91Z",
  "arrow-collapse": "M19.5,3.09L15,7.59V4H13V11H20V9H16.41L20.91,4.5L19.5,3.09M4,13V15H7.59L3.09,19.5L4.5,20.91L9,16.41V20H11V13H4Z",
  "thermostat": "M16.95,16.95L14.83,14.83C15.55,14.1 16,13.1 16,12C16,11.26 15.79,10.57 15.43,10L17.6,7.81C18.5,9 19,10.43 19,12C19,13.93 18.22,15.68 16.95,16.95M12,5C13.57,5 15,5.5 16.19,6.4L14,8.56C13.43,8.21 12.74,8 12,8A4,4 0 0,0 8,12C8,13.1 8.45,14.1 9.17,14.83L7.05,16.95C5.78,15.68 5,13.93 5,12A7,7 0 0,1 12,5M12,2A10,10 0 0,0 2,12A10,10 0 0,0 12,22A10,10 0 0,0 22,12C22,6.47 17.5,2 12,2Z",
  "snowflake": "M20.79,13.95L18.46,14.57L16.46,13.44V10.56L18.46,9.43L20.79,10.05L21.31,8.12L19.54,7.65L20,5.88L18.07,5.36L17.45,7.69L15.45,8.82L13,7.38V5.12L14.71,3.41L13.29,2L12,3.29L10.71,2L9.29,3.41L11,5.12V7.38L8.5,8.82L6.5,7.69L5.92,5.36L4,5.88L4.47,7.65L2.7,8.12L3.22,10.05L5.55,9.43L7.55,10.56V13.45L5.55,14.58L3.22,13.96L2.7,15.89L4.47,16.36L4,18.12L5.93,18.64L6.55,16.31L8.55,15.18L11,16.62V18.88L9.29,20.59L10.71,22L12,20.71L13.29,22L14.7,20.59L13,18.88V16.62L15.5,15.17L17.5,16.3L18.12,18.63L20,18.12L19.53,16.35L21.3,15.88L20.79,13.95M9.5,10.56L12,9.11L14.5,10.56V13.44L12,14.89L9.5,13.44V10.56Z",
  "chart-bar": "M22,21H2V3H4V19H6V10H10V19H12V6H16V19H18V14H22V21Z",
  "flash": "M7,2V13H10V22L17,10H13L17,2H7Z",
  "chevron-right": "M8.59,16.58L13.17,12L8.59,7.41L10,6L16,12L10,18L8.59,16.58Z",
  "clock-outline": "M12,20A8,8 0 0,0 20,12A8,8 0 0,0 12,4A8,8 0 0,0 4,12A8,8 0 0,0 12,20M12,2A10,10 0 0,1 22,12A10,10 0 0,1 12,22C6.47,22 2,17.5 2,12A10,10 0 0,1 12,2M12.5,7V12.25L17,14.92L16.25,16.15L11,13V7H12.5Z",
};

// Mock Hilo integration (dvd-dev/hilo entity names), neutral rooms. Phase times are Quebec local hours (UTC−5).
const at = (day, h) => new Date(Date.parse(`${day}T00:00:00Z`) + (h + 5) * 3600000).toISOString();
const event = (day, h, extra = {}) => ({
  event_id: 812, participating: true, configurable: false, period: h < 12 ? "am" : "pm", mode: "Audacieux",
  total_devices: 12, opt_out_devices: 1, pre_heat_devices: 9, allowed_kWh: 5.4, used_kWh: 3.1, used_percentage: 57.4, reward: 0,
  phases: { preheat_start: at(day, h - 2), preheat_end: at(day, h), reduction_start: at(day, h), reduction_end: at(day, h + 4),
    recovery_start: at(day, h + 4), recovery_end: at(day, h + 5), pre_cold_start: "2099-12-31T00:00:00+00:00" },
  ...extra,
});
const rooms = [["salon", "Living room", 6.2], ["chauffe_eau", "Water heater", 5.0], ["ch_maitres", "Main bedroom", 3.2], ["cuisine", "Kitchen", 2.5],
  ["bureau", "Office", 1.6], ["salle_bain", "Bathroom", 1.2], ["ch_invites", "Guest room", 0.9], ["atelier", "Workshop", 0.7],
  ["salle_familiale", "Family room", 0.5], ["salle_eau", "Shower room", 0.4], ["unknown_source_tracker", "Unknown source tracker", 2.6]];
const history = [
  { season: 2024, events: Array.from({ length: 26 }, (_, i) => ({ id: i })), totalReward: 104.2 },
  { season: 2025, events: Array.from({ length: 8 }, (_, i) => ({ id: i })), totalReward: 38.6 },
];
const hassFor = (state, events, { temp = "-18", rewards = "38.60", hist = history, power = "1840" } = {}) => {
  const states = {};
  const add = (id, s, attributes = {}) => (states[id] = { entity_id: id, state: s, attributes: { friendly_name: id, ...attributes }, last_updated: "2026-12-08T04:00:00Z" });
  add("sensor.defi_hilo", state, { next_events: events, friendly_name: "Defi Hilo" });
  add("sensor.recompenses_hilo", rewards, { history: hist, unit_of_measurement: "CAD" });
  add("sensor.outdoor_weather_hilo", temp, { unit_of_measurement: "°C" });
  // The integration's lifetime counter (the utility meters' source): the card must not take it for the day's total.
  add("sensor.hilo_energy_total", "18342.6", { unit_of_measurement: "kWh" });
  add("sensor.hilo_energy_total_low", "17.4", { meter_period: "daily", unit_of_measurement: "kWh" });
  add("sensor.hilo_energy_total_medium", "7.4", { meter_period: "daily", unit_of_measurement: "kWh" });
  add("select.hilo_energy_total", "high", { options: ["low", "medium", "high"] });
  add("sensor.home_hilo_gateway_hilo_cost_total", "2.31", { Plan: "flex d" });
  add("sensor.home_hilo_gateway_hilo_rate_low", "0.0458", { Plan: "flex d" });
  add("sensor.home_hilo_gateway_hilo_rate_medium", "0.0707", { Plan: "flex d" });
  add("sensor.home_hilo_gateway_hilo_rate_current", "0.4521", { Plan: "flex d" });
  // The smart meter's live power, in W.
  add("sensor.meter00_power", power, { unit_of_measurement: "W", device_class: "power" });
  // The current integration's per-device tier meters (switched by `select.<device>_hilo_energy`), summed by the card.
  for (const [id, name, v] of rooms) {
    add(`select.${id}_hilo_energy`, "low", { options: ["low", "medium", "high"] });
    add(`sensor.${id}_hilo_energy_low`, String(v), { friendly_name: `${name} Hilo Energy Low`, unit_of_measurement: "kWh" });
    add(`sensor.${id}_hilo_energy_medium`, "0", { friendly_name: `${name} Hilo Energy Medium`, unit_of_measurement: "kWh" });
  }
  return { states, config: { currency: "CAD" } };
};

const reduction = hassFor("reduction", [event("2026-12-08", 16)]);
const preheat = hassFor("pre_heat", [event("2026-12-08", 16, { used_kWh: 0, allowed_kWh: 5.4 })], { power: "7360" });
const scheduled = hassFor("scheduled", [event("2026-12-09", 6, { used_kWh: 0, allowed_kWh: 0 })], { power: "4215" });
const offseason = hassFor("off", [], { temp: "24", power: "640", rewards: "112.40", hist: [{ season: 2025, events: Array.from({ length: 27 }, (_, i) => ({ id: i })), totalReward: 112.4 }] });
const PREHEAT_NOW = Date.parse("2026-12-08T20:20:00Z");
const SCHEDULED_NOW = Date.parse("2026-12-08T15:00:00Z");
const SUMMER_NOW = Date.parse("2026-07-14T16:00:00Z");
const both = (shot) => ["light", "dark"].map((theme) => ({ ...shot, theme, file: theme === "dark" ? `${shot.file}-dark` : shot.file }));
const click = (type, sel) => (page) => page.evaluate(([t, s]) => document.querySelector(t).shadowRoot.querySelector(s)
  .dispatchEvent(new MouseEvent("click", { bubbles: true, composed: true, detail: 1 })), [type, sel]);

await render(
  [
    // A reduction under way: the phases with the time cursor, the energy against the allowance, the winter's events.
    ...both({ file: "card", type: "hilo-card", width: 400, hass: reduction }),
    // The consumption section unfolded: the day's total, the Flex D peak rate, the tiers and the rooms.
    ...both({ file: "card-consumption", type: "hilo-card", width: 400, hass: reduction, after: click("hilo-card", '[data-action="fold"]') }),
    // The next event, the day before.
    ...both({ file: "card-scheduled", type: "hilo-card", width: 400, hass: scheduled, now: SCHEDULED_NOW }),
    // The mini card, compact then unfolded with its top right button.
    ...both({ file: "mini", type: "hilo-mini-card", width: 300, hass: reduction }),
    ...both({ file: "mini-zoom", type: "hilo-mini-card", width: 400, hass: reduction, after: click("hilo-mini-card", '[data-action="zoom"]') }),
  ],
  { icons }
);

// Every animation is recorded in both themes with the same setup: <file>.gif light, <file>-dark.gif dark.
const animateBoth = async (shot, opts) => {
  await animate(shot, opts);
  await animate({ ...shot, file: `${shot.file}-dark`, theme: "dark" }, opts);
};
// Pre-heating: warm windows, strong smoke from the chimney, snow falling.
await animateBoth({ file: "preheat", type: "hilo-card", theme: "light", width: 400, hass: preheat, now: PREHEAT_NOW }, { icons });
// Reduction: the house dimmed, no smoke, the gateway's ring pulsing amber.
await animateBoth({ file: "reduction", type: "hilo-mini-card", theme: "light", width: 400, hass: reduction }, { icons });
// Off season (April to November): grass, the sun, and last winter's total.
await animateBoth({ file: "offseason", type: "hilo-card", theme: "light", width: 400, hass: offseason, now: SUMMER_NOW }, { icons, seconds: 4 });
