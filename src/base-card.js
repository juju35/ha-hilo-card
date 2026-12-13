// ── Base card ────────────────────────────────────────────────────────────────
import { hlEsc, hlFmtLang, hlLang, hlT } from "./i18n-helpers.js";
import { hlFindChallenge, hlFindRole, hlRooms } from "./entity-discovery.js";
import { hlMorph } from "./dom-patching.js";
import { HL_BRAND, hlIsNight, hlSceneSvg } from "./illustrated-header.js";
import { HL_ACTIVE, HL_COLORS, HL_MODES, HL_SEASON_EVENTS, hlClock, hlDayNumber, hlEvent, hlInSeason, hlMode, hlMoney, hlNum, hlPeriodKey, hlPhase, hlPowerText, hlSeason, hlTier, hlWatts, hlZone } from "./formatting.js";

// The card's redraw: every minute, so the timeline's cursor and the phase follow the clock between two state changes.
export var HL_TICK = 60000;

// "A click elsewhere" folds the open section (and the unfolded mini card). It is caught on the pointer, not only on
// the click event: on iOS a tap on something that is not clickable sends no click. It counts when the press and the
// release are both outside the card; keyboard clicks still go through the click event (detail 0).
export var hlInDialog = (ev) => ev.composedPath().some((n) => ['ha-more-info-dialog', 'ha-dialog', 'dialog'].indexOf(n.localName) >= 0);
export var hlWatchOutside = (isOut, handler) => {
  var downOutside = false;
  var onDown = (ev) => { downOutside = isOut(ev); };
  var onUp = (ev) => {
    if (downOutside && isOut(ev)) handler(ev);
    downOutside = false;
  };
  var onClick = (ev) => { if (ev.detail === 0 && isOut(ev)) handler(ev); };
  return {
    on() {
      document.addEventListener('pointerdown', onDown, true);
      document.addEventListener('pointerup', onUp, true);
      document.addEventListener('click', onClick, true);
    },
    tap(ev) { onDown(ev); onUp(ev); },
    off() {
      document.removeEventListener('pointerdown', onDown, true);
      document.removeEventListener('pointerup', onUp, true);
      document.removeEventListener('click', onClick, true);
    },
  };
};

export class HiloCard extends HTMLElement {
  static getConfigElement() {
    return document.createElement('hilo-card-editor');
  }

  static getStubConfig(hass) {
    var id = hlFindChallenge(hass);
    return id ? { entity: id } : {};
  }

  constructor() {
    super();
    this._outside = hlWatchOutside(
      (ev) => !ev.composedPath().includes(this) && !hlInDialog(ev),
      () => this._onOutside(),
    );
  }

  setConfig(config) {
    if (!config) throw new Error('Invalid configuration');
    this._config = Object.assign({ show_power: true, show_temperature: true, show_devices: true, show_season: true, show_consumption: true, room_count: 4 }, config);
    this.toggleAttribute?.('hide-title', config.show_title === false);
    this.toggleAttribute?.('hide-subtitle', config.show_subtitle === false);
    if (!this.shadowRoot) {
      this.attachShadow({ mode: 'open' });
      this.shadowRoot.addEventListener('click', (ev) => this._onClick(ev));
    }
    this._sig = null;
    this._found = null;
    this._update();
  }

  set hass(hass) {
    this._hass = hass;
    this._update();
  }

  get hass() { return this._hass; }

  connectedCallback() {
    this._outside.on();
    clearInterval(this._timer);
    this._timer = setInterval(() => this._update(), HL_TICK);
  }

  disconnectedCallback() {
    this._outside.off();
    clearInterval(this._timer);
    // Off the page (another view, a conditional card hidden), the section comes back folded.
    this._open = false;
    this._sig = null;
  }

  getCardSize() { return 5; }

  getGridOptions() { return { columns: 12, min_columns: 6 }; }

  _compact() { return false; }

  _zoomButton() { return ''; }

  _onOutside() {
    if (!this._open) return;
    this._open = false;
    this._update();
  }

  _onClick(ev) {
    var el = ev.composedPath().find((n) => n.dataset?.action);
    if (!el) return;
    if (el.dataset.action === 'fold') {
      this._open = !this._open;
      this._update();
    } else if (el.dataset.action === 'zoom') {
      this._toggleZoom?.(ev);
    } else if (el.dataset.action === 'more') {
      this.dispatchEvent(new CustomEvent('hass-more-info', { detail: { entityId: el.dataset.entity }, bubbles: true, composed: true }));
    }
  }

  _lang() {
    return hlLang(this._config?.language || this._hass?.language || document.documentElement.lang || 'en');
  }

  _t(k, vars) { return hlT(this._lang(), k, vars); }

  _fmtLang() { return hlFmtLang(this._lang(), this._hass?.locale?.language || this._hass?.language); }

  _s(id) { return id ? this._hass?.states?.[id] : undefined; }

