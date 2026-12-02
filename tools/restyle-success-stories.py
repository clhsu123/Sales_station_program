#!/usr/bin/env python3
"""Apply the Company Profile palette and group published Success Story objects."""
from copy import deepcopy
import hashlib
import html
import json
from pathlib import Path
import re

ROOT = Path(__file__).resolve().parents[1]
DESIGN = "profile-light-1"
MIGRATED_DESIGNS = {DESIGN, "andes-brand-2026-12"}
PAPER = "#F5F8F7"
GOLD = "#BB8A35"
COLORS = {
    "#F5F8FC": PAPER, "#F1F5FA": "#EDF4F4", "#F1F6FA": "#EDF4F4",
    "#E7F3F5": "#DDEEEA", "#ECF4F7": "#EEF5F4", "#F8FAFB": "#F7FAF9",
    "#F7FAFB": "#F7FAF9", "#BCD2DD": "#C7DAD8", "#DCE6F0": "#D3E1E0",
    "#E6EFF3": "#E4EEEB", "#DFE5E8": "#D8E4E2", "#9EBFC9": "#92AFAE",
    "#203B56": "#15303F", "#102D48": "#15303F", "#173650": "#15303F",
    "#415D6F": "#486976", "#72869B": "#4B6774",
    "#109B9A": "#087773", "#087F87": "#086B68",
    "#145F7C": "#286875", "#3069B7": "#37668A", "#EAF1FC": "#EAF2F6",
    "#BFD2EB": "#C6DCE8", "#B5DCDB": "#C4E1DA", "#E7A23B": GOLD,
    "#F6DBAE": "#F5E9D5",
}
HEX = r"#[0-9a-fA-F]{6}(?![0-9a-fA-F])"
STYLE = re.compile(r"""\bstyle=(["'])(.*?)\1""", re.IGNORECASE | re.DOTALL)
CSS_COLOR = re.compile(rf"(?<![-a-z])(?:background-color|color|border-color)\s*:\s*({HEX})", re.IGNORECASE)
DUMP = {"ensure_ascii": True, "separators": (",", ":")}
VERIFIED_ASSETS = {
    "ssv2-st-renesas-audio-p22-2": "modular-img-16067e8c0dd8a2d467ff",
    "ssv2-st-renesas-gp-p24-1": "modular-img-f3456fd526ae7365c7a6",
}


def color(value):
    return COLORS.get(value.upper(), value) if isinstance(value, str) else value


def change_style(match):
    css = CSS_COLOR.sub(lambda prop: prop[0].replace(prop[1], color(prop[1])), match[2])
    return "style=" + match[1] + css + match[1]


def restyle_rich_text(text):
    if isinstance(text, str):
        return STYLE.sub(change_style, text)
    if isinstance(text, dict):
        return {key: restyle_rich_text(value) for key, value in text.items()}
    return text


def plain_text(text):
    raw = text.get("en", "") if isinstance(text, dict) else (text or "")
    return " ".join(html.unescape(re.sub(r"<[^>]*>", " ", raw)).split())


def bounds(obj):
    if obj["type"] == "line":
        return (min(obj.get("x1", 0), obj.get("x2", 0)),
                min(obj.get("y1", 0), obj.get("y2", 0)),
                max(obj.get("x1", 0), obj.get("x2", 0)),
                max(obj.get("y1", 0), obj.get("y2", 0)))
    x, y = obj.get("x", 0), obj.get("y", 0)
    return x, y, x + obj.get("w", 0), y + obj.get("h", 0)


def layout_modules(slide, objs):
    """Keep source groups; identify independent headers, cards and footers by containment."""
    key = slide["id"]
    heading_limit = 150 if slide.get("modularSource") else 175
    cards = [
        obj for obj in objs
        if not obj.get("grp") and obj["type"] == "shape" and not obj.get("text")
        and obj.get("shape") in {"rect", "rrect"}
        and obj.get("fill", "").upper() in {"#FFFFFF", "#F7FAF9", "#EEF5F4"}
        and 150 <= obj.get("w", 0) <= 1180 and 105 <= obj.get("h", 0) <= 490
        and heading_limit <= obj.get("y", 0) <= 540 and obj.get("y", 0) + obj["h"] <= 671
    ]
    cards.sort(key=lambda obj: obj["w"] * obj["h"])
    by_group = {}
    for obj in objs:
        x0, y0, x1, y1 = bounds(obj)
        if obj.get("grp"):
            group_id = obj["grp"]
        elif x0 <= 1 and y0 <= 1 and x1 >= 1270 and y1 >= 710:
            group_id = key + "-background"
        elif y0 >= 666:
            group_id = key + "-footer"
        elif y0 >= 0 and y1 <= heading_limit + 1:
            group_id = key + "-heading"
        else:
            container = next((card for card in cards if
                              card["x"] - 3 <= x0 and card["y"] - 3 <= y0 and
                              x1 <= card["x"] + card["w"] + 3 and
                              y1 <= card["y"] + card["h"] + 3), None)
            group_id = key + "-card-" + container["id"] if container else None
        if group_id:
            by_group.setdefault(group_id, []).append(obj)
    named = {key + "-background": "Background", key + "-heading": "Title and subtitle",
             key + "-footer": "Footer and source"}
    for gid, members in by_group.items():
        if len(members) < 2 and gid not in named:
            continue
        team = sorted(members, key=lambda obj: (bounds(obj)[1], bounds(obj)[0]))
        texts = [plain_text(obj.get("text")) for obj in team]
        label = named.get(gid) or next((text for text in texts if 1 < len(text) <= 80), None)
        if not label:
            kind = {obj["type"] for obj in members}
            label = "Images" if kind == {"image"} else "Diagram" if "line" in kind else "Content block"
        for obj in members:
            obj["grp"] = gid
            obj["moduleLabel"] = label


