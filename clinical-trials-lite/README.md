# ClinicalTrials.gov Studies — Lite CLI

Free lite version of the Tokyo Data Labs **ClinicalTrials.gov Studies API**. Search clinical trials by condition, intervention/drug or sponsor using the official ClinicalTrials.gov public API v2. No API key needed.

## Usage

```bash
python3 clinical_trials.py "type 2 diabetes" --status RECRUITING --max 10
python3 clinical_trials.py --intervention semaglutide --max 5
python3 clinical_trials.py --sponsor "Mayo Clinic" --status COMPLETED
```

Output: one JSON object per trial — NCT ID, title, status, phases, lead sponsor, conditions and the direct study URL.

## Full version

The hosted Apify Actor (`clinical-trials-api` by Tokyo Data Labs) adds scheduled runs, full fields (dates, interventions, locations, summaries), dataset exports (JSON/CSV/Excel) and API access at $0.005 per trial, empty runs free.

Data source: ClinicalTrials.gov, U.S. National Library of Medicine public registry.
