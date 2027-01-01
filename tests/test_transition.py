"""Non-destructive editorial cut handles."""
import copy, json, sys, unittest
from pathlib import Path
from test_template_variants import SKILL
sys.path.insert(0,str(SKILL/"scripts"))
from review import timeline

class TransitionTests(unittest.TestCase):
    def setUp(self):
        self.plan=json.loads((SKILL/"assets/templates/basis-lab/plan.json").read_text(encoding="utf-8"))

    def test_clock_and_samples(self):
        p=copy.deepcopy(self.plan)
        p.pop("transitions")
        self.assertEqual(timeline(p)[:2],timeline(self.plan)[:2])
        _,_,points=timeline(self.plan)
        for frame,shot in [(67,"quotes"),(74,"quotes"),(75,"calculate"),(82,"calculate"),(142,"calculate"),(149,"calculate"),(150,"compare"),(157,"compare")]:
            self.assertEqual(points[frame]["shot"],shot)

    def test_bad_handles(self):
        for update in ({"after":"compare"},{"after":"unknown"},{"out":1},{"in":76},
                       {"out":True},{"curve":"settle"},{"color":"red"},{"extra":1}):
            with self.subTest(update=update):
                p=copy.deepcopy(self.plan)
                p["transitions"][0].update(update)
                with self.assertRaises(ValueError): timeline(p)
        for entries in (list(reversed(self.plan["transitions"])),
                        [self.plan["transitions"][0]]*2,
                        [{**self.plan["transitions"][0],"in":70},{**self.plan["transitions"][1],"out":70}]):
            p=copy.deepcopy(self.plan);p["transitions"]=entries
            with self.assertRaises(ValueError):timeline(p)
