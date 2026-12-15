"""Turn selected CSV observations into a local editable plotter film."""
import argparse
import csv
from datetime import date
from decimal import Decimal
from hashlib import sha256
from io import StringIO
from pathlib import Path
import re
import sys
from tempfile import TemporaryDirectory

from md_notice import include_notice
import review
import studio

ASSETS = studio.STUDIO.parent/"series"
NUMBER = re.compile(r"[+-]?[0-9]{1,9}(?:\.[0-9]{1,6})?")
START, STEP, RETURN, HOLD = 60, 30, 30, 90


def text(value, label):
    if not isinstance(value,str) or not value.strip() or not value.isprintable():
        raise ValueError(f"Expected a nonempty single line for {label}")
    return value.strip()


def timestamp(label):
    if re.fullmatch(r"(?:[01][0-9]|2[0-3]):[0-5][0-9]",label):
        return "clock", int(label[:2])*60+int(label[-2:])
    if re.fullmatch(r"[0-9]{4}-[0-9]{2}-[0-9]{2}",label):
        return "date", date.fromisoformat(label).toordinal()
    raise ValueError("Use HH:MM in one day or YYYY-MM-DD dates")


def read_rows(source, time="time", value="value"):
    """Discard all unselected columns. Keep the selected decimal strings intact."""
    if time==value:
        raise ValueError("Select two different columns")
    rows = []
    with source.open("r",encoding="utf-8-sig",newline="") as stream:
        reader = csv.reader(stream,strict=True)
        names = next(reader, [])
        if names.count(time)!=1 or names.count(value)!=1:
            raise ValueError("Name one unambiguous time and value column")
        x, y = names.index(time), names.index(value)
        for row in reader:
            if len(row)!=len(names):
                raise ValueError(f"Column count changed on line {reader.line_num}")
            rows.append((row[x].strip(),row[y].strip()))
            if len(rows)>24:
                raise ValueError("Select a shorter passage of at most 24 rows")
    return rows


def canonical(rows):
    output = StringIO(newline="")
    writer = csv.writer(output,lineterminator="\n")
    writer.writerow(["time","value"])
    writer.writerows(rows)
    return output.getvalue()


def measure(rows):
    if not 3<=len(rows)<=24:
        raise ValueError("Provide 3 to 24 observations")
    kind = None
    times, values = [], []
    for label, raw in rows:
        if not isinstance(label,str) or not isinstance(raw,str):
            raise ValueError("Expected pairs of time and value strings")
        scale, position = timestamp(label)
        if kind and (scale!=kind or position<=times[-1]):
            raise ValueError("Use strictly increasing times of one kind. Keep gaps explicit.")
        if raw and not NUMBER.fullmatch(raw):
            raise ValueError(f"Use a decimal or an empty field at {label}")
        kind = scale
        times.append(position)
        values.append(Decimal(raw) if raw else None)
    observed = [v for v in values if v is not None]
    if len(observed)<2:
        raise ValueError("Provide at least two numeric observations")
    low, high = min(observed), max(observed)
    peak = values.index(high)
    # Retain source precision on labels. Never invent a value inside a gap.
    domain = [low, high] if low<high else [low-1, high+1]
    # At most 15 digits. Integer chart coordinates avoid cancellation near a large baseline.
    factor = 10**max(-v.as_tuple().exponent for v in observed)
    return dict(kind=kind, rows=[list(row) for row in rows], times=[t-times[0] for t in times],
                factor=factor, values=[None if v is None else int(v*factor) for v in values],
                domain=[int(v*factor) for v in domain], bounds=[str(v) for v in domain],
                high=peak, ties=values.count(high), missing=values.count(None),
                selectionSha256=sha256(canonical(rows).encode("utf-8")).hexdigest())


