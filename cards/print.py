"""Print two music exchanges on A4 or Letter. Requires Python 3.10+ and segno."""

from pathlib import Path
from html import escape
import argparse
import re
import segno


def tag(x, y, msg, size=22, ink="#26253e", weight=500, align="start", style=""):
    return (
        f'<text x="{x}" y="{y}" font-size="{size}" text-anchor="{align}" '
        f'style="{style}" fill="{ink}" font-weight="{weight}">{escape(msg)}</text>'
    )


def qr(url):
    symbol = segno.make_qr(url, error="q")
    # Run-length encode all black modules as one filled path. Four white modules all round.
    width = symbol.symbol_size()[0]
    path = ""
    for y, row in enumerate(symbol.matrix_iter(border=4)):
        for piece in re.finditer("1+", "".join(str(int(v)) for v in row)):
            n = len(piece.group())
            path += f"M{piece.start()} {y}h{n}v1h-{n}z"
    return (
        f'<svg x="892" y="536" width="141" height="141" viewBox="0 0 {width} {width}" '
        f'shape-rendering="crispEdges"><rect width="{width}" height="{width}" fill="white"/>'
        f'<path d="{path}" fill="#181728"/></svg>'
    )


def cat(s, x, y):
    return f"""<g transform="translate({x} {y}) scale({s} 1)" fill="#28223a">
<path d="M-14 0q-1-23 7-27Q-16-32-11-49l8 6 7 .1 7-6Q15-32 6-27Q15-25 17 0z"/>
<path d="M10 -2 Q25 -1 28 13 T46 15" fill="none" stroke="#28223a" stroke-width="5" stroke-linecap="round"/>
<circle r="1.5" cx="0" cy="-36" fill="#fff"/><circle r="1.5" cx="8" cy="-36" fill="#fff"/></g>"""


def sky(index):
    stroke = "#28223a"
    blocks = [
        (752, 47, 26),
        (804, 30, 43),
        (839, 38, 19),
        (880, 58, 35),
        (950, 37, 15),
        (990, 42, 29),
    ]
    town = '<path fill="#e9e6ee" d="M737 96h301v10H737z"/>'
    for x, w, h in blocks:
        town += f'<path fill="#e9e6ee" d="M{x} 96v-{h}h{w}v{h}z"/>'
        for u in range(x + 8, x + w - 5, 11):
            for v in range(104 - h, 95, 11):
                town += f'<path fill="white" d="M{u} {v}h5v5h-5z"/>'
    town += f'''<circle cx="1007" cy="52" r="19" fill="#e8a04f"/>
<circle cx="1016" cy="45" r="15" fill="white"/>
<path d="M731 99H1038" stroke="{stroke}" stroke-width="3"/>
<path d="M854 34v10m-5-5h10m93-5v12m-6-6h12m-190 3v10m-5-5h10" stroke="{stroke}" stroke-width="2"/>'''
    town += cat(1, 850 if index == 1 else 789, 98) + cat(
        -1, 901 if index == 1 else 946, 98
    )
    return town


def windows(zh, part):
    start = 41 + part * 509
    c = ["#a34b18", "#156075"][part]
    side = (
        ("左 · 橘灯", "右 · 蓝灯")[part]
        if zh
        else ("Left · Amber", "Right · Blue")[part]
    )
    built = tag(start + 5, 256, side, 24, c, 740)
    built += tag(
        start + 465,
        256,
        "高音在上" if zh else "Higher notes at the top",
        19,
        "#5b5969",
        480,
        "end",
    )
    built += (
        f'<path d="M{start + 2} 267h463v239h-463z" fill="none" stroke="{c}" stroke-width="2.5"/>'
        f'<path d="M{start + 234} 276v219" stroke="{c}" stroke-dasharray="5 6" stroke-width="2"/>'
    )
    for t in range(8):
        x = start + 35 + 57 * t
        built += tag(x, 529, str(t + 1), 19, c, 630, "middle")
        for n in range(1, 6):
            y = 475 - (n - 1) * 44
            built += (
                f'<rect data-part="{part}" data-step="{t}" data-note="{n}" x="{x - 17}" y="{y - 16}" '
                f'width="34" height="32" rx="5" fill="white" stroke="#655f72" stroke-width="2"/>'
            )
    return built


