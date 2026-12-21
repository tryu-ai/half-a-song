"""Local, no sign-ins or network. Requires Playwright and the chosen browsers."""

from pathlib import Path
from tempfile import TemporaryDirectory
import argparse
import hashlib
import json
import subprocess
import wave
from playwright.sync_api import sync_playwright

APP = Path(__file__).resolve().parents[1]
FIRST = "1235-4032-96"
FULL = "1235-4032-5320-3231-08"
HOST = "https://music.example.org/duet/"
A, B = "12354032", "53203231"


def packed(code, lang):
    return subprocess.check_output(
        [
            "node",
            "--input-type=module",
            "-e",
            'import {pack} from "./build.mjs";process.stdout.write(pack(process.argv[1],process.argv[2]));',
            code,
            lang,
        ],
        cwd=APP,
    )


def runner(pw, k):
    return (
        pw.chromium.launch(channel="chrome")
        if k == "chrome"
        else getattr(pw, k).launch()
    )


def chk(p):
    assert p.evaluate("document.documentElement.scrollWidth===window.innerWidth"), (
        p.viewport_size
    )
    assert not p.evaluate(
        """Array.from(document.querySelectorAll("button:not(#board button)")).filter(e=>e.clientWidth>0&&(e.scrollWidth-e.clientWidth>1||e.scrollHeight-e.clientHeight>1)).map(e=>e.id)"""
    )


def openpage(b, page, errors, net, width=390, height=844, reduce=True, web=False):
    p = b.new_page(
        viewport={"width": width, "height": height},
        has_touch=True,
        reduced_motion=("reduce" if reduce else "no-preference"),
    )
    p.set_default_timeout(4800)
    p.on("pageerror", lambda e: errors.append(str(e)[:160]))

    def route(r):
        url = r.request.url
        if url.startswith(("https:", "http:")):
            if (
                web
                and url.split("#")[0] == HOST
                and r.request.resource_type == "document"
            ):
                r.fulfill(path=APP / "docs" / "index.html", content_type="text/html")
            else:
                net.append(r.request.resource_type)
                r.abort()
        else:
            r.continue_()

    p.route("**/*", route)
    p.goto(page)
    p.locator("#title").wait_for()
    chk(p)
    return p


def click(p, e):
    p.locator("#" + e).click()


def hit(p, i, n, how="click"):
    el = p.locator(f'[data-i="{i}"][data-n="{n}"]')
    getattr(el, how)()


def write(p, notes, how="click"):
    for i, n in enumerate(notes):
        if int(n):
            hit(p, i, n, how)


def read(p, name):
    return (
        p.locator("#" + name + " .dots").inner_text().replace(" ", "").replace("\n", "")
    )


def getfile(p, name, store):
    with p.expect_download() as got:
        click(p, name)
    item = got.value
    dst = store / item.suggested_filename
    item.save_as(dst)
    return dst