def clarity_modules(slide, objs):
    if slide["id"] == "modular-p017":
        # The source photomicrograph remains intact. Repeat its three labels
        # as native text so the specimen does not need to be enhanced.
        image = next(obj for obj in objs if obj["id"] == "modular-p017-o00017")
        image["grp"] = slide["id"] + "-micrograph"
        image["moduleLabel"] = "Physical device"
        image.update(x=481.0, y=257.6, w=318.0, h=230.0)
        labels = ("Top Electrode", "Switching Oxides", "Bottom Electrode")
        for index, label in enumerate(labels):
            objs.append({
                "id": f"{slide['id']}-micrograph-label-{index + 1}", "type": "text",
                "name": label, "text": {"en": label, "ko": ""},
                "x": 466.9 + index * 116, "y": 493, "w": 114, "h": 28, "autoH": False, "pad": 0,
                "align": "center", "valign": "middle", "fs": 13, "bold": True,
                "color": "#15303F", "grp": image["grp"], "moduleLabel": "Physical device",
            })
    if slide["id"] == "modular-p052":
        # Avoid enlarging the two source photos beyond their available pixels.
        originals = {"modular-p052-o00038": (72, 73), "modular-p052-o00039": (74, 75)}
        for obj in objs:
            native_dimensions = originals.get(obj["id"])
            if native_dimensions is None:
                continue
            w, h = native_dimensions
            obj["x"] += (obj["w"] - w) / 2
            obj["y"] += (obj["h"] - h) / 2
            obj["w"], obj["h"] = w, h


def restyle_slide(slide):
    data = slide["data"]
    if slide["layout"] != "canvas" or data.get("storyDesign") in MIGRATED_DESIGNS:
        return
    objs = data["objs"]
    data["storyDesign"] = DESIGN
    data["background"] = PAPER
    legacy_bars = [
        obj for obj in objs[:5] if obj["type"] == "shape" and not obj.get("text")
        and obj.get("x") == 0 and obj.get("w") == 1280
        and 0 < obj.get("y", 100) < 35 and 0 < obj.get("h", 100) < 20
    ]
    for obj in objs:
        for attr in ("fill", "color", "line", "hfill"):
            if attr in obj:
                obj[attr] = color(obj[attr])
        if "text" in obj:
            obj["text"] = restyle_rich_text(obj["text"])
        if obj["type"] == "table":
            obj["rows"] = [[restyle_rich_text(cell) if isinstance(cell, str) else (
                 {**cell, "text": restyle_rich_text(cell["text"])} if isinstance(cell, dict) and "text" in cell else cell)
                 for cell in row] for row in obj.get("rows", [])]
        x0, y0, x1, y1 = bounds(obj)
        if (not obj.get("text") and obj["type"] == "shape" and x0 <= .2
                and y0 <= .2 and x1 >= 1279 and y1 >= 719):
            if obj.get("fill", "").upper() in {"#FFFFFF", PAPER}:
                obj["fill"] = PAPER
        if obj.get("shadow") and isinstance(obj.get("sourceShadow"), dict):
            obj["sourceShadow"]["color"] = "rgba(21,48,63,.14)"
        if (obj["type"] == "shape" and obj.get("shape") == "rrect"
                and obj.get("w", 0) > 135 and obj.get("h", 0) > 68
                and obj.get("fill", "").upper() in {"#FFFFFF", "#F7FAF9"}):
            obj["rad"] = min(obj.get("rad", .18), .12)
    title_bottom = 169.6 if legacy_bars else 142.4
    title_left = 57.6 if legacy_bars else 44
    if legacy_bars:
        for i, obj in enumerate(legacy_bars):
            obj.update(x=title_left, y=title_bottom - 1., w=92 if i == 0 else 41,
                       h=3 if i == 0 else 2, fill=GOLD)
    else:
        accent = f"{slide['id']}-profile-accent"
        if not any(obj["id"] == accent for obj in objs):
            objs.append({"id": accent, "type": "shape", "shape": "rect",
                         "x": title_left, "y": title_bottom - 1, "w": 92, "h": 3,
                         "fill": GOLD, "lw": 0, "name": "Title accent"})
    clarity_modules(slide, objs)
    layout_modules(slide, objs)


