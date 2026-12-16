"""Prepare local typefaces. Only custom OpenType files need fontTools."""
from base64 import b64encode
from hashlib import sha256
from io import BytesIO
import json
import re
from shutil import copyfile
from struct import error as StructError

from qc_layout import require
import typebook


def local(source,name,extensions):
    require(isinstance(name,str) and name and "\\" not in name and
            not any(not p or p.startswith(".") or ":" in p for p in name.split("/")),
            "Use project-relative font and notice filenames")
    file=source
    for part in name.split("/"):
        file=file/part
        require(not file.is_symlink(),f"Use a local file instead of a symlink for {name}")
    require(file.is_file() and file.suffix.lower() in extensions,
            f"Expected a local {' or '.join(sorted(extensions))} file for {name}")
    return file


def declarations(plan,source):
    rows=plan.get("fonts",[])
    require(isinstance(rows,list),"plan.fonts must be a list")
    names=set()
    assigned=set()
    for face in rows:
        require(isinstance(face,dict),"Use an object per font")
        fields={"id","file","roles","required","strict","credit","notice","sha256","weight","style"}
        require(not set(face)-fields, f"Unknown font settings {sorted(set(face)-fields)}")
        key=face.get("id")
        require(isinstance(key,str) and re.fullmatch(r"[A-Za-z][A-Za-z0-9_-]{0,60}",key)
                and key.lower() not in names and not re.fullmatch(
                    r"CON|PRN|AUX|NUL|COM[1-9]|LPT[1-9]",key,re.I),
                "Use unique portable ASCII font IDs starting with a letter")
        names.add(key.lower())
        local(source,face.get("file"),{".ttf",".otf",".woff2"})
        if "notice" in face:
            local(source,face["notice"],{".txt",".md"})
        roles=face.get("roles",[])
        require(isinstance(roles,list) and all(k in ("sans","mono","display") for k in roles),
                f"Use sans, mono or display in roles for {key}")
        for role in roles:
            require(role not in assigned,f"Assign the {role} role to just one local font")
            assigned.add(role)
        for field in ("credit","required"):
            require(isinstance(face.get(field,""),str),f"Font {key} needs text for {field}")
        require(type(face.get("strict",True)) is bool,"Use a boolean for font strict")
        if "weight" in face:
            require(type(face["weight"]) is int and 1<=face["weight"]<=1000,
                    "Use a font weight between 1 and 1000")
        require(face.get("style","normal") in ("normal","italic"),"Use normal or italic font style")
        if "sha256" in face:
            require(isinstance(face["sha256"],str) and re.fullmatch("[a-f0-9]{64}",face["sha256"]),
                    "Use a lowercase font SHA-256")
    return rows


def ranges(points):
    spans=[]
    for point in sorted(points):
        if spans and spans[-1][1]+1==point:
            spans[-1][1]=point
        else:
            spans.append([point,point])
    return spans


def examine(face,payload):
    key=face["id"]
    digest=sha256(payload).hexdigest()
    require(face.get("sha256",digest)==digest,f"Font bytes changed for {key}")
    # The signed-off kit ships with its coverage map. This fast path only matches
    # the actual bytes. Custom editions still parse and verify the OpenType tables.
    known=next((r for r in typebook.read("faces").values() if r["sha256"]==digest),None)
    if known is not None:
        text=face.get("required","")
        require(typebook.covers(known,text),f"Font {key} is missing required characters")
        meta={name:known[name] for name in ("family","embedding_flags","mapped","weight","style")}
        meta.update(id=key,sha256=digest,roles=face.get("roles",[]),strict=face.get("strict",True),
                    credit=face.get("credit",""),weight=face.get("weight",meta["weight"]),
                    style=face.get("style",meta["style"]))
        return meta,known["ranges"]
    require(not payload.startswith(b"wOF2"), "Only the bundled WOFF2 editions are supported")
    try:
        from fontTools.ttLib import TTFont, TTLibError
    except ImportError as exc:
        raise ValueError("Custom type requires fontTools. Install scripts/font-requirements.txt.") from exc
    require(payload.startswith((b"\x00\x01\x00\x00",b"OTTO",b"true")),
            f"Supply one standalone TTF or OTF font for {key}")
    try:
        with TTFont(BytesIO(payload)) as font:
            cmap=font.getBestCmap() or {}
            points={cp for cp,glyph in cmap.items() if 0<=cp<=0x10ffff and font.getGlyphID(glyph)}
            os2=font.get("OS/2")
            weight=face.get("weight",getattr(os2,"usWeightClass",400))
            italic=bool(getattr(os2,"fsSelection",0)&1)
            style=face.get("style","italic" if italic else "normal")
            family=font["name"].getBestFamilyName() if "name" in font else None
            axes={a.axisTag:(a.minValue,a.maxValue) for a in font["fvar"].axes} if "fvar" in font else {}
            flags=getattr(os2,"fsType",None)
    except (TTLibError,KeyError,IndexError,StructError,ValueError,AssertionError,OverflowError,
            AttributeError,TypeError,OSError) as exc:
        raise ValueError(f"Unreadable OpenType tables for {key}") from exc
    require(points,f"Font {key} has no Unicode mapping")
    require(1<=weight<=1000,f"Invalid weight for {key}")
    if "wght" in axes:
        lo,hi=axes["wght"]
        require(lo<=weight<=hi,f"Font {key} expects weight in [{lo:g}, {hi:g}]")
    missing=sorted({ord(c) for c in face.get("required","") if c not in "\t\n\r"}-points)
    require(not missing,f"Font {key} is missing required characters "+
            " ".join(f"U+{point:04X}" for point in missing[:12]))
    return dict(id=key,sha256=digest,weight=weight,style=style,family=family,embedding_flags=flags,
                mapped=len(points),roles=face.get("roles",[]),strict=face.get("strict",True),
                credit=face.get("credit","")),ranges(points)


def prepare(plan,source,root):
    entries=declarations(plan,source)
    if not entries:
        return []
    kit=[]
    report=[]
    for face in entries:
        payload=(source/face["file"]).read_bytes()
        meta,spans=examine(face,payload)
        if face.get("notice"):
            folder=root/"font-notices"
            folder.mkdir(exist_ok=True)
            file=folder/(meta["id"]+".txt")
            copyfile(source/face["notice"],file)
            meta["notice"]=file.relative_to(root).as_posix()
        report.append({**meta,"file":face["file"]})
        kit.append(dict(id=meta["id"],roles=meta["roles"],strict=meta["strict"],weight=meta["weight"],
                        style=meta["style"],ranges=spans,data=b64encode(payload).decode("ascii")))
    (root/"fonts.json").write_text(json.dumps(report,indent=2,ensure_ascii=False)+"\n",encoding="utf-8")
    (root/"font-info.js").write_text("globalThis.MD_FONT_FILES="+json.dumps(kit,separators=(",",":"))+
                                     ";\n",encoding="utf-8")
    return report
