# Changelog

## 1.3.0 - 2027-01-01

### Features
- **`animations: false`**: stops everything that moves in one card, its animations and its transitions, and keeps its states and its buttons. In YAML and in the visual editor, for the full card and the mini card. Nothing changes without it, and the reduced motion setting of the system still stops them everywhere.

### Performance
- The JavaScript files of the release are minified: they are about a quarter smaller, so dashboards download and read them faster. Nothing else changes.

## 1.2.0 - 2026-12-13

### Features
- Rooms: "Other loads" is shown without the integration's unknown source meter — the total less the rooms, as Home Assistant's energy dashboard counts its untracked consumption — so it stays when `rooms` lists the tariff selects and once the integration retires `unknown_source_tracker` (gone, or left unavailable); that meter, while it has a value (found or listed in `rooms`), still comes first. With a partial `rooms`, the remainder also counts the Hilo devices left out (#13).

## 1.1.3 - 2026-12-12

### Fixes
- **The cards no longer stay in English on the first opening of the app**: only English ships in the bundle, every other language is fetched when a card first needs it, and the cards are redrawn once it is in. That redraw only reached the cards attached to the page, while Home Assistant builds a view's cards and gives them their state before attaching them (one by one in the masonry view, and a cached view keeps them detached): a card drawn in English meanwhile kept English until the page was reloaded. Every card and visual editor configured so far is now redrawn, attached or not; the visual editor sets its labels and lists again once the translations are in; the language picked in Home Assistant's profile is fetched at start-up even when the page does not show it yet; and a language file that fails to load (a cold start, a network hiccup) is fetched again a few times, with a growing delay.

## 1.1.2 - 2026-12-10

### Fixes
- Rooms: the per-device meters of the current Hilo integration are found — one meter per tier (`sensor.<device>_hilo_energy_low`, `_medium`, `_high`), summed per room — besides the single `_hilo_energy_total` meter of older setups; in `rooms`, a room's tariff select (`select.<device>_hilo_energy`) stands for its tier meters (#9).

## 1.1.1 - 2026-12-09

### Fixes
- French: the consumption tiers are called "Tranche 1" / "Tranche 2", Hydro-Québec's own words, instead of "Palier" (#7).
- README: what `show_devices` does (the devices Hilo controls during an event, nothing outside one) and what the two tiers are (#7).

## 1.1.0 - 2026-12-08

### Features
- Live power: the home's power now, read from the Hydro-Québec smart meter by the Hilo gateway (`sensor.meter00_power`, found by itself or set with `entities.power`), on the full card and the mini card, with a pulsing dot; a tap opens its history. `show_power: false` hides it (#5).

## 1.0.0 - 2026-12-08

### Features
- First release: `hilo-card` and its mini version `hilo-mini-card` for the [Hilo](https://www.hiloenergie.com/) integration ([dvd-dev/hilo](https://github.com/dvd-dev/hilo)), Hydro-Québec's peak-event service.
- Illustrated header: the house and the Hilo gateway on a winter scene that follows the event's phase (warm windows and smoke while pre-heating, the house dimmed during the reduction, the gateway's ring in the phase color), the outdoor temperature, a summer scene off season; day or night with Home Assistant's theme.
- The event: pre-heat, reduction and recovery on one bar sized by their real length, with the time cursor; the participation mode and its setback (from Hilo, or the `mode` option); the devices controlled and opted out.
- The energy used against the allowance, then what is left (or how far over), and the reward once Hilo has computed it.
- The winter: its events as 30 dots and the rewards earned (from the reward sensor's history); last winter's total off season.
- Consumption, folded under its title: the total of the integration's meter period (the tier meters' sum) and its cost, the current tier (from the tariff select, Flex D peak events included) and rate, the tiers, the biggest rooms (the others summed, the loads Hilo does not see apart) and the age of the data.
- Visual editor, automatic discovery of the Hilo entities (each can be overridden), 22 languages.
