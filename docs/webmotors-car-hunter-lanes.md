# Car Hunter lanes (synthetic catalog)

This public catalog contains **example** search lanes only. It does not include a personal buying profile, seller list, or live hunt configuration.

The executable source is the `car-hunter-lanes` block below. Sync it with:

```bash
python scripts/sync_lanes_from_doc.py
```

Keep operator-specific lanes in a local file and pass `--lanes-file` when needed. Do not commit personal budgets, seller contacts, or captured listing IDs.

Technical filter notes: [webmotors-api-filtros.md](webmotors-api-filtros.md)

## Example rules

- Geography in this demo: São Paulo
- Transmission: automatic
- One enabled demo lane

## Appendix — executable lane definition

```car-hunter-lanes
{
  "schedules": {
    "daily": "all",
    "quick": ["DEMO-SP-AUTO"]
  },
  "lanes": [
    {
      "id": "DEMO-SP-AUTO",
      "name": "Demo automatic listings",
      "group": "A",
      "price_target": 65000,
      "max_pages": 1,
      "filters": {
        "state_slug": "sp",
        "city_slug": "sao-paulo",
        "state_label": "São Paulo",
        "year_from": 2018,
        "year_to": 2022,
        "km_max": 80000,
        "price_max": 70000,
        "transmission": "automatic",
        "sellers": ["pf", "loja", "concessionaria"],
        "attributes": [],
        "order": 5,
        "display_per_page": 47,
        "geo": [-23.5505199, -46.6333094, 50]
      },
      "enabled": true,
      "notes": "Synthetic example lane for local development."
    }
  ]
}
```