def relay(engines, tmp, result):
    errors, net = [], []
    for i, handle in enumerate(engines):
        first, second = engines[handle], engines[list(engines)[(i + 1) % len(engines)]]
        print("file", handle, flush=True)
        p = openpage(first, (APP / "index.html").as_uri(), errors, net, 390, 844, False)
        assert p.locator("#send").is_disabled()
        click(p, "help")
        assert p.locator("#printLink").is_hidden()
        click(p, "close")
        click(p, "play")
        p.locator('#play use[href="#pause"]').wait_for(state="attached")
        click(p, "play")
        assert p.locator("#send").is_disabled()
        assert read(p, "leadA") == "·" * 8
        write(p, A, "tap")
        assert read(p, "leadA") == "CDEAG·ED", read(p, "leadA")
        hit(p, 4, 4, "tap")
        assert read(p, "leadA") == "CDEA··ED"
        click(p, "undo")
        assert read(p, "leadA") == "CDEAG·ED"
        # A private marker must not appear in any transferred file.
        click(p, "inbox")
        p.locator("#read").fill("SECRET-PREVIOUS-SONG")
        click(p, "openSong")
        assert p.locator("#status").inner_text()
        click(p, "close")
        click(p, "send")
        assert p.locator("#code").input_value() == FIRST
        assert p.locator("#code").input_value().count(":") == 0
        piece = getfile(p, "sendFile", tmp)
        assert piece.read_bytes() == packed(FIRST, "zh"), handle
        p.close()
        p = openpage(second, piece.as_uri(), errors, net, 360, 780)
        assert read(p, "leadB") == "·" * 8
        assert p.locator("#send").is_disabled()
        write(p, B)
        assert read(p, "leadA") == "CDEAG·ED"
        assert read(p, "leadB") == "AED·EDEC"
        click(p, "pass")
        assert p.locator("#play use").get_attribute("href") == "#pause"
        click(p, "play")
        click(p, "language")
        click(p, "send")
        assert p.locator("#code").input_value() == FULL
        complete = getfile(p, "sendFile", tmp)
        assert complete.read_bytes() == packed(FULL, "en")
        p.close()
        p = openpage(first, complete.as_uri(), errors, net, 1130, 720)
        assert p.title() == "Half a Song for You"
        assert read(p, "leadA") == "CDEAG·ED" and read(p, "leadB") == "AED·EDEC"
        # Opening a complete duet should be read-only.
        p.mouse.click(210, 315)
        assert read(p, "leadA") == "CDEAG·ED"
        click(p, "play")
        p.locator(".playing").first.wait_for()
        click(p, "play")
        click(p, "keep")
        artifacts = {
            key: getfile(p, key, tmp)
            for key in ["photo", "keys", "punch", "audio", "file"]
        }
        with wave.open(str(artifacts["audio"])) as f:
            assert (f.getnframes(), f.getframerate(), f.getnchannels()) == (
                876708,
                44100,
                2,
            )
        assert artifacts["photo"].read_bytes()[:8] == b"\x89PNG\r\n\x1a\n"
        assert artifacts["keys"].read_bytes()[:4] == b"MThd"
        assert b"<svg" in artifacts["punch"].read_bytes()[:10]
        assert artifacts["file"].read_bytes() == packed(FULL, "en")
        click(p, "close")
        click(p, "pass")
        assert read(p, "leadA") == "AED·EDEC" and read(p, "leadB") == "·" * 8
        click(p, "undo")
        assert read(p, "leadB") == "AED·EDEC"
        p.close()
        result.append(
            {
                "from": handle,
                "to": list(engines)[(i + 1) % len(engines)],
                "first": FIRST,
                "full": FULL,
                "file_return": "byte-identical",
                "wav": hashlib.sha256(artifacts["audio"].read_bytes()).hexdigest(),
                "midi": hashlib.sha256(artifacts["keys"].read_bytes()).hexdigest(),
                "exports": len(artifacts),
            }
        )
        assert not net and not errors, (net, errors)


