// ── Mini card ────────────────────────────────────────────────────────────────
// The full card drawn compact, like the other ha-* mini cards: its detail button (top right, `zoom: false` removes it)
// switches it to the full card and back, and a click anywhere else on the page folds it again.
import { hlEsc } from "./i18n-helpers.js";
import { HiloCard } from "./base-card.js";
import { HL_ACTIVE, hlNum } from "./formatting.js";

export class HiloMiniCard extends HiloCard {
  static getConfigElement() {
    var el = HiloCard.getConfigElement();
    el.mini = true;
    return el;
  }

  disconnectedCallback() {
    super.disconnectedCallback();
    // Back to the compact view once off the page, as the other mini cards.
    this._zoomed = false;
  }

  getCardSize() { return this._zoomed ? super.getCardSize() : 2; }

  getGridOptions() { return this._zoomed ? super.getGridOptions() : { columns: 6, min_columns: 6 }; }

  _compact() { return !this._zoomed; }

  _onOutside() {
    if (this._open) return super._onOutside();
    if (!this._zoomed) return;
    this._zoomed = false;
    this._update();
  }

  _zoomButton() {
    if (this._config.zoom === false) return '';
    var z = !!this._zoomed;
    var label = hlEsc(this._t(z ? 'zoom_out' : 'zoom_in'));
    return `<button class="zoom" data-action="zoom" title="${label}" aria-label="${label}"><ha-icon icon="${z ? 'mdi:arrow-collapse' : 'mdi:arrow-expand'}"></ha-icon></button>`;
  }

  _toggleZoom(ev) {
    this._zoomed = !this._zoomed;
    this._open = false;
    this._update();
    // From the keyboard, the focus follows to the button that replaced this one.
    if (ev.detail === 0) this.shadowRoot.querySelector('.zoom')?.focus({ preventScroll: true });
  }

  // The compact body: during an event, the bar of its phases and the energy used against the allowance; the live power
  // under them, or alone outside an event (the banner tells the next event or the season).
  _mini(m) {
    var e = m.ev, power = this._power(m);
    if (!e || !HL_ACTIVE.includes(m.phase)) return power ? `<div class="mini">${power}</div>` : '';
    var lang = this._fmtLang();
    var line = e.allowed > 0
      ? `<span class="big">${hlNum(e.used, lang)} <small>/ ${hlNum(e.allowed, lang)} kWh</small></span>` +
        `<span class="pbar${e.used >= e.allowed ? ' over' : ''}"><span style="width:${Math.min(100, (e.used / e.allowed) * 100).toFixed(1)}%"></span></span>`
      : '';
    return `<div class="mini">${this._timeline(m, true)}${line}${power}</div>`;
  }
}