def score_for(data, turn):
    """One note per real observation. Lift the nib when no measurement exists."""
    events = []
    def add(frame, sound, gain, **extra):
        events.append(dict(at=frame,sound=sound,gainDb=gain,**extra))

    add(0,"paper",-12,pan=-.6,toPan=.4)
    add(3,"felt",-7,pitch=["D3","A3","E4"],frames=75)
    add(28,"pivot",-13,pan=.5,toPan=-.45,frames=32)
    notes = ("D4","E4","F#4","A4","B4","D5","E5")
    chords = (["D3","A3","E4"],["B2","F#3","D4"],["G2","D3","B3"],["A2","E3","D4"])
    lo,hi = data["domain"]
    for i,(_,raw) in enumerate(data["rows"]):
        f = START+i*STEP
        pan = -.5+data["times"][i]/data["times"][-1]
        if i%3==0:
            chord = chords[i//3%len(chords)]
            add(f,"pad",-8,frames=min(98,turn-f+18),pitch=chord)
            add(f,"bass",-7,frames=34,pitch=chord[0])
        if raw:
            which = round(6*(data['values'][i]-lo)/(hi-lo))
            add(f,"click",-5,pan=pan,id=f"mark-{i}")
            add(f,"mallet",-5,pitch=notes[which],pan=pan,frames=27)
        else:
            add(f,"latch",-5,pan=pan,id=f"lift-{i}")
            add(f+3,"paper",-12,pan=pan,frames=17)
        if i%2==0:
            add(f+15,"brush",-18,pan=-pan)
        elif raw:
            add(f+15,"pluck",-11,pitch=chords[i//3%len(chords)][1],pan=-pan,frames=20)
    add(turn,"swipe",-7,pan=.65,toPan=-.4,frames=RETURN)
    add(turn+RETURN,"ink",-6,id="stamp")
    add(turn+RETURN+3,"felt",-7,pitch=["D3","A3","F#4"],frames=HOLD-3)
    add(turn+RETURN+18,"pivot",-17,pan=.1,toPan=.65,frames=33)
    add(turn+RETURN+12,"ceramic",-9,pitch="E5",frames=63)
    return dict(version=1,seed=1813,targetLufs=-18.5,ceilingDb=-2.4,room=.19,
                fadeIn=1,fadeOut=17,events=events)


def prepare(rows, title, unit, source, basis, language):
    if basis not in ("simulated","observed") or language not in ("zh","en"):
        raise ValueError("Specify a data basis and a display language")
    data = measure(rows)
    title, unit, source = (text(s,k) for s,k in ((title,"title"),(unit,"unit"),(source,"source")))
    zh = language=="zh"
    status = ("教学模拟" if zh else "SIMULATION") if basis=="simulated" else ("观测记录" if zh else "OBSERVATIONS")
    turn = START+len(rows)*STEP
    stamp = turn+RETURN
    total = stamp+HOLD
    data.update(unit=unit,source=source,basis=basis,language=language,status=status,
                start=START,step=STEP,turn=turn,stamp=stamp)
    sound = score_for(data,turn)
    cues = [dict(id=e["id"],frame=e["at"],tolerance=3) for e in sound["events"] if "id" in e]
    reads = []

    def read(key, value, start=0, end=total):
        reads.append(dict(id=key,text=value,start=start,end=end))

    read("basis",status)
    read("credit",source)
    read("title",title,30)
    for i,(label,raw) in enumerate(rows):
        f = START+i*STEP
        if raw:
            read("unit",unit,f,f+STEP)
        read("time",label,f,f+STEP)
        read("number",raw or ("缺测" if zh else "GAP"),f,f+STEP)
    label, raw = rows[data["high"]]
    if rows[-1][1]:
        read("unit",unit,turn,stamp)
    read("unit",unit,stamp)
    read("time",label,stamp)
    read("number",raw,stamp)
    desc = (["展开记录纸。保留出处与数据性质。","落笔时读数，遇缺测提笔。横轴按时间比例。","提笔退回记录最高点。","标明已记录最高值。并列时指出第一次。"] if zh else
            ["Open the chart. Keep the attribution and data basis visible.",
             "Mark only the supplied observations on a time-proportional axis. Lift the pen at gaps.",
             "Return to the highest recorded point without drawing.",
             "Label the observed maximum. Identify the first occurrence of a tie."])
    shots = [dict(id=key,frames=count,expect=why) for (key,count),why in zip(
        (("paper",START),("trace",turn-START),("return",RETURN),("peak",HOLD)),desc)]
    plan = dict(width=1920,height=1080,fps=30,audio="required",style="alloy",title=title,
                series=data,shots=shots,qc=dict(safe=[.048,.05,.048,.06],min_text_px=31,
                reads=reads,holds=[[stamp+49,total]],cues=cues,strokes="all",max_true_peak_dbtp=-1.5,loudness_lufs=[-20,-17]))
    review.timeline(plan)
    return plan,sound


def build(out, rows, **options):
    plan,sound = prepare(rows, **options)
    if out.exists() or out.is_symlink():
        raise ValueError("Choose a new project directory")
    out.parent.mkdir(parents=True,exist_ok=True)
    with TemporaryDirectory(prefix=".series-",dir=out.parent) as temp:
        project = Path(temp)/"project"
        project.mkdir()
        include_notice(project)
        studio.write(project/"plan.json",studio.dump(plan))
        studio.write(project/"score.json",studio.dump(sound))
        studio.write(project/"scene.js",(ASSETS/"scene.js").read_text(encoding="utf-8"))
        if out.exists() or out.is_symlink():
            raise ValueError("Project folder already in use")
        project.rename(out)
    return plan


def export(project, out):
    data = studio.read(project/"plan.json")["series"]
    rows = data["rows"]
    expected = measure(rows)
    if data["selectionSha256"]!=expected["selectionSha256"]:
        raise ValueError("The selected data no longer matches its recorded digest")
    with out.open("x",encoding="utf-8",newline="") as stream:
        stream.write(canonical(rows))


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    commands = parser.add_subparsers(dest="command",required=True)
    demo = commands.add_parser("demo",help="Create the simulated tide record")
    create = commands.add_parser("build",help="Plot 3 to 24 clock times or dates")
    check = commands.add_parser("check",help="Check a built-in plotter render against the selected CSV columns")
    check.add_argument("--render",required=True,type=Path)
    check.add_argument("--out",required=True,type=Path)
    for command in (create,check):
        command.add_argument("csv",type=Path)
        command.add_argument("--time-column",default="time")
        command.add_argument("--value-column",default="value")
    create.add_argument("--title",required=True)
    create.add_argument("--unit",required=True)
    create.add_argument("--source",required=True)
    create.add_argument("--basis",choices=["simulated","observed"],required=True)
    extract = commands.add_parser("export",help="Write the two selected columns to a new UTF-8 CSV")
    extract.add_argument("project",type=Path)
    for sub in (demo,create,extract):
        sub.add_argument("--out",required=True,type=Path)
        if sub is not extract:
            sub.add_argument("--lang",choices=["zh","en"],default="zh")
    args = parser.parse_args()
    try:
        if args.command=="check":
            import qc_series
            rows = read_rows(args.csv,args.time_column,args.value_column)
            turn = START+len(rows)*STEP
            report = qc_series.inspect(args.render,measure(rows),START,STEP,turn,turn+RETURN,turn+RETURN+HOLD)
            studio.write(args.out,studio.dump(report))
            print(report["counts"])
            print(f"{len(report['failures'])} plot finding(s) · inspect the full review separately")
            print(args.out)
            return 1 if report["failures"] else 0
        if args.command=="export":
            export(args.project,args.out)
        else:
            if args.command=="demo":
                rows = read_rows(ASSETS/"station.csv")
                args.title,args.unit,args.source = (("青屿潮高","米","虚构青屿站 · 当地时间") if args.lang=="zh"
                    else ("Island tides","m","Fictional station · Local time"))
                args.basis = "simulated"
            else:
                rows = read_rows(args.csv,args.time_column,args.value_column)
            plan = build(args.out,rows,title=args.title,unit=args.unit,source=args.source,
                         basis=args.basis,language=args.lang)
            print(f"{len(rows)} rows · {plan['series']['missing']} gaps · {sum(s['frames'] for s in plan['shots'])} frames")
            times = plan["series"]["times"]
            if min(b-a for a,b in zip(times,times[1:]))/times[-1]<.035:
                print("Some observations are close. Inspect both layouts at output size.",file=sys.stderr)
        print(args.out)
    except (OSError,ValueError,csv.Error,KeyError,TypeError) as exc:
        print(f"Series failed: {exc}",file=sys.stderr)
        return 2
    return 0


if __name__=="__main__":
    sys.exit(main())
