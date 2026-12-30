"""CSV selection, numeric precision, timing and independently probed plotter marks."""
from hashlib import sha256
from pathlib import Path
import sys
import subprocess
import tempfile
import unittest

sys.path.insert(0,str(Path(__file__).resolve().parents[1]/"skills/motion-director/scripts"))
import handoff
import qc_series
import series
import studio


class PlotterTests(unittest.TestCase):
    def setUp(self):
        temp = tempfile.TemporaryDirectory()
        self.addCleanup(temp.cleanup)
        self.root = Path(temp.name)
        self.rows = [("00:00","-1.00"),("00:30",""),("02:00","1.20"),("03:00","1.2")]
        self.options = dict(title="Measurement",unit="mm",source="Demo lab",
                            basis="simulated",language="en")

    def test_selection_and_export_are_round_trippable(self):
        csv = self.root/"输入.csv"
        csv.write_text("时刻,未选,值\r\n00:00,note-a,-1.00\r\n00:30,note-b,\r\n"
                       "02:00,\"note-c,suffix\",1.20\r\n03:00,note-d,1.2\r\n",encoding="utf-8-sig",newline="")
        rows = series.read_rows(csv,"时刻","值")
        self.assertEqual(rows,self.rows)
        project = self.root/"project"
        plan = series.build(project,rows,**self.options)
        self.assertNotIn("note-",studio.dump(plan))
        self.assertNotIn(csv.name,studio.dump(plan))
        target = self.root/"selected.csv"
        series.export(project,target)
        self.assertEqual(series.read_rows(target),self.rows)
        self.assertEqual(plan["series"]["selectionSha256"],sha256(target.read_bytes()).hexdigest())
        with self.assertRaises(FileExistsError):
            series.export(project,target)
        with self.assertRaisesRegex(ValueError,"new project"):
            series.build(project,rows,**self.options)
        plan["series"]["rows"][2][1] = "1.40"
        (project/"plan.json").write_text(studio.dump(plan),encoding="utf-8")
        with self.assertRaisesRegex(ValueError,"digest"):
            series.export(project,self.root/"no.csv")

    def test_cli_line_endings_bom_and_exact_selected_export(self):
        script = Path(series.__file__).resolve()
        expected = b"time,value\n00:00,-1.00\n00:30,\n02:00,1.20\n03:00,1.2\n"
        records = ["time,ignored,value", "00:00,note-a,-1.00", "00:30,note-b,",
                   '02:00,"note-c,suffix",1.20', "03:00,note-d,1.2"]
        def run(*args):
            return subprocess.run([sys.executable]+["-O"]*sys.flags.optimize+
                                  [str(script),*map(str,args)], capture_output=True, timeout=30)
        for i, (newline, bom) in enumerate((("\n", False), ("\r\n", False),
                                            ("\n", True), ("\r\n", True))):
            with self.subTest(newline=repr(newline), bom=bom):
                csv = self.root/f"input-{i}.csv"
                csv.write_bytes((newline.join(records)+newline).encode("utf-8-sig" if bom else "utf-8"))
                project = self.root/f"project-{i}"
                args = ["--title","Measurement","--unit","mm","--source","Demo lab",
                        "--basis","simulated","--lang","en","--out",project]
                result = run("build",csv,*args)
                self.assertEqual(result.returncode,0,result.stderr)
                selected = self.root/f"selected-{i}.csv"
                result = run("export",project,"--out",selected)
                self.assertEqual(result.returncode,0,result.stderr)
                self.assertEqual(selected.read_bytes(),expected)
                self.assertEqual(studio.read(project/"plan.json")["series"]["selectionSha256"],
                                 sha256(expected).hexdigest())
        # CRCRLF can create a spurious empty record. A real malformed input
        # must still fail rather than be silently repaired or omitted.
        csv = self.root/"malformed.csv"
        csv.write_bytes("\r\r\n".join(records).encode("utf-8"))
        project = self.root/"malformed-project"
        result = run("build",csv,"--title","Measurement","--unit","mm","--source","Demo lab",
                     "--basis","simulated","--lang","en","--out",project)
        self.assertEqual(result.returncode,2,result.stderr)
        self.assertIn(b"Column count changed",result.stderr)
        self.assertFalse(project.exists())

    def test_exact_decimals_and_time_positions(self):
        data = series.measure(self.rows)
        self.assertEqual(data["times"],[0,30,120,180])
        self.assertEqual(data["values"],[-100,None,120,120])
        self.assertEqual((data["high"],data["ties"],data["missing"]),(2,2,1))
        rows = [("2024-02-28","999999999.000000"),("2024-03-01","999999999.000001"),
                ("2024-03-02","999999999.000002")]
        data = series.measure(rows)
        self.assertEqual(data["times"],[0,2,3])
        self.assertEqual(data["values"][1]-data["values"][0],1)
        p = qc_series.coordinates((0,0,900,800),data)
        self.assertEqual(p,[(50,850),(650,450),(950,50)])

    def test_bad_clock_or_missing_value_never_assumed(self):
        for bad in (("12:60","2"),("24:00","2"),("2023-02-29","2"),("2024-02-29","2"),
                    ("01:00","3"),("03:00","NaN"),("03:00","1%"),("03:00","-"),
                    ("03:00","1,200"),("03:00","=2+2"),("03:00","1e4"),("03:00",".3"),
                    ("03:00","12.1234567"),("03:00","1234567890")):
            with self.subTest(bad=bad),self.assertRaises(ValueError):
                series.measure(self.rows[:3]+[bad])
        with self.assertRaisesRegex(ValueError,"numeric"):
            series.measure([("00:00",""),("00:20","0"),("00:40","")])
        for n in (2,25):
            with self.assertRaisesRegex(ValueError,"3 to 24"):
                series.measure([("01:00","1")]*n)

    def test_bad_selection_and_ragged_rows(self):
        path = self.root/"broken.csv"
        for source in ("time,value,value\n00:00,1,2","time,value\n05:00","time,u\n00:00,1",
                       "time,value\n"+"00:00,1\n"*25):
            path.write_text(source,encoding="utf-8")
            with self.assertRaises(ValueError):
                series.read_rows(path)
        with self.assertRaisesRegex(ValueError,"different"):
            series.read_rows(path,"time","time")

    def test_flat_trace_remains_centered(self):
        plan,score = series.prepare([("00:01","0.0"),("12:35","0"),("13:00","-0")],**self.options)
        d = plan["series"]
        self.assertEqual(d["ties"],3)
        self.assertEqual(d["domain"],[-10,10])
        self.assertEqual(d["high"],0)
        self.assertEqual([sum(s["frames"] for s in plan["shots"]),d["stamp"]],[270,180])
        self.assertTrue(all(e["at"]<270 for e in score["events"]))

    def test_gap_sound_and_recap(self):
        plan,score = series.prepare(self.rows,**self.options)
        self.assertEqual(plan["series"]["status"],"SIMULATION")
        cues = [(c["id"],c["frame"]) for c in plan["qc"]["cues"]]
        self.assertEqual(cues,[("mark-0",60),("lift-1",90),("mark-2",120),("mark-3",150),("stamp",210)])
        self.assertEqual([v["text"] for v in plan["qc"]["reads"] if v["id"]=="number"],
                         ["-1.00","GAP","1.20","1.2","1.20"])
        self.assertFalse(any(e["at"]==90 and e["sound"]=="mallet" for e in score["events"]))
        self.assertFalse(any(i["start"]==90 and i["id"]=="unit" for i in plan["qc"]["reads"]))
        for k,v in (("basis",""),("source",""),("title","a\nb"),("language","unknown")):
            with self.assertRaises(ValueError):
                series.prepare(self.rows,**{**self.options,k:v})

    def test_handoff_retains_the_selected_columns(self):
        project = self.root/"series"
        series.build(project,self.rows,**self.options)
        kind,meta = handoff.plan_inputs(project)
        self.assertEqual(kind,"studio")
        self.assertEqual({f["file"] for f in meta},{"plan.json","score.json","scene.js"})

    def test_stamp_avoids_sampling_covered_ink(self):
        pts = qc_series.on_segment((0,0),(104,0),(0,0))
        self.assertTrue(len(pts)>=10)
        self.assertFalse(any(24<=x<=36 for x,y in pts))
        self.assertTrue(any(x<24 for x,y in pts) and any(x>36 for x,y in pts))
        for dims in ((1920,1920),(640,360)):
            with self.assertRaises(ValueError):
                qc_series.marks(*dims)
