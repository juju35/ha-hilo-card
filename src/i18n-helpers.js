// ── i18n ──────────────────────────────────────────────────────────────────────
import { HlI18n } from "./i18n/hli18n.js";

// Card language: the full code when the dictionary has it (`sr-Latn`), else its base (`fr-CA` -> `fr`), else English.
export function hlLang(lang) {
  var l = String(lang || 'en');
  if (HlI18n[l]) return l;
  l = l.split('-')[0];
  return HlI18n[l] ? l : 'en';
}

// Locale for Intl: Home Assistant's full locale (`fr-CA`, `en-CA`) when its base is the card language, else the card
// language itself. A bare `pt` means European Portuguese here (the dictionary's variant).
export function hlFmtLang(lang, haLang) {
  var ha = String(haLang || '');
  var l = !lang.includes('-') && !HlI18n[ha] && ha.split('-')[0] === lang ? ha : lang;
  return l === 'pt' ? 'pt-PT' : l;
}

// A text of the dictionary, `{name}` placeholders filled from `vars`.
export function hlT(lang, key, vars) {
  var strings = HlI18n[lang] || HlI18n.en;
  var s = strings[key] || HlI18n.en[key] || key;
  if (vars) Object.keys(vars).forEach((k) => { s = s.split(`{${k}}`).join(vars[k]); });
  return s;
}

export function hlEsc(s) {
  return String(s == null ? '' : s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
}
