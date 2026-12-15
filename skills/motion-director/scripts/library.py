"""Search the Motion Library or create an editable example from an exact component ID."""
import argparse
import json
from pathlib import Path
import sys

from md_notice import include_notice
import studio

ASSETS = studio.STUDIO.parent
LIBRARY = ASSETS / "library"


def catalog():
    data = studio.read(LIBRARY / "catalog.json")
    seen = set()
    for item in data["components"]:
        name = item["id"]
        if name in seen or name.partition(".")[0] not in data["groups"]:
            raise ValueError(f"Bad or duplicate library entry {name}")
        seen.add(name)
    return data


def search(data, terms, group=None):
    """Match all words against bilingual metadata. Exact IDs always come first."""
    terms = terms.casefold().split()
    found = []
    for item in data["components"]:
        category = item["id"].partition(".")[0]
        if group and category != group:
            continue
        text = " ".join((item["id"], item["name"], item["zh"], item["style"],
                         item["description"], item["detail"], item["tags"],
                         *item["required"], *item["optional"],
                         *data["groups"][category].values())).casefold()
        if all(word in text for word in terms):
            found.append(item)
    return sorted(found, key=lambda item: item["id"] not in terms)


def entry(data, name):
    for item in data["components"]:
        if item["id"] == name:
            return item
    raise ValueError(f"Unknown component {name}. Run library.py list for exact IDs.")


def project(data, item, portrait=False, lang="zh"):
    score = studio.read(LIBRARY / "scores.json")[item["score"]]
    source = (ASSETS/item["example"]).read_text(encoding="utf-8")
    plan = {
        "title":item["title" if lang == "zh" else "english"],
        "width":1080 if portrait else 1920, "height":1920 if portrait else 1080,
        "style":item["style"], "fps":data["timing"]["fps"], "audio":"required",
        "shots":[{"id":item["id"], "frames":data["timing"]["frames"],
                  "expect":item["detail" if lang == "zh" else "description"]}],
        "qc":{"min_text_px":24, "cues":[
            {"id":ev["id"], "frame":ev["at"], "tolerance":2}
            for ev in score["events"] if "id" in ev]},
    }
    studio.review.timeline(plan)
    return plan, score, source


def create(data, name, target, portrait=False, lang="zh"):
    plan, score, source = project(data, entry(data, name), portrait, lang)
    target.mkdir(parents=True, exist_ok=False)
    include_notice(target)
    studio.write(target/"scene.js", source)
    studio.write(target/"plan.json", studio.dump(plan))
    studio.write(target/"score.json", studio.dump(score))
    print(target)


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    commands = parser.add_subparsers(dest="command", required=True)
    query = commands.add_parser("list", help="Search by Chinese or English term, group or ID")
    query.add_argument("terms", nargs="*")
    query.add_argument("--group")
    query.add_argument("--json", action="store_true")
    show = commands.add_parser("show", help="Show arguments, descriptions or runnable JS")
    show.add_argument("id")
    show.add_argument("--code", action="store_true")
    new = commands.add_parser("new", help="Create a three-second studio project")
    new.add_argument("id")
    new.add_argument("destination", type=Path)
    new.add_argument("--portrait", action="store_true")
    new.add_argument("--lang", choices=("en", "zh"), default="zh")
    args = parser.parse_args()
    try:
        data = catalog()
        if args.command == "list":
            if args.group and args.group not in data["groups"]:
                raise ValueError("Choose a group from "+", ".join(data["groups"]))
            items = search(data, " ".join(args.terms), args.group)
            if args.json:
                print(studio.dump(items))
            else:
                for item in items:
                    print(f'{item["id"]:18} {item["zh"]} · {item["name"]}   [{item["style"]}]')
                if not items:
                    print("No results. Try a shorter phrase or run library.py list.")
        elif args.command == "show":
            item = entry(data, args.id)
            if args.code:
                print((ASSETS/item["example"]).read_text(encoding="utf-8"), end="")
            else:
                print(studio.dump(item))
        else:
            create(data, args.id, args.destination, args.portrait, args.lang)
    except (OSError, ValueError, KeyError, TypeError) as exc:
        print(f"Library failed: {exc}", file=sys.stderr)
        return 2
    return 0


if __name__ == "__main__":
    sys.exit(main())