  // A room's energy: its meter, or the sum of its tier meters (those not reporting a number left out).
  _roomValue(r) {
    var v = (r.entities || [r.entity]).map((id) => Number(this._s(id)?.state)).filter(Number.isFinite);
    return v.length ? v.reduce((s, x) => s + x, 0) : NaN;
  }

  // The entity ids found by their name, kept while the set of entities stays the same: Home Assistant sends a new
  // state object on every change in the home, and looking them up means reading every entity id.
  _lookup(key, find) {
    var states = this._hass?.states || {};
    var n = Object.keys(states).length;
    if (!this._found || this._found.n !== n) this._found = { n, ids: {} };
    var ids = this._found.ids;
    if (!(key in ids) || (typeof ids[key] === 'string' && !states[ids[key]])) ids[key] = find();
    return ids[key];
  }

  _role(r) { return this._s(this._lookup(`role:${r}`, () => hlFindRole(this._hass, r, this._config.entities))); }

  _tz() { return hlZone(this._hass); }

  // Everything the card draws, read once per render.
  _model() {
    var c = this._config, now = Date.now();
    var id = c.entity || this._lookup('challenge', () => hlFindChallenge(this._hass));
    var st = this._s(id);
    var events = st?.attributes?.next_events || [];
    var phase = hlPhase(st, events, new Date(now), this._tz());
    var ev = hlEvent(st);
    var rewards = this._role('rewards');
    var season = hlSeason(rewards);
    var mode = hlMode(c.mode) || ev?.mode || null;
    return {
      id, st, now, phase, ev, mode, rewards, season, color: HL_COLORS[phase] || HL_COLORS.off,
      winter: hlInSeason(new Date(now), this._tz()), currency: this._hass?.config?.currency || rewards?.attributes?.unit_of_measurement || 'CAD',
      temp: c.show_temperature ? this._role('outdoor') : null,
      power: c.show_power ? this._role('power') : null,
    };
  }

  _clock(t) { return hlClock(t, this._fmtLang(), this._hass?.locale, this._tz()); }

  _date(t, opt) { return new Date(t).toLocaleDateString(this._fmtLang(), { ...opt, timeZone: this._tz() }); }

  _money(v, m) { return hlMoney(v, this._fmtLang(), m.currency); }

  _modeText(m) {
    return m.mode ? ` · ${this._t(`mode_${m.mode}`)} −${HL_MODES[m.mode]} °C` : '';
  }

  // The subtitle: what comes next in the event, or the next event, or why nothing happens.
  _subtitle(m) {
    if (m.phase === 'unavailable') return m.id ? this._t('st_unavailable') : this._t('no_entity');
    if (m.phase === 'offseason') return this._t('sub_back_on', { d: this._date(Date.UTC(2026, 11, 1, 12), { month: 'long', day: 'numeric' }) });
    var e = m.ev;
    if (!e) return this._t('sub_none');
    var p = e.phases;
    if (m.phase === 'pre_heat' || m.phase === 'pre_cold' || m.phase === 'appreciation') return this._t('sub_reduction_at', { t: this._clock(p.reduction_start) }) + this._modeText(m);
    if (m.phase === 'reduction') return this._t('sub_ends_at', { t: this._clock(p.reduction_end) }) + this._modeText(m);
    if (m.phase === 'recovery') return this._t('sub_back_at', { t: this._clock(p.recovery_end) });
    if (p.reduction_start < m.now) return this._t('sub_none');
    var dd = hlDayNumber(p.reduction_start, this._tz()) - hlDayNumber(m.now, this._tz());
    var day = dd === 0 ? this._t('today') : dd === 1 ? this._t('tomorrow') : this._date(p.reduction_start, { weekday: 'long', day: 'numeric', month: 'short' });
    return this._t('sub_next', { d: day, a: this._clock(p.reduction_start), b: this._clock(p.reduction_end) }) + this._modeText(m);
  }

  _banner(m) {
    var night = hlIsNight(this._hass, this._config);
    var name = hlEsc(this._config.name || this._t('title'));
    var label = this._t(`st_${m.phase}`);
    var temp = m.temp && Number.isFinite(Number(m.temp.state))
      ? `<button class="temp" data-action="more" data-entity="${hlEsc(m.temp.entity_id)}">${hlNum(m.temp.state, this._fmtLang(), 0)} °C</button>` : '';
    var zoom = this._zoomButton();
    return `<div class="banner${night ? ' night' : ''}${m.winter ? '' : ' summer'}${zoom ? ' zbtn' : ''}">` +
      hlSceneSvg(m.phase, m.winter) + '<div class="ground"></div>' + temp +
      `<div class="header"><button class="hbadge" data-action="more" data-entity="${hlEsc(m.id || '')}" aria-label="${name}">` +
      `<ha-icon icon="mdi:home-lightning-bolt-outline"></ha-icon><span class="brand">${HL_BRAND}</span></button>` +
      `<div class="titles"><div class="trow"><span class="name">${name}</span><span class="st" title="${hlEsc(label)}"><span class="dot"></span><span class="stt">${hlEsc(label)}</span></span></div>` +
      `<div class="sub">${hlEsc(this._subtitle(m))}</div></div></div>${zoom}</div>`;
  }

