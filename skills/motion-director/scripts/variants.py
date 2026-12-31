"""Generate editable template variants and optional silent offline proofs."""
import argparse
from copy import deepcopy
import json
from pathlib import Path
import re
import shutil
import sys
from tempfile import TemporaryDirectory

import handoff
import media
import studio
import template_props
from md_notice import include_notice

ID = re.compile(r"[a-z][a-z0-9-]{0,39}")


def unique_pairs(items):
    result = {}
    for key, value in items:
        if key in result:
            raise ValueError(f"Duplicate JSON key {key!r}")
        result[key] = value
    return result


def read_batch(file):
    return json.loads(file.read_text(encoding="utf-8"), object_pairs_hook=unique_pairs)


def generate(source, batch, out, preview, short_side):
    source = source.resolve()
    if out.is_symlink():
        raise ValueError("Use a fresh output folder, not a link")
    out = out.resolve()
    if out.exists() or out.is_relative_to(source):
        raise ValueError("Use a fresh output folder outside the template source")
    kind, inputs = handoff.plan_inputs(source)
    if kind != "studio":
        raise ValueError("Variants require a Canvas Studio scene")
    fingerprints = {item["file"]:media.digest(handoff.member(source,item["file"])) for item in inputs}
    plan = read_batch(source/"plan.json")
    template_props.resolve(plan)
    if "parameters" not in plan or "sequence" in plan:
        raise ValueError("Declare parameters on a Studio template (not a generated sequence)")
    rows = read_batch(batch)
    if not isinstance(rows, list) or not 1 <= len(rows) <= 32:
        raise ValueError("Provide an array of 1–32 variants")
    prepared = {}
    for row in rows:
        if not isinstance(row, dict) or set(row) not in ({"id", "props"}, {"id", "props", "events"}):
            raise ValueError("Each variant requires id and props, with optional event offsets")
        name, props = row["id"], row["props"]
        if (not isinstance(name, str) or not ID.fullmatch(name) or name in prepared
                or not isinstance(props, dict)):
            raise ValueError("Use unique lowercase portable variant IDs and object props")
        handoff.parts(name)
        variant = deepcopy(plan)
        variant["props"].update(props)
        template_props.resolve(variant)
        if "events" in row:
            offsets = row["events"]
            declared = {event["id"]: event for event in variant.get("events", [])}
            if not isinstance(offsets, dict) or not offsets or set(offsets) - declared.keys():
                raise ValueError("Override only declared animation event offsets")
            for key, offset in offsets.items():
                declared[key]["offset"] = offset
            # Validate the new clock before any staged output.
            studio.review.timeline(variant)
        prepared[name] = variant
    if preview and plan["width"] <= plan["height"]:
        raise ValueError("Dual-orientation proofs require a landscape-authored template")
    out.parent.mkdir(parents=True, exist_ok=True)
    with TemporaryDirectory(prefix=".variants-", dir=out.parent) as temp:
        dest = Path(temp)/"batch"
        dest.mkdir()
        for name, variant in prepared.items():
            project = dest/name/"project"
            project.mkdir(parents=True)
            for file in fingerprints:
                if file == "plan.json":
                    continue
                target = project/file
                target.parent.mkdir(parents=True, exist_ok=True)
                shutil.copyfile(handoff.member(source,file), target)
                if media.digest(target) != fingerprints[file]:
                    raise ValueError(f"Template input changed: {file}")
            include_notice(project)
            studio.write(project/"plan.json", studio.dump(variant))
            studio.plan_for(project)
            if preview:
                for label, tall in (("wide", False), ("portrait", True)):
                    studio.build(project, dest/name/label, Path.cwd(), portrait=tall,
                                 short_side=short_side, silent=True, announce=False)
        if any(media.digest(handoff.member(source,file)) != digest
               for file,digest in fingerprints.items()):
            raise ValueError("Template inputs changed during generation")
        studio.write(dest/"variants.json", studio.dump({
            "format": "motion-director-variants/1", "template": fingerprints,
            "silent_proofs": preview, "variants": [
                {"id":name,"project":name+"/project","props":variant["props"], **({"events":variant["events"]} if "events" in variant else {})}
                for name,variant in prepared.items()]}))
        studio.publish_folder(dest, out)
    print(out/"variants.json")


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("source", type=Path)
    parser.add_argument("batch", type=Path)
    parser.add_argument("--out", required=True, type=Path)
    parser.add_argument("--preview", action="store_true", help="Generate silent wide and portrait proofs")
    parser.add_argument("--short-side", type=int, default=360)
    args = parser.parse_args()
    try:
        generate(args.source,args.batch,args.out,args.preview,args.short_side)
    except (OSError, ValueError, KeyError, TypeError, OverflowError) as exc:
        print(f"Variants failed: {exc}", file=sys.stderr)
        return 2
    return 0


if __name__ == "__main__":
    sys.exit(main())
