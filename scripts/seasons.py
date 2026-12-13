"""Aggregate the final Canadian NatureWatch XML exports for classroom comparisons."""
import argparse
from collections import defaultdict
from datetime import date
from hashlib import sha256
import json
from pathlib import Path
from statistics import median, quantiles
import xml.etree.ElementTree as ET

OUTPUT = Path(__file__).resolve().parents[1] / "web/data/seasons.json"
EDITION = "2026-08-31"
URL = "https://www.naturewatch.ca/download_data/xml_export/"
EXPORTS = {
    "PlantWatch": ("PlantWatchAll20260831_english.xml", "15348847ed51d3246ccacc69bb8d76fc729661ef8bc4572c4c15727ca947719b"),
    "FrogWatch": ("FrogWatchAll20260831.xml", "e58ac09e287f4748788f3728224197e52f54c56155ee83accd57dfe188d8b809"),
    "IceWatch": ("IceWatchAll20260831.xml", "64361a2068e588c5912dcdd7f7e371b33111c084bc4c0554ea04fbbdf6200bef"),
}
REGIONS = dict(
    AB="Alberta", BC="British Columbia", MB="Manitoba", NB="New Brunswick",
    NL="Newfoundland and Labrador", NS="Nova Scotia", NT="Northwest Territories",
    NU="Nunavut", ON="Ontario", PE="Prince Edward Island", QC="Québec",
    SK="Saskatchewan", YT="Yukon",
)
CODES = {**{k: k for k in REGIONS}, **{v: k for k, v in REGIONS.items()},
         "Quebec": "QC", "Yukon Territory": "YT"}
CALLS = {
    "Individuals can be counted, calls not overlapping",
    "Full chorus, calls continuous and overlapping",
    "Some individuals can be counted, other calls overlapping",
}
MINIMUM = 5


def observation(program, row):
    """One distinct site and day per species, event kind, province and calendar year."""
    region = CODES.get(row.findtext("province"))
    if not region:
        return
    try:
        d = date.fromisoformat(row.findtext("observationdate") or "")
        lat, lon = float(row.findtext("latitude") or ""), float(row.findtext("longitude") or "")
    except ValueError:
        return
    # Avoid apparent Jan 1 placeholders, e.g. the 2021 Nova Scotia maple cluster.
    if d.month > 8 or (d.month, d.day) == (1, 1) or d > date.fromisoformat(EDITION):
        return
    if not (40 <= lat <= 84 and -142 <= lon <= -51):
        return
    event = row.findtext("observed")
    name = (row.findtext("commonname") or "").replace("$apos;", "'")
    if program == "PlantWatch":
        kind = {"First Bloom": "bloom", "Mid Bloom": "mid", "Leafing Out": "leaf"}.get(event)
    elif program == "FrogWatch":
        # The reviewed Canadian range is in BC. See README for the recovery strategy.
        if name == "Oregon Spotted Frog" and region != "BC":
            return
        kind = "frog" if row.findtext("observation") in CALLS else None
    elif program == "IceWatch" and event == "Ice Off":
        kind, name = "ice", "Ice off"
    else:
        return
    if kind and name:
        return (kind, name, region, d.year), (d, lat, lon)


def stats(year, points):
    # A leap calendar aligns the same month/day even across leap years.
    days = sorted(day.replace(year=2000).timetuple().tm_yday for day, _, _ in points)
    q1, _, q3 = quantiles(days, n=4, method="inclusive")
    return [year, len(days), median(days), q1, q3]


def aggregate(directory, downloaded):
    data, sources = defaultdict(lambda: defaultdict(list)), []
    for program, (filename, sha) in EXPORTS.items():
        raw = (directory / filename).read_bytes()
        if sha256(raw).hexdigest() != sha:
            raise ValueError(f"{program} export changed. Review the source edition before importing.")
        groups = defaultdict(set)
        for row in ET.fromstring(raw):
            result = observation(program, row)
            if result:
                key, point = result
                groups[key].add(point)
        dates = []
        for (kind, name, region, year), points in sorted(groups.items()):
            if len(points) < MINIMUM:
                continue
            data[kind, name][region].append(stats(year, points))
            dates.extend(d for d, _, _ in points)
        sources.append({"name": program, "url": URL + filename, "sha256": sha,
                        "from": min(dates).isoformat(), "to": max(dates).isoformat(),
                        "downloaded": downloaded.isoformat(), "count": len(dates)})
    series = [{"kind": k, "name": n, "regions": regions} for (k, n), regions in sorted(data.items())]
    return {"edition": EDITION, "minimum": MINIMUM, "sources": sources, "regions": REGIONS, "series": series}


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("directory", type=Path)
    parser.add_argument("--downloaded", required=True, type=date.fromisoformat)
    args = parser.parse_args()
    if args.downloaded < date.fromisoformat(EDITION):
        parser.error("Use the actual download date of the archived files.")
    data = aggregate(args.directory, args.downloaded)
    OUTPUT.parent.mkdir(exist_ok=True)
    path = OUTPUT.with_suffix(".tmp")
    path.write_text(json.dumps(data, ensure_ascii=False, separators=(",", ":")) + "\n", encoding="utf-8")
    path.replace(OUTPUT)
