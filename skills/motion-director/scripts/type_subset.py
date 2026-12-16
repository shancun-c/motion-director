"""Build small, renamed OFL editions from the specific sources checked in typebook."""
from hashlib import sha256
from io import BytesIO


def subset_face(key, record, payload, text):
    """Call only for a reviewed face and exact bytes. No font lookups or network here."""
    if not record.get("subset") or sha256(payload).hexdigest() != record["originalSha256"]:
        raise ValueError(f"Expected the reviewed full font for {key}")
    try:
        from fontTools import subset
        from fontTools.ttLib import TTFont
    except ImportError as exc:
        raise ValueError("New subsets need scripts/font-requirements.txt") from exc
    with TTFont(BytesIO(payload), recalcTimestamp=False) as font:
        if "SIL Open Font License" not in (font["name"].getDebugName(13) or ""):
            raise ValueError(f"Check the embedded license of {key}")
        codepoints = {ord(c) for c in text if c not in "\r\t\n"}
        if not codepoints:
            raise ValueError("Choose at least one character")
        missing = sorted(codepoints - set(font.getBestCmap()))
        if missing:
            codes = " ".join(f"U+{n:04X}" for n in missing[:10])
            raise ValueError(f"Full {key} is missing {codes}")
        # These specimens cover ordinary Unicode characters only. Invalid IVS mappings
        # in some editions can make a browser reject an otherwise usable face.
        cmap = font["cmap"]
        cmap.tables = [t for t in cmap.tables if t.format != 14]
        options = subset.Options()
        options.name_IDs = ["*"]
        options.name_languages = ["*"]
        options.name_legacy = True
        options.layout_features = ["*"]
        tool = subset.Subsetter(options=options)
        tool.populate(unicodes=codepoints)
        tool.subset(font)

        # Preserve notices, copyright, license and authorship. Retire the source names
        # including the CID-keyed PostScript records for the modified edition.
        token = sha256("".join(map(chr, sorted(codepoints))).encode()).hexdigest()[:8]
        family = "MD " + record["edition"] + " " + token
        rename_font(font, family)
        out = BytesIO()
        font.save(out)
    return out.getvalue()


def rename_font(font, family):
    """Keep legal records and give a derived file its own portable family."""
    names = font["name"]
    for i in (1, 2, 3, 4, 6, 16, 17, 18, 20, 21, 22, 25):
        names.removeNames(nameID=i)
    ps = family.replace(" ", "")
    for i, v in {1: family, 2: "Regular", 3: "MD:" + ps, 4: family, 6: ps}.items():
        names.setName(v, i, 3, 1, 0x409)
        names.setName(v, i, 1, 0, 0)
    if "CFF " in font:
        cff = font["CFF "].cff
        cff.fontNames = [ps]
        top = cff.topDictIndex[0]
        top.FullName = top.FamilyName = family
        for i, fd in enumerate(getattr(top, "FDArray", [])):
            fd.FontName = ps + "-" + str(i)
