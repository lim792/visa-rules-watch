# Visa Rules Watch

A public site that helps ordinary travellers answer two questions: what visa rules recently changed, and what a given passport needs for a given destination. A daily Grok Bot routine researches official sources and commits JSON to this repository. The site is fully data-driven.

- Live site: [https://lim792.github.io/visa-rules-watch/](https://lim792.github.io/visa-rules-watch/)
- RSS feed: [https://lim792.github.io/visa-rules-watch/feed.xml](https://lim792.github.io/visa-rules-watch/feed.xml)

The site is plain HTML, CSS and JavaScript. It needs no build step and no backend. GitHub Pages should serve the `main` branch from the repository root. There are no API keys in this project. The visual design follows the shared light-mode system in [`docs/DESIGN.md`](docs/DESIGN.md).

Until the first real rows arrive, `data/changes.json` and `data/rules.json` are empty arrays. The site then shows fictional example corridors from `data/demo-*.json` and a clear **Example data** banner.

## How data is updated

A Grok Bot routine, kept outside this site’s code, runs once a day. It opens official government and embassy pages, records confirmed visa-rule changes, refreshes a curated set of passport → destination rules, and updates `data/status.json`. The reusable prompt lives in [`prompts/visa-watch-routine.md`](prompts/visa-watch-routine.md).

```mermaid
flowchart LR
  official[Official government and embassy pages]
  routine[Daily Grok Bot routine]
  changes[data/changes.json]
  rules[data/rules.json]
  status[data/status.json]
  site[Static site on GitHub Pages]
  action[GitHub Actions]
  feed[feed.xml]

  official --> routine
  routine --> changes
  routine --> rules
  routine --> status
  changes --> site
  rules --> site
  status --> site
  changes --> action
  action --> feed
  feed --> readers[RSS readers]
  site --> visitors[Travellers]
```

1. The routine searches official sources and writes the data files.
2. GitHub Pages serves `index.html`, which reads the JSON files in the browser.
3. A push to `main` that changes `data/changes.json` runs `scripts/build-feed.mjs` and commits `feed.xml` when the feed changed.

## Data schema

Full field notes are in [`data/README.md`](data/README.md).

### `data/changes.json`

An array of rule changes, newest first. Each object has:

| Field | Meaning |
| --- | --- |
| `id` | Stable unique slug |
| `date_announced` | `YYYY-MM-DD` |
| `date_effective` | Optional `YYYY-MM-DD` |
| `countries_affected` | Destination `{ iso2, name }` objects |
| `passports_affected` | ISO2 list, or `"all"` |
| `change_type` | `visa-free-added`, `visa-free-removed`, `stay-length-changed`, `e-visa-eta-introduced`, `fee-change`, `entry-requirement`, `suspension`, or `other` |
| `summary` | One or two plain sentences |
| `before` / `after` | Previous and new rule |
| `official_source_url` | Required government, embassy or official page |
| `extra_source_urls` | Further official URLs |
| `verified_on` | Date the official source was last opened |

### `data/rules.json`

A curated list of popular passport → destination pairs, not the whole world. Each object has `passport`, `destination`, `requirement` (`visa-free`, `visa on arrival`, `e-visa`, `eTA`, or `visa required`), `max_stay`, `notes`, `official_source_url` and `last_checked`. If a pair is missing, the site says it is not covered yet and links to the destination’s official page rather than guessing.

### `data/status.json`

`last_run`, `changes_count`, `rules_count` and `notes`.

### Demo files

`data/demo-changes.json`, `data/demo-rules.json`, `data/demo-status.json` and `data/demo-countries.json` are labelled example data. The site uses them only when the live change and rule files are empty.

## Disclaimer

Visa Rules Watch is not legal advice. Rules change, and a summary can lag behind an official notice. Always confirm the current requirement, stay length and documents with the official source before you travel.

## Run locally

From the repository root:

```bash
python3 -m http.server 8000
```

Then open [http://localhost:8000](http://localhost:8000).

To rebuild the RSS feed after editing `data/changes.json`:

```bash
node scripts/build-feed.mjs
```

Node.js is required only for that feed script. The website itself has no build step.

To preview the empty live state without the example banner, open `?preview=empty`.

## Licence

This project is released under the [MIT Licence](LICENSE). Copyright lim792.
