// ── Illustrated header ───────────────────────────────────────────────────────
// Night picture: forced by illustration_theme, else Home Assistant's dark theme alone (a light theme keeps the day
// picture after sunset).
export function hlIsNight(hass, config) {
  var theme = config?.illustration_theme;
  if (theme === 'night') return true;
  if (theme === 'day') return false;
  return !!hass?.themes?.darkMode;
}

// The banner's picture, 200 × 80 at the bottom right of the 90 px banner: the house (windows by phase, smoke from
// the chimney while it heats), the Hilo gateway on the ground with its status ring and the radio link to the house,
// snow banks and falling flakes in season, grass and the sun off season. Everything left of x 80 is sky: the title
// sits there.
export function hlSceneSvg(phase, season) {
  var win = { pre_heat: 'warm', reduction: 'dim', pre_cold: 'dim', appreciation: 'dim' }[phase] || 'lit';
  var smoke = !season || ['reduction', 'pre_cold', 'appreciation', 'unavailable'].includes(phase) ? ''
    : `<g class="hl-smoke${phase === 'pre_heat' ? ' strong' : ''}"><circle cx="175" cy="11" r="2.2"/><circle cx="177" cy="7" r="2.6"/><circle cx="174" cy="4" r="3"/></g>`;
  var pane = (x) => `<g class="hl-win ${win}"><rect x="${x}" y="47" width="15" height="13" rx="1.5"/><path d="M${x + 7.5} 47V60M${x} 53.5H${x + 15}"/></g>`;
  var flakes = [[18, 8], [44, 22], [70, 6], [96, 18], [30, 40], [60, 34], [104, 2], [8, 28]]
    .map(([x, y], i) => `<circle class="hl-flake" style="animation-delay:-${(i * 0.7).toFixed(1)}s" cx="${x}" cy="${y}" r="${i % 3 ? 1.1 : 1.5}"/>`).join('');
  var link = phase === 'unavailable' ? '' : '<path class="hl-link" d="M100 66Q109 56 118 60"/>';
  return '<svg class="hl-scene" viewBox="0 0 200 80" preserveAspectRatio="xMaxYMax meet" aria-hidden="true" focusable="false">' +
    (season ? `<g class="hl-flakes">${flakes}</g>` : '<g class="hl-sunw"><circle class="hl-sun" cx="36" cy="22" r="8"/></g>') +
    `<rect class="hl-chimney" x="170" y="14" width="9" height="18"/>${season ? '<rect class="hl-snow" x="168.5" y="12" width="12" height="3.5" rx="1.75"/>' : ''}${smoke}` +
    '<path class="hl-roof" d="M112 41L150 12L188 41Z"/>' +
    (season ? '<path class="hl-snow" d="M112 41L150 12L188 41L183 41.5L150 16.5L117 41.5Z"/><path class="hl-snow" d="M141 19Q150 11 159 19Q150 15 141 19Z"/>' : '') +
    '<rect class="hl-wall" x="118" y="39" width="64" height="41"/>' +
    '<path class="hl-siding" d="M118 45H182M118 51H182M118 57H182M118 63H182M118 69H182M118 75H182"/>' +
    pane(124) + pane(161) +
    '<rect class="hl-door" x="143" y="58" width="14" height="22" rx="1.5"/><circle class="hl-knob" cx="154" cy="69.5" r="0.9"/>' +
    link +
    '<g class="hl-gw"><rect class="hl-gwb" x="80" y="60" width="20" height="20" rx="6"/><circle class="hl-ring" cx="90" cy="70" r="5"/>' +
    '<circle class="hl-led" cx="90" cy="70" r="2"/></g>' +
    (season ? '<path class="hl-bank" d="M44 80Q60 73 78 80ZM102 80Q110 76 118 80ZM176 80Q190 73 204 80Z"/>'
      : '<path class="hl-grass" d="M64 80l2-5 2 5M70 80l1.5-4 1.5 4M188 80l2-5 2 5M194 80l1.5-4 1.5 4"/>') +
    '</svg>';
}

// The Hilo wordmark for the header icon's brand badge: "hilo" in navy, the i's dot in Hilo orange.
export var HL_BRAND = '<svg class="hl-brand" viewBox="0 0 26 13" aria-hidden="true" focusable="false">' +
  '<text x="13" y="10.2" text-anchor="middle">hılo</text><circle cx="10.05" cy="3.1" r="1.25"/></svg>';
