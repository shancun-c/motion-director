"""A small, dependency-free contract for authored Canvas template properties."""
import math
import re

NAME = re.compile(r"[a-zA-Z][a-zA-Z0-9_]{0,39}")
COLOR = re.compile(r"#[0-9a-fA-F]{6}")


def checked(name, spec, value):
    kind = spec["type"]
    if kind == "text":
        valid = isinstance(value, str) and 0 < len(value) <= spec["maxLength"]
        valid = valid and not any(0xD800 <= ord(c) <= 0xDFFF or ord(c) < 32 for c in value)
    elif kind == "color":
        valid = isinstance(value, str) and COLOR.fullmatch(value)
    elif kind == "choice":
        valid = isinstance(value, str) and value in spec["options"]
    elif kind == "boolean":
        valid = type(value) is bool
    else:
        valid = type(value) in (int, float) and (
            kind != "integer" or type(value) is int)
        valid = valid and spec["min"] <= value <= spec["max"]
        valid = valid and math.isfinite(value)
    if not valid:
        raise ValueError(f"Invalid template property {name!r} ({kind})")
    return value


def resolve(plan):
    """Validate declarations and overrides, materialize complete props in-place."""
    if "parameters" not in plan:
        if "props" in plan:
            raise ValueError("Declare plan.parameters before using plan.props")
        return
    schema = plan["parameters"]
    overrides = plan.get("props", {})
    if not isinstance(schema, dict) or not 1 <= len(schema) <= 32:
        raise ValueError("Declare 1–32 template parameters")
    if not isinstance(overrides, dict) or set(overrides) - set(schema):
        raise ValueError("props must contain only declared template properties")
    result = {}
    for name, spec in schema.items():
        if not isinstance(name, str) or not NAME.fullmatch(name) or name in (
                "constructor", "prototype"):
            raise ValueError(f"Invalid property name {name!r}")
        if not isinstance(spec, dict):
            raise ValueError(f"Invalid declaration for {name!r}")
        kind = spec.get("type")
        common = {"type", "default"}
        if kind == "text":
            keys = common | {"maxLength"}
            size = spec.get("maxLength")
            if type(size) is not int or not 1 <= size <= 500:
                raise ValueError(f"Give {name!r} a maxLength between 1 and 500")
        elif kind == "choice":
            keys = common | {"options"}
            options = spec.get("options")
            if (not isinstance(options, list) or not 1 <= len(options) <= 32 or
                    not all(isinstance(v, str) and 0 < len(v) <= 80 and
                            not any(ord(c) < 32 or 0xD800 <= ord(c) <= 0xDFFF for c in v)
                            for v in options) or len(set(options)) != len(options)):
                raise ValueError(f"Invalid unique choice options for {name!r}")
        elif kind in ("color", "boolean"):
            keys = common
        elif kind in ("number", "integer"):
            keys = common | {"min", "max"}
            lo, hi = spec.get("min"), spec.get("max")
            if not all(type(v) in (int, float) and -1e9 <= v <= 1e9 for v in (lo, hi)):
                raise ValueError(f"Give {name!r} finite numeric bounds within ±1e9")
            if lo > hi or (kind == "integer" and not all(type(v) is int for v in (lo, hi))):
                raise ValueError(f"Invalid bounds for {name!r}")
        else:
            raise ValueError(f"Unknown parameter type for {name!r}")
        if set(spec) != keys:
            raise ValueError(f"Invalid declaration fields for {name!r}")
        checked(name, spec, spec["default"])
        result[name] = checked(name, spec, overrides.get(name, spec["default"]))
    plan["props"] = result
