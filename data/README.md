# data

Single source of truth, generated artifacts live in each platform folder.

| File | Source | Notes |
| --- | --- | --- |
| `countries.json` | [REST Countries](https://restcountries.com) `v3.1/all` | Every ISO 3166-1 entry that has an alpha-2 and alpha-3 code. Fetched with `node scripts/fetch-countries.mjs`. |
| `gateways.json` | hand maintained | Example gateways only. Hosts use the reserved `example` domain; replace them with your own deployment. |

Do not edit the generated country files in `core/`, `desktop/renderer/` or
`android/` by hand. Change `data/` and run:

```bash
node scripts/make-catalogs.mjs
```