  // The event's phases on one bar, sized by their real length, the current time as a cursor; each label under the
  // start of its phase, the end time at the right. `bare`: the bar alone (the mini card).
  _timeline(m, bare) {
    var p = m.ev.phases;
    var a = p.preheat_start, b = p.reduction_start, c = p.recovery_start, d = p.recovery_end;
    var span = Math.max(d - a, 1), pc = (x) => ((x - a) / span) * 100;
    var cur = m.now > a && m.now < d ? `<span class="cursor" style="left:${pc(m.now).toFixed(2)}%"></span>` : '';
    var done = (x) => (m.now >= x ? ' done' : '');
    var bar = `<div class="tl-bar">${b > a ? `<span class="ph pre${done(b)}" style="flex:${b - a}"></span>` : ''}` +
      `<span class="ph red${done(c)}" style="flex:${c - b}"></span>${d > c ? `<span class="ph rec${done(d)}" style="flex:${d - c}"></span>` : ''}${cur}</div>`;
    if (bare) return bar;
    var red = pc(b);
    return bar + '<div class="tl-axis">' +
      (b > a ? `<span class="pre"><b>${hlEsc(this._t('ph_preheat'))}</b> ${this._clock(a)}</span>` : '') +
      `<span class="${red > 55 ? 'end' : ''}" style="${red > 55 ? '' : `left:${red.toFixed(2)}%`}"><b>${hlEsc(this._t('ph_reduction'))}</b> ${this._clock(b)}–${this._clock(c)}</span>` +
      (red <= 55 ? `<span class="end"><b>${hlEsc(this._t('ph_back'))}</b> ${this._clock(d)}</span>` : '') + '</div>';
  }

  _tiles(m) {
    var e = m.ev, lang = this._fmtLang(), out = [];
    if (e.allowed > 0 && (m.phase === 'reduction' || m.phase === 'recovery' || m.phase === 'completed' || m.phase === 'off')) {
      var pct = Math.min(100, (e.used / e.allowed) * 100);
      out.push(`<div class="tile"><span class="tl">${hlEsc(this._t('used'))}</span><span class="tv">${hlNum(e.used, lang)} <small>/ ${hlNum(e.allowed, lang)} kWh</small></span>` +
        `<span class="pbar${e.used >= e.allowed ? ' over' : ''}"><span style="width:${pct.toFixed(1)}%"></span></span></div>`);
      if (e.reward > 0) out.push(`<div class="tile"><span class="tl">${hlEsc(this._t('reward'))}</span><span class="tv good">${this._money(e.reward, m)}</span></div>`);
      else {
        var left = e.allowed - e.used;
        out.push(`<div class="tile"><span class="tl">${hlEsc(this._t(left >= 0 ? 'remaining' : 'over'))}</span>` +
          `<span class="tv ${left >= 0 ? 'good' : 'bad'}">${hlNum(Math.abs(left), lang)} <small>kWh</small></span></div>`);
      }
    } else if (m.phase === 'pre_heat') {
      out.push(`<div class="tile"><span class="tl">${hlEsc(this._t('allowance'))}</span>` +
        (e.allowed > 0 ? `<span class="tv">${hlNum(e.allowed, lang)} <small>kWh</small></span>` : `<span class="tl">${hlEsc(this._t('allowance_soon'))}</span>`) + '</div>');
    }
    return out.length ? `<div class="tiles${out.length === 1 ? ' one' : ''}">${out.join('')}</div>` : '';
  }

  _event(m) {
    if (!m.ev || m.phase === 'offseason' || m.phase === 'unavailable') return '';
    var e = m.ev;
    if (e.phases.recovery_end < m.now - 3 * 3600000) return '';
    var devices = this._config.show_devices && e.devices
      ? `<div class="line"><ha-icon icon="mdi:thermostat"></ha-icon><span>${hlEsc(this._t('devices', { n: e.devices }))}${e.optOut ? ` · ${hlEsc(this._t('opted_out', { n: e.optOut }))}` : ''}</span></div>` : '';
    return `<div class="section">${this._timeline(m)}${devices}</div>${this._tiles(m)}`;
  }

  // The winter: its events as 30 dots (done ones filled, the current one blinking), the rewards earned at the right.
  _season(m) {
    if (!this._config.show_season || (!m.season && !m.rewards)) return '';
    var n = m.season?.events || 0;
    var live = HL_ACTIVE.includes(m.phase);
    var dots = m.season ? `<div class="dots">${Array.from({ length: HL_SEASON_EVENTS }, (_, i) => `<i class="${i < n ? (live && i === n - 1 ? 'cur' : 'on') : ''}"></i>`).join('')}</div>` : '';
    var label = m.winter || !m.season?.label ? this._t('this_winter') : this._t('winter', { s: m.season.label });
    var total = m.rewards ? Number(m.rewards.state) : m.season.total;
    return `<div class="index"><ha-icon icon="mdi:snowflake"></ha-icon><div class="sv"><div class="srow"><span class="il">${hlEsc(label)}</span>` +
      `<span class="iv">${m.season ? `${n} <small>${hlEsc(this._t('events', { n: HL_SEASON_EVENTS }))}</small>` : ''}` +
      `${Number.isFinite(total) ? `${m.season ? ' · ' : ''}<span class="good">${this._money(total, m)}</span>` : ''}</span></div>${dots}</div></div>`;
  }