def restore_assets(lines):
    keys = {}
    end = max(index for index, line in enumerate(lines) if line.strip() == "}")
    for index, line in enumerate(lines):
        if not line.startswith('    "'):
            continue
        key, separator, payload = line.strip().partition('": ')
        if separator:
            keys[key[1:]] = payload.rstrip(',')
    additions = []
    for previous, current in VERIFIED_ASSETS.items():
        if previous not in keys:
            additions.append('    ' + json.dumps(previous) + ': ' + keys[current])
    if additions:
        if not lines[end - 1].rstrip().endswith(','):
            lines[end - 1] = lines[end - 1].rstrip() + ',\n'
        lines[end:end] = [',\n'.join(additions) + '\n']


def restore_phison_topology(slides):
    original_id = "ssv2-st-phison-p32-1"
    target = slides["ssv2-st-phison-p32"]["data"]["objs"]
    image = next((obj for obj in target if obj.get("src") == "a:" + original_id), None)
    if image is None:
        return
    source_id = "modular-p054"
    source = [obj for obj in slides[source_id]["data"]["objs"]
              if (obj.get("sourceGroupPath") or [{}])[0].get("name") == "NAND_Controller_Topology"]
    if len(source) != 65:
        raise ValueError("Unexpected source topology group")
    x, y, width, height = 48, 160.8, 810.4, 490.4
    left, top, available_width, available_height = 471.2, 200, 736.8, 424
    scale = min(available_width / width, available_height / height)
    destination_x = left + (available_width - width * scale) / 2
    destination_y = top + (available_height - height * scale) / 2
    tag = "ssv2-p32-nand-"
    ids = {obj["id"]: tag + str(index) for index, obj in enumerate(source, 1)}

    def resize_text(value):
        if isinstance(value, dict):
            return {key: resize_text(text) for key, text in value.items()}
        if isinstance(value, str):
            return STYLE.sub(lambda style: "style=" + style[1] +
                              re.sub(r'([0-9.]+)px', lambda length: f"{float(length[1]) * scale:.3f}px", style[2])
                              + style[1], value)
        return value

    copies = []
    for original in source:
        obj = deepcopy(original)
        obj["id"] = ids[original["id"]]
        if "grp" in obj:
            obj["grp"] = tag + obj["grp"]
        else:
            obj["grp"] = tag + "topology"
        obj["moduleLabel"] = "NAND Controller Topology"
        obj["reconstructedFrom"] = {"slideId": source_id, "imageId": original_id}
        for key in ("x", "x1", "x2"):
            if key in obj:
                obj[key] = destination_x + (obj[key] - x) * scale
        for key in ("y", "y1", "y2"):
            if key in obj:
                obj[key] = destination_y + (obj[key] - y) * scale
        for key in ("w", "h", "fs", "lw", "pad", "padL"):
            if key in obj:
                obj[key] *= scale
        for end in ("a", "b"):
            if isinstance(obj.get(end), dict):
                if obj[end].get("id") in ids:
                    obj[end]["id"] = ids[obj[end]["id"]]
                else:
                    del obj[end]
        if "text" in obj:
            obj["text"] = resize_text(obj["text"])
        copies.append(obj)
    position = target.index(image)
    target[position:position+1] = copies


def main():
    for region in ("korea", "japan"):
        file = ROOT / "shared-library" / (region + ".js")
        source = file.read_text().splitlines(keepends=True)
        stories = {}
        slides = {}
        for index, line in enumerate(source):
            if not line.startswith('    {"id"'):
                continue
            case = json.loads(line.strip().rstrip(","))
            if case["kind"] != "story":
                continue
            stories[index] = case
            if case.get("settings", {}).get("theme") == "midnight-amber":
                case["settings"]["theme"] = "warm-ivory"
            for slide in case["deck"]["slides"]:
                restyle_slide(slide)
                slides[slide["id"]] = slide
        restore_phison_topology(slides)
        for index, case in stories.items():
            line = source[index]
            case["publishedRevision"] = hashlib.sha256(
                json.dumps(case["deck"], sort_keys=True, **DUMP).encode()).hexdigest()
            source[index] = "    " + json.dumps(case, **DUMP) + (",\n" if line.rstrip().endswith(",") else "\n")
        restore_assets(source)
        file.write_text("".join(source))
        print(region, len(slides), "Success Story slides")


if __name__ == "__main__":
    main()
