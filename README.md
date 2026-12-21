# Half a Song for You · 留半首给你

[Write the blue part](https://tryu-ai.github.io/half-a-song/#en=1235-4032-96) · [Start your own](https://tryu-ai.github.io/half-a-song/#en) · [Hear a finished duet](https://tryu-ai.github.io/half-a-song/#en=1235-4032-5320-3231-08) · [中文玩法](README.zh.md)

I left beat six empty. Try putting one blue light there. Press **Full song** and listen for the moment the two parts meet.

![The two parts on one building at dusk](example/scene-en.png)

### Two turns

1. Draw across the building. Each column is one beat. Tap a light again for a rest. The arrow keys and Space also work.
2. Choose **Send half**. Copy the message and send it to a friend, or pass the device. If the link opens to a dark building, paste the whole message into **Open a song**.
3. The next player adds the blue lights an octave above the gold ones. Tap a row of note names to hear just that part. **Full song** plays both solos, then both together twice. Send it back to hear what you wrote together.
4. Try **Open a song** with `1235-4032-96` for an opening. For our complete example use `1235-4032-5320-3231-08`. Use the reply as the start of another piece.

**Offline.** Download [index.html](https://raw.githubusercontent.com/tryu-ai/half-a-song/main/index.html) as an HTML file and choose **EN**. If you both have a copy, trade short codes. You can also send a playable file. Some chats block HTML attachments. Only open files from a source you trust.

Make the first line of the invitation yours. Leave the line with the code and the link intact. For a listen without a reply, choose **Save** and **Song with backing**. Your words stay in the chat. The player you export carries the notes and the language you selected.

Save before you reload. A code is a snapshot. Anyone who sees it can play the notes. The app has no accounts, play counters, storage or network requests. A web host will still handle the initial page request. Sharing an updated copy takes a deliberate action.

### One pencil, two players

[Print the duet cards](https://tryu-ai.github.io/half-a-song/duet-en.html) on A4 or Letter. Cut across the middle. Pass the first card around, or fold the second one back to back. Both choose a window for beat eight. Unfold. Did you land on the same floor? Tap your patterns into the app to hear them. The QR opens a blank score. Offline, open your copy of `index.html`.

If the sound cuts out, come back and tap play again. Leaving the tab stops the song. To listen in a player, choose **Save → Song with backing**.

### Keepsakes

- A postcard with the score code, and a self-contained HTML player.
- A stereo WAV with the arrangement. The full duet runs for 19.88 seconds.
- A two-channel MIDI and a 15-note music box chart with the two melodies. On paper, read from the low C up. The drawing is a transcription guide. Use the strip and pitch layout made for your box. Check the minimum repeat spacing on that mechanism.

### Run the tests

The two standalone print pages come from [cards/print.py](cards/print.py). To redraw them, use Python 3.10+ and segno 1.6.6. Run `python cards/print.py`. If you host a copy, add `--base https://example.org/duet/` with your own short URL and check the codes before printing.

Node 22 or later builds a page with no runtime dependencies. Run `node build.mjs` for the portable file and `node pages.mjs` for `docs/` with the fixed link preview. For a fork, pass your account and repository as two arguments to `pages.mjs`. Then run `node --test`. Optional browser checks use Python with Playwright and locally installed Chrome, Firefox and WebKit. Run `python test/browser.py`. The HTTPS fixture never leaves the test process. Run `python preview.py` to redraw both screenshots and the cover from the same score.

[Score and handoff format](src/score.mjs) · [Synthesis](src/tines.mjs) · [Town](src/town.mjs) · [MIDI and chart](src/paper.mjs) · [Apache 2.0](LICENSE)

If a handoff went wrong, [tell us](https://github.com/tryu-ai/half-a-song/issues) which button you tried and what you saw. Issues are public. Please leave out your friend's details, private messages and song links.

All artwork and sounds are drawn and synthesized by the code. No samples, fonts or external libraries need to download when you open the page.
