# Visa Rules Watch data

These files are the contract between the daily Grok Bot routine and the static site. Keep JSON valid, pretty-printed with two-space indentation, and in British English.

The live files start empty. The site then loads the `demo-*.json` files and shows an **Example data** banner. Demo rows use fictional places (`XR`, `XL`, `XS`, `XD`, `XP`) and `example.com` links. Do not copy demo rows into the live files.

## `data/changes.json`

An array of rule changes, newest first. Each object:

| Field | Required | Meaning |
| --- | --- | --- |
| `id` | yes | Stable slug, unique in the file |
| `date_announced` | yes | `YYYY-MM-DD` |
| `date_effective` | no | `YYYY-MM-DD`, or omit / `null` if unpublished |
| `countries_affected` | yes | Array of `{ "iso2": "TH", "name": "Thailand" }` destination objects |
| `passports_affected` | yes | Array of ISO2 codes, or the string `"all"` |
| `change_type` | yes | One of the values below |
| `summary` | yes | One or two plain sentences |
| `before` | yes | Previous rule, in plain language |
| `after` | yes | New rule, in plain language |
| `official_source_url` | yes | Government, embassy or other official page |
| `extra_source_urls` | yes | Array of further official URLs; use `[]` if none |
| `verified_on` | yes | `YYYY-MM-DD` when the routine last opened the official source |

`change_type` must be one of:

- `visa-free-added`
- `visa-free-removed`
- `stay-length-changed`
- `e-visa-eta-introduced`
- `fee-change`
- `entry-requirement`
- `suspension`
- `other`

## `data/rules.json`

A list of passport → destination entries for a curated set of popular corridors, not the whole world. Each object:

| Field | Required | Meaning |
| --- | --- | --- |
| `passport` | yes | ISO2 of the traveller’s passport |
| `destination` | yes | ISO2 of the destination |
| `requirement` | yes | `visa-free`, `visa on arrival`, `e-visa`, `eTA`, or `visa required` |
| `max_stay` | no | Published stay limit, or `null` if unpublished |
| `notes` | no | Short caveat, or `null` |
| `official_source_url` | yes | Official page for that pair |
| `last_checked` | yes | `YYYY-MM-DD` |

If a pair is missing, the site says it is not covered yet and links to the destination’s official entry page. It does not guess.

## `data/status.json`

```json
{
  "last_run": "<ISO 8601 timestamp, or null before the first run>",
  "changes_count": 0,
  "rules_count": 0,
  "notes": "Short note about the latest run"
}
```

`changes_count` and `rules_count` are the lengths of the live arrays after the run.

## `data/countries.json`

Picker catalogue: ISO2, English name, and an official entry or visa URL. The routine may add a country when a new corridor is covered. Demo mode uses `data/demo-countries.json` instead.

## Demo files

- `data/demo-changes.json`
- `data/demo-rules.json`
- `data/demo-status.json`
- `data/demo-countries.json`

The site uses these only when both live `changes.json` and `rules.json` are empty arrays.
