// ── hilo-card-editor (visual editor, built on HA's ha-form) ──────────────────
import { HILO_CARD_VERSION, pickerDefine } from "./card-picker.js";
import { hlLang, hlT } from "./i18n-helpers.js";
import { HL_OVERRIDABLE } from "./entity-discovery.js";
import { HiloCard } from "./base-card.js";
import { HiloMiniCard } from "./mini-card.js";

export var HL_EDITOR_DEFAULTS = { animations: true, show_title: true, show_subtitle: true, show_temperature: true, show_devices: true, show_season: true,
  show_consumption: true, show_power: true, zoom: true, room_count: 4, illustration_theme: 'auto', mode: 'auto' };

export var HL_LANGUAGES = [['en', 'English'], ['fr', 'Français'], ['de', 'Deutsch'], ['es', 'Español'], ['it', 'Italiano'], ['nl', 'Nederlands'],
  ['pt', 'Português (Portugal)'], ['pl', 'Polski'], ['sr', 'Српски'], ['sr-Latn', 'Srpski (latinica)'], ['ro', 'Română'], ['da', 'Dansk'],
  ['sv', 'Svenska'], ['bg', 'Български'], ['ru', 'Русский'], ['uk', 'Українська'], ['hu', 'Magyar'], ['sk', 'Slovenčina'], ['cs', 'Čeština'],
  ['sl', 'Slovenščina'], ['lv', 'Latviešu'], ['el', 'Ελληνικά']];

export class HiloCardEditor extends HTMLElement {
  setConfig(config) {
    this._config = Object.assign({}, config);
    this._render();
  }

  set hass(hass) {
    var prevLang = this._hass?.language;
    this._hass = hass;
    if (this._form && prevLang === hass?.language) this._form.hass = hass;
    else this._render();
  }

  _lang() {
    return hlLang(this._config?.language || this._hass?.language || 'en');
  }

  _schema() {
    var t = (k) => hlT(this._lang(), k);
    var mini = this.mini || /-mini-card$/.test(this._config.type || '');
    return [
      { name: 'entity', selector: { entity: { domain: 'sensor' } } },
      {
        type: 'grid', name: '', schema: [
          { name: 'name', selector: { text: {} } },
          { name: 'mode', selector: { select: { mode: 'dropdown', options: ['auto', 'moderate', 'bold', 'extreme'].map((v) => ({ value: v, label: t(`mode_${v}`) })) } } },
        ],
      },
      {
        type: 'grid', name: '', schema: ['animations', 'show_title', 'show_subtitle', 'show_temperature', 'show_devices', 'show_season', 'show_consumption', 'show_power']
          .concat(mini ? ['zoom'] : []).map((name) => ({ name, selector: { boolean: {} } })),
      },
      {
        type: 'grid', name: '', schema: [
          { name: 'room_count', selector: { number: { min: 1, max: 12, step: 1, mode: 'box' } } },
          { name: 'illustration_theme', selector: { select: { mode: 'dropdown', options: ['auto', 'day', 'night'].map((v) => ({ value: v, label: t(`theme_${v}`) })) } } },
        ],
      },
      { name: 'language', selector: { select: { mode: 'dropdown', options: HL_LANGUAGES.map(([value, label]) => ({ value, label })) } } },
      {
        type: 'expandable', name: 'entities', title: t('ed_entities'), flatten: false,
        schema: HL_OVERRIDABLE.map((r) => ({ name: r, selector: { entity: { domain: 'sensor' } } })),
      },
    ];
  }

  _render() {
    if (!this._config || !this._hass) return;
    if (!this._form) {
      this._form = document.createElement('ha-form');
      this._form.addEventListener('value-changed', (ev) => this._valueChanged(ev));
      this.appendChild(this._form);
    }
    var lang = this._lang();
    this._form.hass = this._hass;
    this._form.schema = this._schema();
    this._form.computeLabel = (s) => (HL_OVERRIDABLE.includes(s.name) ? hlT(lang, `en_${s.name}`) : hlT(lang, `ed_${s.name}`));
    this._form.computeHelper = (s) => {
      var key = `ed_${s.name}_helper`;
      var txt = hlT(lang, key);
      return txt === key ? undefined : txt;
    };
    this._form.data = Object.assign({}, HL_EDITOR_DEFAULTS, this._config);
  }

  _valueChanged(ev) {
    ev.stopPropagation();
    var value = Object.assign({}, ev.detail.value);
    // Keep the YAML short: drop options left empty or at their default.
    Object.keys(value).forEach((key) => {
      if (value[key] === '' || value[key] === null || value[key] === undefined || value[key] === HL_EDITOR_DEFAULTS[key]) delete value[key];
    });
    if (value.entities) {
      var e = Object.assign({}, value.entities);
      Object.keys(e).forEach((k) => { if (!e[k]) delete e[k]; });
      if (Object.keys(e).length) value.entities = e;
      else delete value.entities;
    }
    if (this._config.type) value = Object.assign({ type: this._config.type }, value);
    var lang = this._lang();
    this._config = value;
    if (lang !== this._lang()) this._render();
    this.dispatchEvent(new CustomEvent('config-changed', { detail: { config: value }, bubbles: true, composed: true }));
  }
}

if (!customElements.get('hilo-card-editor')) {
  pickerDefine('hilo-card-editor', HiloCardEditor);
}

window.customCards = window.customCards || [];
[
  ['hilo-card', HiloCard, 'Hilo Card', 'Hilo (Hydro-Québec) peak events, rewards and per-room consumption'],
  ['hilo-mini-card', HiloMiniCard, 'Hilo Mini Card', 'Compact Hilo card that unfolds into the full card'],
].forEach(([type, cls, name, description]) => {
  if (customElements.get(type)) return;
  pickerDefine(type, cls);
  window.customCards.push({ type, name, description, preview: true, documentationURL: 'https://github.com/juju35/ha-hilo-card' });
});

console.info(`%c HILO-CARD %c v${HILO_CARD_VERSION} `, 'color:#fff;background:#14193a;font-weight:700', 'color:#14193a;background:#f7a01d');