  // The period's consumption (the integration's meter period, a day by default), folded under its title: the total
  // and its cost, the tariff now, the split between the tiers, the biggest rooms (the others summed), and the age of the
  // data (Hilo gives some homes the next day only). The total is the tier meters' sum: `sensor.hilo_energy_total` is the
  // integration's lifetime counter, their source.
  _consumption(m) {
    if (!this._config.show_consumption) return '';
    var meters = ['energy_low', 'energy_medium', 'energy_high'].map((r) => this._role(r));
    var vals = meters.map((x) => Number(x?.state));
    if (!vals.some((v) => Number.isFinite(v))) return '';
    var [low, med, high] = vals.map((v) => (Number.isFinite(v) ? v : 0));
    var total = low + med + high;
    var tot = meters.find((x) => x && Number.isFinite(Number(x.state)));
    var lang = this._fmtLang();
    var open = !!this._open;
    var head = `<button class="fold${open ? ' open' : ''}" data-action="fold" aria-expanded="${open}"><ha-icon icon="mdi:chart-bar"></ha-icon><span>${hlEsc(this._t('consumption'))}</span>` +
      `<span class="aside">${hlEsc(this._t(hlPeriodKey(tot), { v: hlNum(total, lang) }))}</span><ha-icon class="chev" icon="mdi:chevron-right"></ha-icon></button>`;
    if (!open) return `<div class="section">${head}</div>`;
    var cost = this._role('cost_total');
    var rate = this._role('rate_current');
    var tier = hlTier(this._role('tariff'), rate, this._role('rate_low'), this._role('rate_medium'));
    // The plan as Hydro-Québec writes it: "flex d" -> "Flex D".
    var plan = rate?.attributes?.Plan ? String(rate.attributes.Plan).replace(/(^|\s)\S/g, (x) => x.toUpperCase()) : '';
    var price = Number(rate?.state);
    var chip = tier ? `<span class="chip ${tier}">${hlEsc([plan, this._t(`tier_${tier}`)].filter(Boolean).join(' · '))}${Number.isFinite(price) ? ` · ${hlNum(price * 100, lang)} ¢/kWh` : ''}</span>` : '';
    var tiers = total > 0
      ? `<div class="tiers">${[['lo', low], ['me', med], ['hi', high]].filter(([, v]) => v > 0).map(([k, v]) => `<span class="${k}" style="flex:${v}"></span>`).join('')}</div>` +
        `<div class="tier-axis">${[['lo', low, 'tier_low'], ['me', med, 'tier_medium'], ['hi', high, 'tier_high']].filter(([, v]) => v > 0)
          .map(([k, v, t]) => `<span><i class="${k}"></i>${hlEsc(this._t(t))} · ${hlNum(v, lang)} kWh</span>`).join('')}</div>` : '';
    var found = this._lookup('rooms', () => hlRooms(this._hass, this._config.rooms));
    var rooms = found.map((r) => ({ ...r, v: this._roomValue(r) })).filter((r) => Number.isFinite(r.v) && r.v > 0);
    var own = rooms.filter((r) => !r.other).sort((x, y) => y.v - x.v), other = rooms.filter((r) => r.other);
    var k = Math.max(1, Number(this._config.room_count) || 4);
    var shown = own.slice(0, k), rest = own.slice(k);
    var list = shown.map((r) => [hlEsc(r.name), r.v, '', r.entity]);
    if (rest.length) list.push([hlEsc(this._t('others', { n: rest.length })), rest.reduce((s, r) => s + r.v, 0), ' other', '']);
    for (var r of other) list.push([hlEsc(this._t('other_loads')), r.v, ' other', r.entity]);
    // Without the integration's unknown source meter (missing, or left unavailable once retired), the other loads are what the rooms leave of the total, as Home
    // Assistant's energy dashboard shows its untracked consumption; a gap under 0.05 kWh is the meters' lag, not a load.
    var left = total - own.reduce((s, x) => s + x.v, 0);
    if (!found.some((x) => x.other && Number.isFinite(this._roomValue(x))) && own.length && left >= 0.05) list.push([hlEsc(this._t('other_loads')), left, ' other', '']);
    var max = Math.max(...list.map((r) => r[1]), 0.001);
    var rows = list.length ? `<div class="rooms">${list.map(([n, v, o, id]) => (id ? `<button class="rn${o}" data-action="more" data-entity="${hlEsc(id)}">${n}</button>` : `<span class="rn${o}">${n}</span>`) +
      `<span class="rb"><span class="${o.trim()}" style="width:${((v / max) * 100).toFixed(1)}%"></span></span><span class="rv">${hlNum(v, lang)}</span>`).join('')}</div>` : '';
    var age = m.now - Date.parse(tot.last_updated || tot.last_changed || m.now);
    var upd = age > 2 * 3600000
      ? `<div class="upd"><ha-icon icon="mdi:clock-outline"></ha-icon>${hlEsc(this._t('data_as_of', { d: `${this._date(m.now - age, { month: 'short', day: 'numeric' })}, ${this._clock(m.now - age)}` }))}</div>` : '';
    return `<div class="section">${head}<div class="crow"><span class="big">${hlNum(total, lang)} <small>kWh</small></span>` +
      `${cost && Number.isFinite(Number(cost.state)) ? `<span class="cost">${this._money(cost.state, m)}</span>` : ''}${chip}</div>${tiers}${rows}${upd}</div>`;
  }

