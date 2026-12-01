#!/usr/bin/env python3
"""Refresh the offline library embedded in index.html from the shared-library files."""
import base64
import gzip
import json
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
OPEN = b'<script type="application/octet-stream" id="shared-library-offline">'
CLOSE = b'</script>'


def read_library(region):
    text = (ROOT / "shared-library" / f"{region}.js").read_text(encoding="utf-8")
    prefix = "window.ANDES_SHARED_LIBRARY = "
    if not text.startswith(prefix):
        raise ValueError(f"Unexpected shared library format for {region}")
    # The library's outer object is a JavaScript literal. Its rows are JSON.
    lines = text[len(prefix):].strip().removesuffix(";").splitlines()
    for index, line in enumerate(lines):
        if line.startswith(("  cases:", "  labels:", "  images:")):
            key, value = line.split(":", 1)
            lines[index] = f'  "{key.strip()}":{value}'
    library = json.loads("\n".join(lines))
    for case in library["cases"]:
        if case["kind"] not in {"master", "story", "fae"}:
            raise ValueError(f"Unexpected case kind in {region}")
    return library


def main():
    regions = {region: read_library(region) for region in ("korea", "japan")}
    kr, jp = regions.values()
    common_images = {key: image for key, image in kr["images"].items()
                     if jp["images"].get(key) == image}
    for library in regions.values():
        for key in common_images:
            del library["images"][key]

    data = {"commonImages": common_images, "regions": regions}
    packed = base64.b64encode(gzip.compress(
        json.dumps(data, ensure_ascii=True, separators=(",", ":")).encode(), mtime=0))
    html = ROOT / "index.html"
    source = html.read_bytes()
    assert source.count(OPEN) == 1
    start = source.index(OPEN) + len(OPEN)
    end = source.index(CLOSE, start)
    # Bounded lines keep the generated payload workable in Git and editors.
    block = b"\n".join(packed[i:i + 8192] for i in range(0, len(packed), 8192))
    output = source[:start] + b"\n" + block + b"\n" + source[end:]
    if len(output) >= 100 * 1024 * 1024:
        raise ValueError("Portable index.html exceeds GitHub's file size limit.")
    if output != source:
        html.write_bytes(output)


if __name__ == "__main__":
    main()