def invitation(engines, tmp, result):
    """Exercise the message itself across separate, empty browser contexts."""
    for i, (who, b) in enumerate(engines.items()):
        peer = list(engines)[(i + 1) % len(engines)]
        errors, net = [], []
        for lang in ["en", "zh"]:
            print("invitation", who, peer, lang, flush=True)
            p = openpage(b, HOST + "#" + lang, errors, net, 320, 644, web=True)
            click(p, "help")
            assert p.locator("#sourceLink").get_attribute("href") == p.locator(
                'meta[name="source-code"]'
            ).get_attribute("content")
            card = p.locator("#printLink")
            assert (
                card.is_visible()
                and card.evaluate("a => a.href") == HOST + "duet-" + lang + ".html"
            )
            assert "noreferrer" in card.get_attribute("rel").split()
            click(p, "close")
            p.evaluate(
                "history.replaceState(null,'','?local=NEVER-SHARE#" + lang + "')"
            )
            write(p, A, "tap")
            p.evaluate("""()=>{
              const mock=(name,value)=>Object.defineProperty(navigator,name,{value,configurable:true});
              mock("share", undefined);
              mock("clipboard", {writeText:async()=>{throw Error("denied")}});
            }""")
            click(p, "send")
            chk(p)
            el = p.locator("#code")
            invite = el.input_value()
            assert (
                invite.endswith("\n" + HOST + "#" + lang + "=" + FIRST)
                and invite.count(FIRST) == 2
            )
            assert "NEVER-SHARE" not in invite and "?" not in invite.splitlines()[-1]
            assert p.locator("#sendFile").is_hidden()
            click(p, "copy")
            p.wait_for_function(
                "document.getElementById('status').textContent.length>0"
            )
            assert el.evaluate(
                "t=>t.selectionStart===0 && t.selectionEnd===t.value.length"
            )
            p.evaluate(
                "Object.defineProperty(navigator,'clipboard',{value:{writeText:async v=>{window.copied=v}}})"
            )
            click(p, "copy")
            assert p.evaluate("window.copied") == invite
            p.close()
            # A messaging app stripped the URL fragment. Open the site then paste the message.
            q = openpage(engines[peer], HOST, errors, net, 368, 746, web=True)
            assert read(q, "leadA") == "·" * 8
            click(q, "inbox")
            q.fill("#read", invite.replace(FIRST, FULL, 1))
            click(q, "openSong")
            assert q.locator("#status").inner_text() and read(q, "leadA") == "·" * 8
            personal = "Last night in the snow. ❄️ 12.21"
            q.fill("#read", personal + "\n" + invite.split("#")[0].split("\n", 1)[1])
            q.locator("#read").press("Enter")
            assert not q.locator("#read").input_value()
            click(q, "keep")
            receiver = q.locator("html").get_attribute("lang").split("-")[0]
            assert getfile(q, "file", tmp).read_bytes() == packed(FIRST, receiver)
            click(q, "close")
            assert read(q, "leadA") == "CDEAG·ED" and read(q, "leadB") == "·" * 8
            if not q.evaluate("document.documentElement.lang").startswith(lang):
                click(q, "language")
            write(q, B)
            q.evaluate("""()=>{
               window.sent=[];
               Object.defineProperty(navigator,"share",{value: async data=>{
                 if(window.denial) throw new DOMException("test",window.denial);
                 window.sent.push(data);
               }});
            }""")
            click(q, "send")
            chk(q)
            assert q.evaluate("window.sent.length") == 0
            q.evaluate("window.denial='AbortError'")
            click(q, "sendFile")
            assert (
                q.locator("#status").inner_text() == ""
                and q.evaluate("window.sent.length") == 0
            )
            q.evaluate("window.denial='NotAllowedError'")
            click(q, "sendFile")
            q.wait_for_function(
                "document.getElementById('status').textContent.length>0"
            )
            assert q.evaluate("window.sent.length") == 0
            q.evaluate("window.denial=null")
            click(q, "sendFile")
            [out] = q.evaluate("window.sent")
            assert out["url"] == HOST + "#" + lang + "=" + FULL
            assert out["text"] + "\n" + out["url"] == q.locator("#code").input_value()
            q.close()
            # On the return trip only the text came back. Save an independent, offline copy.
            r = openpage(b, HOST + "#" + lang, errors, net, 375, 720, web=True)
            click(r, "inbox")
            r.fill("#read", out["text"])
            click(r, "openSong")
            assert read(r, "leadA") == "CDEAG·ED" and read(r, "leadB") == "AED·EDEC"
            click(r, "keep")
            saved = getfile(r, "file", tmp)
            assert saved.read_bytes() == packed(FULL, lang)
            r.close()
            assert not net and not errors, (net, errors)
            result.append(
                dict(
                    source=who,
                    peer=peer,
                    lang=lang,
                    stripped_fragment=True,
                    text_only_return=True,
                    offline_export="byte-identical",
                    errors=errors,
                    nonlocal_requests=len(net),
                )
            )


