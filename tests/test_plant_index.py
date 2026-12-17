import sys
import unittest
from pathlib import Path
sys.path.insert(0,str(Path(__file__).resolve().parents[1]/'scripts'))
from build import plant_index


class PlantIndex(unittest.TestCase):
    def test_qualifying_years_and_duplicate_mappings(self):
        rows=[[1998,5],[2000,6]]
        seasons=dict(edition='2026-01-01',minimum=5,regions=['NS'],series=[
            dict(name='Maple',kind='bloom',regions={'NS':rows})])
        names={'Maple':['1','Acer rubrum']}
        self.assertEqual(plant_index(names,seasons)['taxa']['1']['events'],{'bloom':{'NS':2000}})
        with self.assertRaises(ValueError):
            plant_index({**names,'Duplicate':names['Maple']},seasons)
        for row in ([2001,4],[1999,9],[2000,9]):
            rows.append(row)
            with self.assertRaises(ValueError):
                plant_index(names,seasons)
            rows.pop()
