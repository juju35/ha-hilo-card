# ha-hilo-card

<!-- ha-marketplace:exclude-start -->
[![Marketplace](https://img.shields.io/badge/Marketplace-Custom-41BDF5.svg)](https://www.home-assistant.io/integrations/marketplace/)
[![HACS Validation](https://github.com/juju35/ha-hilo-card/actions/workflows/hacs.yml/badge.svg)](https://github.com/juju35/ha-hilo-card/actions/workflows/hacs.yml)
[![Validate](https://github.com/juju35/ha-hilo-card/actions/workflows/validate.yml/badge.svg)](https://github.com/juju35/ha-hilo-card/actions/workflows/validate.yml)
[![Lint](https://github.com/juju35/ha-hilo-card/actions/workflows/lint.yml/badge.svg)](https://github.com/juju35/ha-hilo-card/actions/workflows/lint.yml)
[![Release](https://img.shields.io/github/v/release/juju35/ha-hilo-card)](https://github.com/juju35/ha-hilo-card/releases/latest)
[![License: MIT](https://img.shields.io/badge/License-MIT-yellow.svg)](https://github.com/juju35/ha-hilo-card/blob/main/LICENSE)
[![Buy Me a Coffee](https://img.shields.io/badge/Buy%20Me%20a%20Coffee-FFDD00?logo=buymeacoffee&logoColor=black)](https://buymeacoffee.com/julienstep9)
<!-- ha-marketplace:exclude-end -->

<p align="center"><img src="https://raw.githubusercontent.com/juju35/ha-hilo-card/main/images/icon.svg" alt="Hilo Card" width="120"></p>

<p align="center">💛 <b>Free and open source.</b> Support my work with a coffee or a <a href="https://github.com/juju35/ha-hilo-card">star on GitHub ⭐</a><br>
<a href="https://buymeacoffee.com/julienstep9"><img src="https://cdn.buymeacoffee.com/buttons/v2/default-yellow.png" alt="Buy Me a Coffee" height="36"></a></p>

<p align="center">
  <a href="https://www.hiloenergie.com/"><img src="https://raw.githubusercontent.com/juju35/ha-hilo-card/main/images/hilo.png" alt="Hilo" width="64"></a>
</p>

Custom Lovelace card for **[Hilo](https://www.hiloenergie.com/)**, Hydro-Québec's peak-event service, in Home Assistant — through the [Hilo integration](https://github.com/dvd-dev/hilo) (dvd-dev/hilo).

Add the card, it finds the Hilo entities by itself: the challenge sensor (`sensor.defi_hilo`), the rewards, the outdoor temperature, the energy meters and the rates.

[![Open your Home Assistant instance and open a repository inside the Marketplace.](https://my.home-assistant.io/badges/hacs_repository.svg)](https://my.home-assistant.io/redirect/marketplace_repository/?owner=juju35&repository=ha-hilo-card&category=plugin)

The card opens on an illustrated header: the house and the Hilo gateway on a winter scene that follows the event. While pre-heating the windows glow warm and the chimney smokes; during the reduction the house dims and the smoke stops; the gateway's ring pulses in the phase color and the radio link to the house flows. Snow falls in season; from April to November the scene turns to summer. The header icon takes the status color, and the scene turns to night with Home Assistant's dark theme (it honours `prefers-reduced-motion`).

| | Light | Dark |
|---|---|---|
| Pre-heating — warm windows, smoke from the chimney | <img src="https://raw.githubusercontent.com/juju35/ha-hilo-card/main/screenshots/preheat.gif" alt="Hilo card, pre-heating animation" width="400"> | <img src="https://raw.githubusercontent.com/juju35/ha-hilo-card/main/screenshots/preheat-dark.gif" alt="Hilo card, pre-heating animation, dark theme" width="400"> |
| Reduction — the house dimmed, the gateway pulsing amber | <img src="https://raw.githubusercontent.com/juju35/ha-hilo-card/main/screenshots/reduction.gif" alt="Hilo mini card, reduction animation" width="400"> | <img src="https://raw.githubusercontent.com/juju35/ha-hilo-card/main/screenshots/reduction-dark.gif" alt="Hilo mini card, reduction animation, dark theme" width="400"> |
| Off season — summer scene and last winter's total | <img src="https://raw.githubusercontent.com/juju35/ha-hilo-card/main/screenshots/offseason.gif" alt="Hilo card off season" width="400"> | <img src="https://raw.githubusercontent.com/juju35/ha-hilo-card/main/screenshots/offseason-dark.gif" alt="Hilo card off season, dark theme" width="400"> |

| Card | Dark theme |
|---|---|
| <img src="https://raw.githubusercontent.com/juju35/ha-hilo-card/main/screenshots/card.png" alt="Hilo card during a reduction" width="400"> | <img src="https://raw.githubusercontent.com/juju35/ha-hilo-card/main/screenshots/card-dark.png" alt="Hilo card during a reduction, dark theme" width="400"> |
| <img src="https://raw.githubusercontent.com/juju35/ha-hilo-card/main/screenshots/card-consumption.png" alt="Hilo card with the consumption section unfolded" width="400"> | <img src="https://raw.githubusercontent.com/juju35/ha-hilo-card/main/screenshots/card-consumption-dark.png" alt="Hilo card with the consumption section unfolded, dark theme" width="400"> |
| <img src="https://raw.githubusercontent.com/juju35/ha-hilo-card/main/screenshots/card-scheduled.png" alt="Hilo card the day before an event" width="400"> | <img src="https://raw.githubusercontent.com/juju35/ha-hilo-card/main/screenshots/card-scheduled-dark.png" alt="Hilo card the day before an event, dark theme" width="400"> |

| Mini card | Mini card, dark theme |
|---|---|
| <img src="https://raw.githubusercontent.com/juju35/ha-hilo-card/main/screenshots/mini.png" alt="Hilo mini card" width="400"> | <img src="https://raw.githubusercontent.com/juju35/ha-hilo-card/main/screenshots/mini-dark.png" alt="Hilo mini card, dark theme" width="400"> |
| <img src="https://raw.githubusercontent.com/juju35/ha-hilo-card/main/screenshots/mini-zoom.png" alt="Hilo mini card expanded to the full card" width="400"> | <img src="https://raw.githubusercontent.com/juju35/ha-hilo-card/main/screenshots/mini-zoom-dark.png" alt="Hilo mini card expanded to the full card, dark theme" width="400"> |

## Features

- Two cards: `hilo-card` and its mini version `hilo-mini-card` (compact, a detail button unfolds the full card)
- The event's phases — pre-heat, reduction, recovery — on one bar sized by their real length, with a cursor at the current time, and the next event in the header (`Tomorrow 06:00–10:00`)
- The participation mode and its setback (Moderate −3 °C, Bold −4 °C, Extreme −6 °C), from Hilo or from the `mode` option
- The devices controlled during the event and those opted out (shown only while an event is announced or under way, when Hilo gives the count)
- The energy used against the allowance, then what is left (or how far over the limit), and the reward once Hilo has computed it; while pre-heating, when the allowance will be known
- The live power of the home, read from the Hydro-Québec smart meter by the Hilo gateway (`sensor.meter00_power`), on the full card and the mini card; a tap opens its history
- The winter: its events as 30 dots (Hilo calls at most 30 a winter, December 1 to March 31) and the rewards earned
- Consumption, folded under its title (it folds back on a click elsewhere): the total of the integration's meter period (today by default; this week or this month when the meters reset weekly or monthly) and its cost, the current rate with its tier — a Flex D peak event shows in red —, the split between the two tiers (Tier 1: the energy billed at the base rate, the first 40 kWh a day on rate D / Flex D — the integration's `low` meter; Tier 2: the energy beyond that, billed at the higher rate — its `medium` meter), the biggest rooms (each device's meters: its `_hilo_energy_low` / `_medium` / `_high` tier meters summed, or a single `_hilo_energy_total` meter on older setups; the others summed on one line, the loads Hilo does not see apart — the integration's `unknown_source_tracker` meter, or else the total less the rooms), and the date of the data when Hilo only gives it the next day
- Outdoor temperature on the banner; a tap on it, on the header icon or on a room opens its entity
- Dates and times in Home Assistant's time format, and in the server's time zone when your profile asks for it
- Automatic discovery of the Hilo entities, each of which can be overridden
- Visual editor for every option
- 22 languages

## Supported integrations

| Integration | What the cards read |
|---|---|
| <img src="https://raw.githubusercontent.com/juju35/ha-hilo-card/main/images/hilo.png" alt="" width="16"> [Hilo](https://github.com/dvd-dev/hilo) (dvd-dev/hilo) | The challenge sensor (`next_events`: phases, mode, allowance, used energy, devices, reward), the rewards and their history, the outdoor temperature, the energy meters (with the integration's *generate energy meters* option) and the rate and cost sensors |

## Prerequisites

- Home Assistant 2024.8 or later
- The [Hilo integration](https://github.com/dvd-dev/hilo) set up with your Hilo account
- For the consumption section: the integration's **energy meters** option. It creates the tier meters (`sensor.hilo_energy_total_low`, `_medium`, `_high`, reset every meter period — a day by default), whose sum is the total the card shows, the tariff select (`select.hilo_energy_total`) and one meter per device (`sensor.<device>_hilo_energy_total`). `sensor.hilo_energy_total` itself is their lifetime source counter: the card does not read it

<!-- ha-marketplace:exclude-start -->
## Installation

### Via the Marketplace (recommended)

Click the button below to add the repository directly:

[![Add to the Marketplace](https://my.home-assistant.io/badges/hacs_repository.svg)](https://my.home-assistant.io/redirect/marketplace_repository/?owner=juju35&repository=ha-hilo-card&category=plugin)

Or manually:

1. Open **Settings → Marketplace → Add from link** (top right; this needs a GitHub account connected)
2. Add `https://github.com/juju35/ha-hilo-card` — Category: **Dashboard** (Lovelace)
3. Open **Hilo Card** and click **Install**
4. Clear your browser cache and refresh

The Marketplace registers the dashboard resource for you: `/local/community/ha-hilo-card/hilo-card.js`.

### Manual

1. Download `hilo-card.js` and the `hilo-card.i18n.*.js` translation files from the [latest release](https://github.com/juju35/ha-hilo-card/releases/latest)
2. Copy them all to `/config/www/` (without the translation files, the cards show in English)
3. Go to **Settings → Dashboards → Resources** → Add resource:
   - URL: `/local/hilo-card.js`
   - Type: **JavaScript Module**
4. Clear your browser cache and refresh
<!-- ha-marketplace:exclude-end -->

## Configuration

### Visual editor

Add a card, search for **Hilo Card** (or **Hilo Mini Card**): every option has a field in the visual editor, except `rooms` (YAML only).

### Minimal

```yaml
type: custom:hilo-card
```

The card finds `sensor.defi_hilo` (or any sensor carrying `next_events`, if you renamed it) and the other Hilo entities by themselves.

### Mini card

```yaml
type: custom:hilo-mini-card
```

The mini card shows the header and, during an event, the phases bar and the energy used against the allowance. Its top right button unfolds the full card; a click anywhere else folds it back.

### Full options

```yaml
type: custom:hilo-card
entity: sensor.defi_hilo
name: Home
mode: bold
show_title: true
show_subtitle: true
show_temperature: true
show_devices: true
show_season: true
show_consumption: true
show_power: true
room_count: 4
illustration_theme: auto
language: fr
rooms:
  - entity: select.salon_hilo_energy
    name: Living room
  - select.cuisine_hilo_energy
entities:
  rewards: sensor.recompenses_hilo
  outdoor: sensor.outdoor_weather_hilo
  energy_low: sensor.hilo_energy_total_low
  energy_medium: sensor.hilo_energy_total_medium
  rate_current: sensor.home_hilo_gateway_hilo_rate_current
  cost_total: sensor.home_hilo_gateway_hilo_cost_total
  power: sensor.meter00_power
```

### Options reference

| Option | Card | Default | Description |
|---|---|---|---|
| `entity` | both | auto | The Hilo challenge sensor (`sensor.defi_hilo`) |
| `name` | both | `Hilo` | Title of the card |
| `mode` | both | `auto` | Participation mode shown with the reduction: `moderate`, `bold`, `extreme`; `auto` takes Hilo's |
| `show_title` | both | `true` | Show the title |
| `show_subtitle` | both | `true` | Show the subtitle (what comes next) |
| `show_temperature` | both | `true` | Show the outdoor temperature on the banner |
| `show_devices` | both | `true` | During an event (announced or under way), show the number of devices Hilo controls and of those opted out; no effect outside an event |
| `show_season` | both | `true` | Show the winter's events and rewards |
| `show_consumption` | both | `true` | Show the consumption section |
| `show_power` | both | `true` | Show the live power of the smart meter (`sensor.meter00_power`) |
| `room_count` | both | `4` | Rooms listed before the others are summed |
| `illustration_theme` | both | `auto` | `auto` follows Home Assistant's theme, `day` or `night` forces it |
| `animations` | both | `true` | The animations and the transitions: `false` stops everything that moves in this card, as the reduced motion setting of the system does for all of them |
| `language` | both | auto | Force a language (see [Translations](#translations)) |
| `zoom` | mini | `true` | Show the detail button that unfolds the full card |
| `rooms` | both | auto | **YAML only.** The rooms to list: entity ids, or `{ entity, name }` — a room's tariff select (`select.<device>_hilo_energy`, its tier meters summed) or a single energy meter. Without the `unknown_source_tracker` meter, *Other loads* is the total less the listed rooms: it then also counts the Hilo devices left out of the list |
| `entities` | both | auto | Override any discovered entity: `rewards`, `outdoor`, `energy_low`, `energy_medium`, `energy_high`, `rate_current`, `cost_total`, `power` |

"both": the mini card uses the option in its unfolded view too.

## Development

```bash
npm run build        # builds dist/hilo-card.js
npm test             # unit tests
npm run screenshots  # regenerates the README screenshots and the GIFs (Playwright + ffmpeg)
```

## Translations

The cards auto-detect the language from your Home Assistant settings. Currently supported:

| Language | Code |
|---|---|
| English | `en` |
| Français | `fr` |
| Deutsch | `de` |
| Español | `es` |
| Српски | `sr` |
| Srpski (latinica) | `sr-Latn` |
| Italiano | `it` |
| Nederlands | `nl` |
| Português (Portugal) | `pt` |
| Polski | `pl` |
| Română | `ro` |
| Dansk | `da` |
| Svenska | `sv` |
| Български | `bg` |
| Русский | `ru` |
| Українська | `uk` |
| Magyar | `hu` |
| Slovenčina | `sk` |
| Čeština | `cs` |
| Slovenščina | `sl` |
| Latviešu | `lv` |
| Ελληνικά | `el` |

Other regional variants fall back to their base language (`fr-CA` uses the French texts), and unsupported languages to English.

## License

[MIT](https://github.com/juju35/ha-hilo-card/blob/main/LICENSE)

Hilo and its logo are trademarks of Hilo Énergie inc., a subsidiary of Hydro-Québec. This project is not affiliated with Hilo or Hydro-Québec.

## Support

If you find this project useful, you can support its development:

<a href="https://buymeacoffee.com/julienstep9"><img src="https://cdn.buymeacoffee.com/buttons/v2/default-yellow.png" alt="Buy Me a Coffee" height="50"></a>