def still_touch(engines, result):
    for name, browser in engines.items():
        errors, net = [], []
        p = openpage(
            browser,
            (APP / "index.html").as_uri() + "#en=" + FIRST,
            errors,
            net,
            390,
            812,
        )
        p.evaluate("window.scrollTo(0, document.documentElement.scrollHeight)")
        hit(p, 5, 2, "tap")
        assert read(p, "leadB") == "·····D··", read(p, "leadB")
        hit(p, 5, 2, "tap")
        assert read(p, "leadB") == "·" * 8

        # A change in page height can move the board under a still finger.
        # Force that shift even when local fonts happen to keep both hints on one line.
        r = p.locator("#board").bounding_box()
        p.mouse.move(r["x"] + 5.5 * r["width"] / 8, r["y"] + 3.5 * r["height"] / 5)
        p.mouse.down()
        assert read(p, "leadB") == "·····D··"
        p.locator("#board").evaluate("el => el.style.transform = 'translateY(20%)'")
        p.mouse.up()
        assert read(p, "leadB") == "·····D··", read(p, "leadB")
        assert not errors and not net, (errors, net)
        p.close()
        result.append({"engine": name, "still_tap": "D", "board_shift": "1 row"})


def more(engines, tmp, result):
    for handle, browser in engines.items():
        errors, net = [], []
        print("interactions", handle, flush=True)
        p = openpage(browser, (APP / "index.html").as_uri(), errors, net, 1160, 800)
        r = p.locator("#board").bounding_box()

        def point(i, n):
            return (
                r["x"] + (i + 0.5) * r["width"] / 8,
                r["y"] + (5.5 - n) * r["height"] / 5,
            )

        p.mouse.move(*point(0, 1))
        p.mouse.down()
        p.mouse.move(*point(7, 5))
        p.mouse.up()
        assert read(p, "leadA") == "CDDEEGGA", read(p, "leadA")
        click(p, "pass")
        p.locator("#board button[tabindex='0']").focus()
        p.keyboard.press("ArrowUp")
        p.keyboard.press("ArrowRight")
        p.keyboard.press("Space")
        assert read(p, "leadB") == "·G······"
        click(p, "undo")
        assert read(p, "leadB") == "·" * 8
        write(p, A, "tap")
        click(p, "quiet")
        click(p, "quiet")
        click(p, "again")
        for data in [
            FIRST[:-1] + "5",
            FULL + "0",
            "bad://example.org/",
            "<img>",
            "https://example.org/#xx=" + FIRST,
        ]:
            click(p, "inbox")
            p.locator("#read").fill(data)
            click(p, "openSong")
            assert p.locator("#status").inner_text()
            click(p, "close")
        click(p, "inbox")
        p.locator("#read").fill(FIRST)
        click(p, "openSong")
        assert read(p, "leadA") == "CDEAG·ED" and read(p, "leadB") == "·" * 8
        p.close()
        p = openpage(browser, HOST + "#en=" + FIRST, errors, net, 390, 844, web=True)
        write(p, B, "tap")
        click(p, "send")
        assert p.locator("#code").input_value().endswith("\n" + HOST + "#en=" + FULL)
        click(p, "close")
        p.goto(HOST + "#en=" + FULL)
        p.locator("#send span").get_by_text("Pass it on", exact=True).or_(
            p.locator("#send span:text-is('Pass it on')")
        ).first.wait_for()
        p.close()
        for lang in ["zh", "en"]:
            p = openpage(
                browser,
                HOST + "#" + lang + "=" + FIRST,
                errors,
                net,
                390,
                844,
                web=True,
            )
            write(p, B)
            for width in [
                320,
                360,
                375,
                390,
                412,
                430,
                540,
                744,
                944,
                945,
                1024,
                1280,
                1440,
            ]:
                p.set_viewport_size({"width": width, "height": 720})
                chk(p)
                rc = p.locator("#board button").first.bounding_box()
                assert rc["height"] >= 28 and rc["width"] >= 32, rc
                for k in (
                    ["send", "keep", "inbox", "help"]
                    if width in (320, 390, 945)
                    else []
                ):
                    click(p, k)
                    chk(p)
                    click(p, "close")
            p.close()
        assert not net and not errors, (net, errors)
        result.append(
            {
                "browser": handle,
                "sizing": 26,
                "dialogs": 24,
                "nonlocal_requests": len(net),
                "errors": len(errors),
                "checks": [
                    "drag",
                    "keyboard",
                    "touch",
                    "HTTPS fixture",
                    "paste",
                    "invalid code",
                    "back and forth",
                ],
            }
        )


