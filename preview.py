"""Render the example screenshots and the public link preview, offline."""

from pathlib import Path

from playwright.sync_api import sync_playwright

ROOT = Path(__file__).resolve().parent
EXAMPLE = ROOT / "example"
EXAMPLE.mkdir(exist_ok=True)
SHEET = "=1235-4032-5320-3231-08"
CARD = """
() => {
  const page = document.createElement('canvas');
  page.width = 1200;
  page.height = 630;
  const c = page.getContext('2d');
  const g = c.createLinearGradient(700,0,1000,630);
  g.addColorStop(0, '#221a40');
  g.addColorStop(.58, '#151733');
  g.addColorStop(1, '#272040');
  c.fillStyle=g;
  c.fillRect(0,0,1200,630);
  c.imageSmoothingQuality="high";
  c.drawImage(document.getElementById("town"),0,0,630,630);

  c.strokeStyle='#ffdbab44';
  c.beginPath(); c.moveTo(630,0); c.lineTo(630,630); c.stroke();

  const gold='#ffd188', blue='#9cf4e4', white='#fff0da';
  let seed=137;
  function rand() { seed=seed*16807%2147483647; return seed/2147483647; }
  for(let i=0; i<106; i++) {
    c.globalAlpha=.12+rand()*.37;
    c.fillStyle=i%3 ? white : blue;
    c.beginPath(); c.arc(640+rand()*550,rand()*628,rand()*1.35,0,Math.PI*2); c.fill();
  }
  c.globalAlpha=1;
  function text(caption,y,font,color=white) {
    c.font=font;
    c.fillStyle=color;
    c.textAlign="center";
    c.fillText(caption,915,y,500);
  }
  text("T W I L I G H T    D U E T S",103,"600 17px system-ui",gold);
  text("Half a Song",223,"bold 78px Georgia,serif");
  text("for You",307,"italic 84px Georgia,serif");
  text("留半首给你",394,'bold 44px "Songti SC","Noto Serif CJK SC",serif',white);
  for (let i=0;i<8;i++) {
    const x=777+i*39;
    const a=[1,2,3,5,4,0,3,2][i],b=[5,3,2,0,3,2,3,1][i];
    for (let n=5;n>0;n--) {
      const y=463+15*(5-n);
      const color=a===n?gold:b===n?blue:"#ffffff1b";
      c.fillStyle=color;
      c.shadowColor=color;
      c.shadowBlur=(a===n||b===n)?12:0;
      c.fillRect(x-11,y,22,8);
      if(a===n && b===n){ c.fillStyle=blue; c.fillRect(x,y,11,8); }
    }
  }
  return [page.toDataURL(),page.toDataURL("image/jpeg",0.94)];
}
"""

if __name__ == "__main__":
    from base64 import b64decode

    with sync_playwright() as pw, pw.chromium.launch(channel="chrome") as browser:
        p = browser.new_page(
            viewport={"width": 1360, "height": 820}, reduced_motion="reduce"
        )
        p.route(
            "**/*",
            lambda r: r.continue_() if r.request.url.startswith("file:") else r.abort(),
        )
        for lang in ("en", "zh"):
            p.goto((ROOT / "index.html").as_uri() + "#" + lang + SHEET)
            p.locator("#town").wait_for()
            p.wait_for_function(
                "l=>document.documentElement.lang.startsWith(l)", arg=lang
            )
            p.evaluate("document.fonts.ready")
            p.screenshot(path=EXAMPLE / f"scene-{lang}.png")
        png, jpg = p.evaluate(CARD)
        (EXAMPLE / "duet.png").write_bytes(b64decode(png.split(",")[1]))
        folder = ROOT / "docs"
        folder.mkdir(exist_ok=True)
        (folder / "duet.jpg").write_bytes(b64decode(jpg.split(",")[1]))