  // The home's live power, read from the Hydro-Québec meter by the gateway (`sensor.meter00_power`): the value with a
  // pulsing dot while it is fresh, a click opens its history.
  _power(m) {
    var w = hlWatts(m.power);
    if (w == null) return '';
    var [v, u] = hlPowerText(w, this._fmtLang());
    return `<button class="live" data-action="more" data-entity="${hlEsc(m.power.entity_id)}"><span class="lico"><ha-icon icon="mdi:flash"></ha-icon></span>` +
      `<span class="ll">${hlEsc(this._t('power_now'))}<i class="pulse"></i></span><span class="lv">${v} <small>${u}</small></span></button>`;
  }

  _body(m) {
    if (m.phase === 'unavailable' && !m.id) return '';
    return this._event(m) + this._power(m) + this._season(m) + this._consumption(m);
  }

  _update() {
    if (!this._config || !this._hass || !this.shadowRoot) return;
    var m = this._model();
    var body = this._compact() ? this._mini(m) : this._body(m);
    var html = `<ha-card class="phase-${m.phase}${this._compact() ? ' compact' : ''}" style="--hl-color:${m.color}">${this._banner(m)}${body}</ha-card>`;
    if (html === this._sig) return;
    this._sig = html;
    var root = this.shadowRoot;
    if (!root.querySelector('style')) {
      root.innerHTML = `<style>${HL_STYLES}</style>${html}`;
      return;
    }
    var tpl = document.createElement('template');
    tpl.innerHTML = html;
    var card = root.querySelector('ha-card');
    var next = tpl.content.firstElementChild;
    for (var at of Array.from(next.attributes)) card.setAttribute(at.name, at.value);
    hlMorph(card, next);
  }
}