def recovery(engines, result):
    """Use the browser's real audio clock, with interruptions under test control."""
    for name, b in engines.items():
        print("sound", name, flush=True)
        net, errors = [], []
        p = openpage(b, (APP / "index.html").as_uri() + "#en=" + FULL, errors, net)
        p.evaluate("""() => {
            const Native=window.AudioContext||window.webkitAudioContext;
            window.tracks=[];
            window.AudioContext=class extends Native {
              constructor(...args) { super(...args); tracks.push(this); }
            };
        }""")

        def playing():
            click(p, "play")
            for _ in range(50):
                if p.evaluate("tracks.at(-1).currentTime>0.2"):
                    break
                p.wait_for_timeout(70)
            assert p.evaluate(
                "tracks.at(-1).state==='running' && tracks.at(-1).currentTime>0.2"
            )

        playing()
        p.evaluate("tracks[0].suspend()")
        p.locator("#play use[href='#listen']").wait_for(state="attached")
        assert "Song with backing" in p.locator("#sound").inner_text()
        assert p.evaluate("tracks.length===1")
        playing()
        assert p.evaluate("tracks.length===2")
        # A tab losing visibility must not replay a hidden queue on return.
        p.evaluate("""() => {
          for(const hidden of [true,false]) {
            Object.defineProperty(document,'hidden',{value:hidden,configurable:true});
            document.dispatchEvent(new Event('visibilitychange'));
          }
          delete document.hidden;
        }""")
        p.wait_for_timeout(350)
        assert p.evaluate("tracks.length===2 && tracks[1].state==='closed'")
        assert "Full song" in p.locator("#play").inner_text()
        click(p, "send")
        assert p.locator("#code").input_value() == FULL
        p.close()
        assert not errors and not net, (errors, net)
        result.append(
            {
                "browser": name,
                "audio_clock_after_tap": True,
                "score_intact": True,
                "unexpected_requests": len(net),
                "errors": len(errors),
            }
        )


if __name__ == "__main__":
    args = argparse.ArgumentParser()
    args.add_argument(
        "--case",
        choices=["relay", "more", "invitation", "sound", "touch", "all"],
        default="all",
    )
    args.add_argument("--report", type=Path)
    args.add_argument("--browsers", nargs="+", default=["chrome", "firefox", "webkit"])
    a = args.parse_args()
    rows = []
    with sync_playwright() as pw, TemporaryDirectory() as tmp:
        engines = {k: runner(pw, k) for k in a.browsers}
        try:
            if a.case in ("all", "invitation"):
                invitation(engines, Path(tmp), rows)
            if a.case in ("all", "relay"):
                relay(engines, Path(tmp), rows)
            if a.case in ("all", "touch"):
                still_touch(engines, rows)
            if a.case in ("all", "more"):
                more(engines, Path(tmp), rows)
            if a.case in ("all", "sound"):
                recovery(engines, rows)
        finally:
            for b in engines.values():
                b.close()
    print("OK", len(rows))
    if a.report:
        a.report.write_text(json.dumps(rows, indent=2) + "\n")
