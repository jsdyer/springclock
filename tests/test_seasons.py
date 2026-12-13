from pathlib import Path
import json
import sys
import unittest
from datetime import date
from xml.etree import ElementTree as ET
from tempfile import TemporaryDirectory

ROOT = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(ROOT / "scripts"))
from seasons import EXPORTS, MINIMUM, aggregate, observation, stats


def fixture(**kwargs):
    row = ET.Element("observation")
    fields = dict(province="Nova Scotia", latitude="44", longitude="-63", commonname="Bunchberry",
                  observed="First Bloom", observationdate="1998-05-24")
    fields.update(kwargs)
    for key, value in fields.items():
        ET.SubElement(row, key).text = value
    return row


class Seasons(unittest.TestCase):
    def test_selects_reports_and_folds_equivalent_regions_and_coordinates(self):
        sites = set()
        for site in [fixture(), fixture(province="NS", longitude="-63.000")]:
            key, point = observation("PlantWatch", site)
            self.assertEqual(key, ("bloom", "Bunchberry", "NS", 1998))
            sites.add(point)
        self.assertEqual(len(sites), 1)
        for row in [fixture(province="Vermont"), fixture(observationdate="0000-00-00"),
                    fixture(observationdate="2021-01-01"), fixture(observationdate="1980-09-01"),
                    fixture(latitude=""), fixture(observed="Unclassified")]:
            self.assertIsNone(observation("PlantWatch", row))

    def test_calls_only(self):
        for event in ["No frogs or toads seen or heard", "Frogs or toads seen but not heard"]:
            self.assertIsNone(observation("FrogWatch", fixture(observation=event)))
        audible = "Full chorus, calls continuous and overlapping"
        self.assertEqual(observation("FrogWatch", fixture(observation=audible, commonname="Spring Peeper"))[0][0], "frog")
        self.assertIsNone(observation("FrogWatch", fixture(observation=audible, commonname="Oregon Spotted Frog")))

    def test_ice_off_only(self):
        self.assertIsNone(observation("IceWatch", fixture(observed="Ice Cover")))
        self.assertIsNone(observation("IceWatch", fixture(observed="No Ice")))
        self.assertEqual(observation("IceWatch", fixture(observed="Ice Off"))[0][:2], ("ice","Ice off"))

    def test_calendar_and_interpolated_percentiles(self):
        for year in [1999,2000]:
            days = [(date(year, 3, i), 44, -63) for i in range(1,7)]
            self.assertEqual(stats(year, days), [year,6,63.5,62.25,64.75])

    def test_source_integrity(self):
        with TemporaryDirectory() as tmp:
            folder=Path(tmp)
            (folder / EXPORTS["PlantWatch"][0]).write_bytes(b"edited export")
            with self.assertRaisesRegex(ValueError, "changed"):
                aggregate(folder, date.today())

    def test_snapshot_has_aggregate_rows_only(self):
        data=json.loads((ROOT/"web/data/seasons.json").read_text())
        self.assertEqual(MINIMUM,data["minimum"])
        self.assertGreaterEqual(MINIMUM,5)
        n=0
        for s in data["series"]:
            self.assertEqual(set(s),{"name","kind","regions"})
            for region,rows in s["regions"].items():
                self.assertIn(region,data["regions"])
                years=[r[0] for r in rows]
                self.assertEqual(years,sorted(set(years)))
                for y,count,day,q1,q3 in rows:
                    self.assertGreaterEqual(count, MINIMUM)
                    self.assertTrue(2<=q1<=day<=q3<=244)
                    n+=count
        self.assertEqual(n,sum(src["count"] for src in data["sources"]))
        self.assertEqual(n,32276)
        self.assertEqual(len(data['series']),85)