export var HL_STYLES = `
:host { display: block; height: 100%; }
ha-card { height: 100%; box-sizing: border-box; padding: 12px; display: flex; flex-direction: column; gap: 12px; container-type: inline-size; overflow: hidden; }
ha-card.compact { gap: 10px; }
button { all: unset; box-sizing: border-box; cursor: pointer; border-radius: 8px; }
button:focus-visible { outline: 2px solid var(--primary-color, #03a9f4); outline-offset: 1px; }
.banner { position: relative; overflow: hidden; flex: none; margin: -12px -12px 0; height: 90px; border-radius: var(--ha-card-border-radius, 12px) var(--ha-card-border-radius, 12px) 0 0; background: #e8f0f7; color: #0d2a45; }
.banner.summer { background: #eef4e6; }
.banner.night { background: #1f2633; color: #fff; }
.banner.night.summer { background: #24292f; }
.hl-scene { position: absolute; right: 0; bottom: 10px; width: 200px; height: 80px; }
.banner.zbtn .hl-scene { right: 30px; }
.ground { position: absolute; left: 0; right: 0; bottom: 0; height: 10px; background: repeating-linear-gradient(90deg, #f4f8fb 0 18px, #dfe8ef 18px 19px); box-shadow: inset 0 2px 0 #c9d6e0; }
.summer .ground { background: repeating-linear-gradient(90deg, #a9cc7a 0 18px, #98bd69 18px 19px); box-shadow: inset 0 2px 0 #87ad58; }
.night .ground { background: repeating-linear-gradient(90deg, #3d4757 0 18px, #333c4a 18px 19px); box-shadow: inset 0 2px 0 #4d5868; }
.night.summer .ground { background: repeating-linear-gradient(90deg, #39462f 0 18px, #313d28 18px 19px); box-shadow: inset 0 2px 0 #4a5a3d; }
.hl-wall { fill: #e4d6c1; } .hl-siding { stroke: #d3c3ab; stroke-width: .6; } .hl-roof { fill: #7a5547; } .hl-chimney { fill: #8d6e63; }
.hl-door { fill: #8d6e63; } .hl-knob { fill: #f5d48a; }
.night .hl-wall { fill: #57503f; } .night .hl-siding { stroke: #4b4537; } .night .hl-roof { fill: #3e2d27; } .night .hl-chimney, .night .hl-door { fill: #4e3a33; }
.hl-snow, .hl-bank { fill: #fff; } .night .hl-snow, .night .hl-bank { fill: #dfe7f0; }
.hl-flake { fill: #b3c8dc; animation: hl-fall 6s linear infinite; } .night .hl-flake { fill: #fff; }
@keyframes hl-fall { from { transform: translate(0, -10px); opacity: 0; } 15% { opacity: 1; } to { transform: translate(6px, 70px); opacity: 0; } }
.hl-sun { fill: #f5b400; } .hl-sunw { animation: hl-glow 4s ease-in-out infinite; transform-origin: 36px 22px; } .night .hl-sun { fill: #f4f1dc; }
@keyframes hl-glow { 50% { transform: scale(1.08); } }
.hl-grass { fill: none; stroke: #6e9b3e; stroke-width: 1.2; stroke-linecap: round; }
.hl-win rect { stroke: #fff; stroke-width: 1.2; } .hl-win path { stroke: #fff; stroke-width: 1; }
.hl-win.lit rect { fill: #ffe9a6; } .hl-win.warm rect { fill: #ffb48a; } .hl-win.dim rect { fill: #6b7b8c; }
.night .hl-win rect, .night .hl-win path { stroke: #6d6458; }
.night .hl-win.lit rect { filter: drop-shadow(0 0 3px #ffc46b); } .night .hl-win.warm rect { filter: drop-shadow(0 0 4px #ff8a50); } .night .hl-win.dim rect { fill: #2b3442; }
.hl-smoke circle { fill: #cfd8dc; opacity: 0; animation: hl-smoke 3s ease-out infinite; } .night .hl-smoke circle { fill: #8a96a3; }
.hl-smoke circle:nth-child(2) { animation-delay: -1s; } .hl-smoke circle:nth-child(3) { animation-delay: -2s; }
.hl-smoke.strong circle { fill: #ffccbc; } .night .hl-smoke.strong circle { fill: #c98f7b; }
@keyframes hl-smoke { from { transform: translate(0, 6px) scale(.6); opacity: .9; } to { transform: translate(5px, -6px) scale(1.3); opacity: 0; } }
.hl-link { fill: none; stroke: var(--hl-color); stroke-width: 1.4; stroke-dasharray: 1.4 3.6; stroke-linecap: round; animation: hl-flow 1.2s linear infinite; }
@keyframes hl-flow { to { stroke-dashoffset: -10; } }
.hl-gwb { fill: #fafafa; stroke: #c3cad3; stroke-width: .8; } .night .hl-gwb { fill: #e8eaed; stroke: #9aa3ad; }
.hl-ring { fill: none; stroke: color-mix(in srgb, var(--hl-color) 35%, #e0e0e0); stroke-width: 1.4; }
.hl-led { fill: var(--hl-color); animation: hl-pulse 2s ease-in-out infinite; transform-origin: 90px 70px; }
@keyframes hl-pulse { 50% { transform: scale(1.35); opacity: .7; } }
.phase-unavailable .hl-led { animation: none; }
.temp { position: absolute; z-index: 1; top: 10px; right: 96px; font-size: 11px; font-weight: 500; padding: 1px 8px; border-radius: 10px; background: rgba(255,255,255,.7); color: #1d4f7a; }
.zbtn .temp { right: 126px; }
.night .temp { background: rgba(255,255,255,.12); color: #cfe3f2; }
.banner .header { position: absolute; z-index: 1; left: 12px; top: 0; bottom: 10px; right: 150px; display: flex; align-items: center; gap: 10px; min-width: 0; }
.zbtn .header { right: 180px; }
.hbadge { position: relative; width: 40px; height: 40px; border-radius: 50%; display: grid; place-items: center; flex: none;
  background: rgba(255,255,255,.62); box-shadow: inset 0 0 0 1px color-mix(in srgb, var(--hl-color) 22%, transparent); color: var(--hl-color); }
.night .hbadge { background: rgba(255,255,255,.12); box-shadow: inset 0 0 0 1px rgba(255,255,255,.14); }
.hbadge ha-icon { --mdc-icon-size: 24px; }
.brand { position: absolute; right: -6px; bottom: -4px; width: 26px; height: 13px; border-radius: 7px; background: #fff; box-shadow: 0 0 0 1px rgba(0,0,0,.12), 0 1px 2px rgba(0,0,0,.15); }
.hl-brand { display: block; width: 26px; height: 13px; }
.hl-brand text { font: 700 9px Roboto, "Segoe UI", Helvetica, Arial, sans-serif; fill: #14193a; letter-spacing: -.2px; }
.hl-brand circle { fill: #f7a01d; }
.titles { flex: 1 1 0; min-width: 5ch; display: flex; flex-direction: column; }
.trow { display: flex; align-items: center; gap: 8px; min-width: 0; }
:host([hide-title]) .name, :host([hide-subtitle]) .sub { display: none; }
.name { font-size: 16px; font-weight: 500; line-height: 1.25; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; flex: 0 1 auto; min-width: 0; }
.sub { font-size: 13px; color: #3b5b78; margin-top: 2px; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
.night .sub { color: rgba(255,255,255,.78); }
.st { display: inline-flex; align-items: center; gap: 4px; flex: none; min-width: 0; max-width: 100%; box-sizing: border-box; overflow: hidden; padding: 1px 8px; border-radius: 12px; font-size: 11px; font-weight: 500; white-space: nowrap;
  background: color-mix(in srgb, var(--hl-color) 18%, rgba(255,255,255,.78)); color: color-mix(in srgb, var(--hl-color) 45%, #0d2a45); }
.night .st { background: color-mix(in srgb, var(--hl-color) 30%, rgba(8,18,38,.55)); color: color-mix(in srgb, var(--hl-color) 35%, #fff); }
.stt { min-width: 0; overflow: hidden; text-overflow: ellipsis; }
.dot { width: 6px; height: 6px; border-radius: 50%; flex: none; background: var(--hl-color); }
.zoom { position: absolute; z-index: 2; top: 5px; right: 5px; width: 24px; height: 24px; margin: 0; border-radius: 50%; display: grid; place-items: center;
  color: #33506b; background: rgba(255,255,255,.55); box-shadow: inset 0 0 0 1px rgba(255,255,255,.7); -webkit-backdrop-filter: blur(4px); backdrop-filter: blur(4px); }
.zoom:hover { background: rgba(255,255,255,.75); }
.zoom ha-icon { --mdc-icon-size: 16px; }
.night .zoom { color: #fff; background: rgba(255,255,255,.12); box-shadow: inset 0 0 0 1px rgba(255,255,255,.2); }
.night .zoom:hover { background: rgba(255,255,255,.22); }
.section { display: flex; flex-direction: column; gap: 6px; }
.tl-bar { position: relative; display: flex; gap: 2px; height: 10px; }
.compact .tl-bar { height: 8px; }
.ph { border-radius: 3px; opacity: .35; } .ph.done { opacity: .9; }
.ph.pre { background: #f4511e; } .ph.red { background: #ffa600; } .ph.rec { background: #43a047; }
.phase-pre_heat .ph.pre, .phase-reduction .ph.red, .phase-recovery .ph.rec { opacity: 1; }
.cursor { position: absolute; top: -3px; width: 3px; height: 16px; margin-left: -1.5px; border-radius: 2px; background: var(--primary-text-color); box-shadow: 0 0 0 2px var(--card-background-color, #fff); }
.compact .cursor { height: 14px; }
.tl-axis { position: relative; height: 15px; font-size: 11px; color: var(--secondary-text-color); }
.tl-axis span { position: absolute; top: 0; white-space: nowrap; } .tl-axis .end { right: 0; }
.tl-axis b { font-weight: 500; color: var(--primary-text-color); }
@container (max-width: 330px) { .tl-axis b { display: none; } }
@container (max-width: 180px) { .tl-axis .pre { display: none; } }
.line { display: flex; align-items: center; gap: 6px; font-size: 12px; color: var(--secondary-text-color); min-width: 0; }
.line span { white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
.line ha-icon { --mdc-icon-size: 16px; flex: none; }
.tiles { display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 6px; }
.tiles.one { grid-template-columns: minmax(0, 1fr); }
.tile { display: flex; flex-direction: column; gap: 2px; padding: 8px 10px; border-radius: 10px; min-width: 0; background: var(--secondary-background-color, rgba(128,128,128,.1)); }
.tl { font-size: 11px; color: var(--secondary-text-color); white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
.tv { font-size: 18px; font-weight: 500; color: var(--primary-text-color); white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
.tv small, .big small, .iv small { font-size: 11px; font-weight: 400; color: var(--secondary-text-color); }
.good { color: var(--success-color, #43a047); } .tv.bad { color: var(--error-color, #db4437); }
.pbar { display: block; height: 5px; border-radius: 3px; margin-top: 4px; background: color-mix(in srgb, var(--hl-color) 18%, transparent); overflow: hidden; }
.pbar span { display: block; height: 100%; border-radius: 3px; background: var(--hl-color); }
.pbar.over span { background: var(--error-color, #db4437); }
.index { display: flex; align-items: flex-start; gap: 8px; padding: 8px 10px; border-radius: 10px; background: var(--secondary-background-color, rgba(128,128,128,.1)); }
.index ha-icon { --mdc-icon-size: 18px; color: #039be5; flex: none; }
.sv { flex: 1; min-width: 0; display: flex; flex-direction: column; gap: 5px; }
.srow { display: flex; align-items: baseline; gap: 8px; }
.il { flex: 1; min-width: 0; font-size: 13px; color: var(--secondary-text-color); white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
.iv { font-size: 13px; font-weight: 500; color: var(--primary-text-color); white-space: nowrap; }
.dots { display: grid; grid-template-columns: repeat(30, minmax(0, 1fr)); gap: 2px; }
.dots i { height: 5px; border-radius: 2px; background: color-mix(in srgb, #039be5 16%, transparent); }
.dots i.on { background: #039be5; } .dots i.cur { background: var(--hl-color); animation: hl-blink 1.6s ease-in-out infinite; }
@keyframes hl-blink { 50% { opacity: .4; } }
.fold { display: flex; align-items: center; gap: 6px; font-size: 12px; font-weight: 500; text-transform: uppercase; letter-spacing: .04em; color: var(--secondary-text-color); }
.fold ha-icon { --mdc-icon-size: 16px; }
.fold .aside { margin-left: auto; text-transform: none; letter-spacing: 0; font-weight: 400; font-size: 11px; }
.fold .chev { transition: transform .2s; }
.fold.open .aside { display: none; } .fold.open .chev { transform: rotate(90deg); margin-left: auto; }
.crow { display: flex; align-items: baseline; gap: 8px; flex-wrap: wrap; }
.big { font-size: 22px; font-weight: 500; color: var(--primary-text-color); }
.cost { font-size: 13px; color: var(--secondary-text-color); }
.chip { margin-left: auto; align-self: center; font-size: 11px; font-weight: 500; padding: 1px 8px; border-radius: 12px; white-space: nowrap; }
.chip.low { background: color-mix(in srgb, #43a047 16%, transparent); color: color-mix(in srgb, #43a047 55%, var(--primary-text-color)); }
.chip.medium { background: color-mix(in srgb, #ffa600 18%, transparent); color: color-mix(in srgb, #ffa600 45%, var(--primary-text-color)); }
.chip.high { background: color-mix(in srgb, #db4437 16%, transparent); color: color-mix(in srgb, #db4437 60%, var(--primary-text-color)); }
.tiers { display: flex; gap: 2px; height: 8px; } .tiers span { border-radius: 3px; }
.lo { background: #43a047; } .me { background: #ffa600; } .hi { background: #db4437; }
.tier-axis { display: flex; justify-content: space-between; gap: 8px; font-size: 11px; color: var(--secondary-text-color); }
.tier-axis span { white-space: nowrap; }
.tier-axis i { display: inline-block; width: 8px; height: 8px; border-radius: 50%; margin-right: 5px; }
.rooms { display: grid; grid-template-columns: minmax(0, auto) minmax(40px, 1fr) auto; gap: 6px 10px; align-items: center; font-size: 12px; margin-top: 4px; }
.rn { color: var(--primary-text-color); white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
.rn { text-align: left; border-radius: 4px; min-width: 0; } .rn.other { color: var(--secondary-text-color); }
.rb { height: 6px; border-radius: 3px; background: color-mix(in srgb, var(--secondary-text-color) 12%, transparent); overflow: hidden; }
.rb span { display: block; height: 100%; border-radius: 3px; background: #26a69a; } .rb span.other { background: var(--secondary-text-color); opacity: .5; }
.rv { font-variant-numeric: tabular-nums; text-align: right; color: var(--primary-text-color); }
.upd { display: flex; align-items: center; gap: 4px; font-size: 11px; color: var(--secondary-text-color); }
.upd ha-icon { --mdc-icon-size: 14px; }
.mini { display: flex; flex-direction: column; gap: 4px; }
.live { display: flex; align-items: center; gap: 8px; padding: 6px 10px 6px 6px; border-radius: 10px; min-width: 0; background: var(--secondary-background-color, rgba(128,128,128,.1)); }
.lico { width: 28px; height: 28px; border-radius: 50%; display: grid; place-items: center; flex: none; color: #f9a825; background: color-mix(in srgb, #f9a825 18%, transparent); }
.lico ha-icon { --mdc-icon-size: 18px; }
.ll { flex: 1; min-width: 0; display: flex; align-items: center; gap: 6px; font-size: 13px; color: var(--secondary-text-color); white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
.pulse { width: 6px; height: 6px; border-radius: 50%; flex: none; background: var(--success-color, #43a047); animation: hl-live 2s ease-out infinite; }
@keyframes hl-live { 0% { box-shadow: 0 0 0 0 color-mix(in srgb, var(--success-color, #43a047) 55%, transparent); } 100% { box-shadow: 0 0 0 6px transparent; } }
.lv { font-size: 18px; font-weight: 500; color: var(--primary-text-color); white-space: nowrap; font-variant-numeric: tabular-nums; }
.lv small { font-size: 11px; font-weight: 400; color: var(--secondary-text-color); }
.mini .live { padding: 4px 8px 4px 4px; margin-top: 2px; } .mini .lico { width: 24px; height: 24px; } .mini .lico ha-icon { --mdc-icon-size: 16px; } .mini .lv { font-size: 16px; }
.mini .big { font-size: 20px; }
@container (max-width: 360px) { .temp, .hl-gw, .hl-link { display: none; } .banner .header { right: 92px; } .zbtn .header { right: 122px; } }
@container (max-width: 250px) { .stt { display: none; } .st { padding: 5px; } .hl-scene { opacity: .55; } .banner .header { right: 12px; } .zbtn .header { right: 36px; } }
@media (prefers-reduced-motion: reduce) { .hl-flake, .hl-smoke circle, .hl-link, .hl-led, .hl-sunw, .dots i.cur, .pulse { animation: none; } .hl-smoke circle { opacity: .6; } }
`;