def card(lang, i, url):
    zh = lang == "zh"
    t = (["等你一拍", "最后一盏灯"] if zh else ["Save me a beat", "The last light"])[i]
    common = (
        "用笔涂窗。每人至少一盏，每列最多一盏。空一列，停一拍。"
        if zh
        else "Shade at least one window each. One per column at most. An empty column is a rest."
    )
    game = (
        [
            "左边留一拍空着，把卡递给朋友。请在右边同一拍点灯，再写上自己的旋律。",
            "把卡向后对折，各写一面。第八拍都要亮。展开看看，最后住在同一层吗？",
        ]
        if zh
        else [
            "Leave a beat open on the left. Pass it on. Play that beat on the right. Add more if you like.",
            "Fold back to back. Write in secret. Both play beat 8. Did you land on the same floor?",
        ]
    )[i]
    listen = (
        [
            "扫右边的码，按左图点窗，选「就在身边？交给对方接着写」。",
            "按右图点窗，选「听整首」。最后两遍，两个人一起响。",
        ]
        if zh
        else [
            "Scan. Tap the left pattern. Choose “Side by side? Pass the screen”.",
            "Tap the right pattern. Choose “Full song”. Hear both parts at the end.",
        ]
    )
    brand = "留半首给你" if zh else "HALF A SONG FOR YOU"
    top = f'<svg viewBox="0 0 1072 690" xmlns="http://www.w3.org/2000/svg" role="img" aria-labelledby="{lang}-{i}">'
    top += f'<title id="{lang}-{i}">{t}. {common} {game} {" ".join(listen)}</title>'
    top += '<rect x="3" y="3" width="1066" height="684" fill="#fff" rx="25" stroke="#4b4560" stroke-width="2"/>'
    top += tag(
        45,
        52,
        f"0{i + 1}    /    {brand}",
        20,
        "#6c4e77",
        760,
        "start",
        "letter-spacing:2px",
    )
    top += tag(
        43, 113, t, 55, "#252237", 760, "start", "font-family:Georgia,Songti SC,serif"
    )
    top += sky(i)
    top += tag(45, 160, common, 22)
    top += tag(45, 197, game, 22, "#28223a", 620)
    top += windows(zh, 0) + windows(zh, 1)
    top += tag(45, 575, listen[0], 22) + tag(45, 609, listen[1], 22)
    top += tag(45, 655, "歌名" if zh else "Title", 21, "#60446e", 760)
    top += '<path d="M111 654h320" stroke="#665a6c" stroke-width="2"/>'
    top += tag(
        860,
        655,
        url[8:],
        19,
        "#5b5266",
        500,
        "end",
        "font-family:ui-monospace,Menlo,monospace",
    )
    if i == 1:
        top += '<path d="M536 229v306" stroke="#5c5568" stroke-dasharray="5 7" stroke-width="1.5"/>'
    return top + qr(url) + "</svg>"


def pack(lang, base):
    zh = lang == "zh"
    url = base + "#" + lang
    title = "两张传歌卡" if zh else "Two duet cards"
    caption = (
        "沿虚线剪开，每两人选一张。"
        if zh
        else "Cut on the dotted line. Pick one card per pair."
    )
    page = f'''<!doctype html>
<html lang="{lang}"><head><meta charset="utf-8"><meta name="referrer" content="no-referrer"><link rel="icon" href="data:,"><title>{title}</title>
<meta name="viewport" content="width=device-width,initial-scale=1">
<style>
*{{box-sizing:border-box}}
body{{margin:0;background:#f3f1f6;font-family:Arial,"PingFang SC","Microsoft YaHei",sans-serif}}
main{{width:min(95%,860px);display:block;margin:0 auto}}
aside{{padding:1.2rem 0;color:#332742;display:flex;flex-wrap:wrap;gap:1em;align-items:center;justify-content:space-between}}
a{{color:#503661}}button{{font:inherit;color:#fff;border:none;border-radius:8px;padding:.7em 1em;background:#383453;cursor:pointer}}
main>svg{{display:block;width:100%;height:auto}}
hr{{border:0;border-top:1px dashed #8f8294;margin:17px 0}}
@page{{size:auto portrait;margin:11mm}}
@media print{{body{{background:white}}aside{{display:none}}main{{width:min(100%,184mm)}}hr{{margin:4mm 0}}}}
</style></head><body>
<main><aside><span>{caption}</span><a href="{url}">{"打开空白页面" if zh else "Open a blank score"}</a>
<button type="button" onclick="window.print()">{"打印" if zh else "Print"}</button></aside>
{card(lang, 0, url)}<hr>{card(lang, 1, url)}
</main></body></html>
'''
    return page


def main():
    parser = argparse.ArgumentParser()
    parser.add_argument("--base", default="https://tryu-ai.github.io/half-a-song/")
    parser.add_argument(
        "--out", type=Path, default=Path(__file__).resolve().parents[1] / "docs"
    )
    args = parser.parse_args()
    if (
        not re.fullmatch(r"https://[A-Za-z0-9.-]+/(?:[-A-Za-z0-9._]+/)*", args.base)
        or len(args.base) > 39
    ):
        parser.error("Use a short, absolute HTTPS path with a trailing slash.")
    args.out.mkdir(exist_ok=True, parents=True)
    for lang in ["zh", "en"]:
        (args.out / ("duet-" + lang + ".html")).write_text(
            pack(lang, args.base), encoding="utf-8"
        )


if __name__ == "__main__":
    main()
