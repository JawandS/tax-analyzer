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
    amounts = {
        key: sum(record.get(i, 0) for i in items) for key, items in categories.items()
    }
    diff = record[102] - sum(amounts.values())
    assert abs(diff) < 12, (year, level, fips, diff)
    amounts["other"] += diff  # reconcile rounding of published thousands
    budgets[f"{codes[fips]}-{level}-{year}"] = amounts
assert len(budgets) == len(years) * (len(states) * 3 - 1)

sheet = list(openpyxl.load_workbook(fetch(OMB), data_only=True).active.values)
assert sheet[34][0] == "Total, Federal outlays"
# Zero-based workbook rows. Residual covers other functions and offsetting receipts.
rows = {
    "defense": 3,
    "training": 5,
    "health": 6,
    "medicare": 7,
    "income": 8,
    "social": 9,
    "veterans": 12,
    "transport": 19,
    "interest": 21,
    "justice": 28,
}
for year in (*years, "2025"):
    column = sheet[1].index(year)
    amounts = {key: sheet[i][column] * 1000 for key, i in rows.items()}
    amounts["other"] = sheet[34][column] * 1000 - sum(amounts.values())
    budgets[f"US-federal-{year}"] = amounts
out = Path(__file__).resolve().parents[1] / "src"
(out / "places.json").write_text(
    json.dumps({codes[k]: areas[k] for k in sorted(areas)}, indent=2) + "\n"
)
(out / "budgets.json").write_text(
    "{\n"
    + ",\n".join(f'  "{k}": {json.dumps(v)}' for k, v in sorted(budgets.items()))
    + "\n}\n"
)

# Only produce a second level when it can contain at least two $1 shares.
details = {}


def split(key, category, items):
    parent = budgets[key][category]
    minimum = (sum(budgets[key].values()) + 99) // 100
    if parent < minimum * 2:
        return
    tolerance = 5000 if key.startswith("US-federal") else 10
    assert abs(parent - sum(items.values())) < tolerance
    largest = max(items, key=items.get)
    items[largest] += parent - sum(items.values())
    groups = {name: val for name, val in items.items() if val >= minimum}
    rest = parent - sum(groups.values())
    small = [k for k, v in items.items() if v and v < minimum]
    if rest and rest < minimum and groups:
        name = min(groups, key=groups.get)
        rest += groups.pop(name)
        small.insert(0, name)
    if rest:
        services = [part for name in small for part in name.split(" & ")]
        title = ", ".join(
            [services[0], *[x[0].lower() + x[1:] for x in services[1:-1]]]
        )
        if len(services) > 1:
            title += " & " + services[-1][0].lower() + services[-1][1:]
        groups[title] = rest
    if len(groups) > 1:
        assert min(groups.values()) >= minimum
        details.setdefault(key, {})[category] = groups


lines = {
    "education": {
        "K–12 schools": [113],
        "Higher education": [110],
        "Other education & libraries": [116, 120],
    },
    "health": {"Hospitals": [129], "Other health services": [132]},
    "safety": {
        "Police": [153],
        "Fire protection": [156],
        "Corrections": [159],
        "Inspections": [162],
        "Courts & legal services": [183],
    },
    "transport": {
        "Highways": [141],
        "Transit": [215],
        "Airports": [144],
        "Ports & parking": [147, 150],
    },
    "utilities": {
        "Sewerage": [174],
        "Solid waste": [177],
        "Water supply": [203],
        "Electricity & gas": [207, 211],
    },
    "government": {
        "Financial administration": [180],
        "Buildings & administration": [186, 189],
        "Interest on general debt": [192],
    },
    "parks": {"Natural resources": [165], "Parks & recreation": [168]},
}
for (year, level, fips), record in records.items():
    for category, groups in lines.items():
        split(
            f"{codes[fips]}-{level}-{year}",
            category,
            {
                name: sum(record.get(i, 0) for i in indices)
                for name, indices in groups.items()
            },
        )

OMB_DETAIL = (
    "https://www.whitehouse.gov/wp-content/uploads/2026/04/hist03z2_fy2027.xlsx"
)
sub = list(openpyxl.load_workbook(fetch(OMB_DETAIL), data_only=True).active.values)
assert sub[5][0] == "Military Personnel"
subfunctions = {
    "defense": {
        "Military personnel": [5],
        "Operations & maintenance": [6],
        "Procurement": [7],
        "Research & testing": [8],
        "Other defense": [9, 10, 11, 13, 14],
    },
    "training": {
        "School & vocational education": [66],
        "Higher education": [67],
        "Other education, jobs & services": [68, 69, 70, 71],
    },
    "health": {"Health care services": [74], "Research, training & safety": [75, 76]},
    "transport": {"Ground transportation": [55], "Other transportation": [56, 57, 58]},
    "income": {
        "Federal retirement & disability": [82],
        "Unemployment": [83],
        "Housing assistance": [84],
        "Food & nutrition": [85],
        "Other income security": [81, 86],
    },
    "veterans": {
        "Income security": [93],
        "Medical care": [95],
        "Other benefits": [94, 96, 97],
    },
}
for year in (*years, "2025"):
    column = list(map(str, sub[2])).index(year)
    for category, groups in subfunctions.items():
        split(
            f"US-federal-{year}",
            category,
            {
                name: sum(int(sub[i][column]) * 1000 for i in indices)
                for name, indices in groups.items()
            },
        )
(out / "details.json").write_text(
    "{\n"
    + ",\n".join(
        f'  "{k}": {json.dumps(v, ensure_ascii=False)}'
        for k, v in sorted(details.items())
    )
    + "\n}\n"
)
