"""Build a deterministic Web Store archive from an explicit list of runtime files."""
import json
import struct
from pathlib import Path
from zipfile import ZipFile, ZipInfo, ZIP_DEFLATED

root = Path(__file__).resolve().parents[1]
src = root / "chrome-mv3"
manifest = json.loads((src / "manifest.json").read_text(encoding="utf-8"))
assert manifest["manifest_version"] == 3
files = ["manifest.json", "style.css", "core.js", "scan.js", "popup.js", "options.js",
         manifest["action"]["default_popup"], manifest["options_ui"]["page"],
         manifest["background"]["service_worker"]]
for size, name in manifest["icons"].items():
    png = (src / name).read_bytes()
    assert png.startswith(b"\x89PNG\r\n\x1a\n")
    assert struct.unpack(">II", png[16:24]) == (int(size), int(size))
    files.append(name)

out = root / "dist" / ("mybcc-" + manifest["version"] + ".zip")
out.parent.mkdir(exist_ok=True)
with ZipFile(out, "w") as archive:
    for name in sorted(files):
        data = (src / name).read_bytes()
        if not name.endswith(".png"):
            data = data.replace(b"\r\n", b"\n")
        archive.writestr(ZipInfo(name), data, compress_type=ZIP_DEFLATED)

with ZipFile(out) as archive:
    assert archive.testzip() is None
    assert sorted(archive.namelist()) == sorted(files)
    assert json.loads(archive.read("manifest.json")) == manifest
print(out.name, len(files), "files", out.stat().st_size, "bytes")
