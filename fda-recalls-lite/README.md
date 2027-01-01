# FDA Recalls Lite

Free lite script: search official FDA drug/device/food recall enforcement reports via the openFDA public API. No API key needed.

```bash
python3 fda_recalls.py --category drug --query insulin --max-items 5
python3 fda_recalls.py --category food --classification "Class I"
```

For scheduled runs, larger result sets and dataset export, see the full Actor on Apify (Tokyo Data Labs).
