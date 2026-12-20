# /// script
# requires-python = ">=3.11"
# dependencies = ["openpyxl==3.1.5"]
# ///
"""Run with uv run scripts/data.py. All amounts stored in thousands of dollars."""
import csv
import json
from io import BytesIO, TextIOWrapper
from pathlib import Path
from urllib.request import urlopen
from zipfile import ZipFile

import openpyxl

CENSUS = "https://www2.census.gov/programs-surveys/gov-finances/data/GS00LOCALFIN.zip"
OMB = "https://www.whitehouse.gov/wp-content/uploads/2026/04/hist03z1_fy2027.xlsx"
# Order matches Census FIPS codes, including the nationwide aggregate.
states = "US AL AK AZ AR CA CO CT DE DC FL GA HI ID IL IN IA KS KY LA ME MD MA MI MN MS MO MT NE NV NH NJ NM NY NC ND OH OK OR PA RI SC SD TN TX UT VT VA WA WV WI WY".split()
levels = {"001": "combined", "002": "state", "003": "local"}
years = ("2022", "2023", "2024")
categories = {
    "education": [107, 120],
    "welfare": [123, 135, 138],
    "health": [129, 132],
    "safety": [153, 156, 159, 162, 183],
    "transport": [141, 144, 147, 150, 215],
    "utilities": [174, 177, 203, 207, 211],
    "government": [180, 186, 189, 192],
    "parks": [165, 168],
    "housing": [171],
    "other": [193, 196, 219],
}

def fetch(url):
    with urlopen(url, timeout=60) as response:
        return BytesIO(response.read())

records = {}
areas = {}
with ZipFile(fetch(CENSUS)) as archive, archive.open("GS00LOCALFIN.dat") as data:
    for row in csv.DictReader(TextIOWrapper(data), delimiter="|"):
        year, level, fips = row["#YEAR"], row["GOVTYPE"], row["ST"]
        if year in years and level in levels:
            areas[fips] = row["GEO_LABEL"]
            record = records.setdefault((year, levels[level], fips), {})
            record[int(row["AGG_DESC"][2:])] = int(row["AMOUNT"] or 0)

codes = dict(zip(sorted(areas), states, strict=True))
assert codes["06"] == "CA" and codes["11"] == "DC" and codes["36"] == "NY"
budgets = {}
for (year, level, fips), record in records.items():
    amounts = {key: sum(record.get(i, 0) for i in items) for key, items in categories.items()}
    diff = record[102] - sum(amounts.values())
    assert abs(diff) < 12, (year, level, fips, diff)
    amounts["other"] += diff  # reconcile rounding of published thousands
    budgets[f"{codes[fips]}-{level}-{year}"] = amounts
assert len(budgets) == len(years) * (len(states) * 3 - 1)

sheet = list(openpyxl.load_workbook(fetch(OMB), data_only=True).active.values)
assert sheet[34][0] == "Total, Federal outlays"
# Zero-based workbook rows. Residual covers other functions and offsetting receipts.
rows = {"defense": 3, "training": 5, "health": 6, "medicare": 7, "income": 8,
        "social": 9, "veterans": 12, "transport": 19, "interest": 21, "justice": 28}
for year in (*years, "2025"):
    column = sheet[1].index(year)
    amounts = {key: sheet[i][column] * 1000 for key, i in rows.items()}
    amounts["other"] = sheet[34][column] * 1000 - sum(amounts.values())
    budgets[f"US-federal-{year}"] = amounts
out = Path(__file__).resolve().parents[1] / "src"
(out / "places.json").write_text(json.dumps({codes[k]: areas[k] for k in sorted(areas)}, indent=2)+"\n")
(out / "budgets.json").write_text("{\n"+",\n".join(f'  "{k}": {json.dumps(v)}' for k,v in sorted(budgets.items()))+"\n}\n")
