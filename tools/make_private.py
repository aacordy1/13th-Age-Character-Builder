"""Make a personal copy of the builder with your own character sheet PDFs built in.

The sheets are for personal use only, so never publish the result or add it to this repository.
Usage: python3 make_private.py index.html SHEETS_DIR OUT.html
"""
import base64
import hashlib
import json
import pathlib
import sys

page, sheets, out = sys.argv[1:4]
s = pathlib.Path(page).read_bytes().decode("utf-8")
start = s.index("var KNOWN_SHEETS = ") + len("var KNOWN_SHEETS = ")
known, _ = json.JSONDecoder().raw_decode(s[start:])

built_in = {}
for pdf in sorted(pathlib.Path(sheets).glob("*.pdf")):
    data = pdf.read_bytes()
    kind = known.get(hashlib.sha256(data).hexdigest())
    if kind:
        built_in[kind] = base64.b64encode(data).decode()
    else:
        print("skipped, not a version this builder knows:", pdf.name)
missing = set(known.values()) - set(built_in)
if missing:
    raise SystemExit("no PDF found for: " + ", ".join(sorted(missing)))


def once(old, new):
    global s
    if s.count(old) != 1:
        raise SystemExit(f"expected exactly one {old!r}, found {s.count(old)}")
    s = s.replace(old, new)


once("var BUILT_IN = {};", "var BUILT_IN = " + json.dumps(built_in) + ";")
once("No character sheets are included. The ones you load stay in this browser and are not sent anywhere.",
     "PRIVATE COPY: Pelgrane Press's character sheets are built in, for personal use only. Do not share or publish this file.")
pathlib.Path(out).write_bytes(s.encode("utf-8"))
print("built in:", ", ".join(sorted(built_in)))
