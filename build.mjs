import { readFileSync, writeFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
const root = new URL("./", import.meta.url);
const read = (name) =>
  readFileSync(new URL("src/" + name, root), "utf8").trim();
const prefix =
  '<!doctype html><html lang="zh-CN"><head><meta charset="UTF-8"><meta name="viewport" content="width=device-width,initial-scale=1"><meta name="referrer" content="no-referrer"><meta name="theme-color" content="#161831"><meta http-equiv="Content-Security-Policy" content="default-src \'none\'; style-src \'unsafe-inline\'; script-src \'unsafe-inline\'; img-src data: blob:; connect-src \'none\'; object-src \'none\'; base-uri \'none\'; form-action \'none\'"><title>留半首给你 · Half a Song for You</title><link rel="icon" href="data:,"></head><body><noscript>请启用 JavaScript。 Please enable JavaScript.</noscript><script>';
const tail = "</script></body></html>\n";

function runSource() {
  const src = ["score", "tines", "town", "paper", "desk"]
    .map((name) => {
      return read(name + ".mjs")
        .replace(/^import\s+\{[^}]+\}\s+from\s+["']\.\/[a-z]+\.mjs["'];/gm, "")
        .replace(/^export /gm, "");
    })
    .join("\n");
  const parts = [
    ["PREFIX", prefix],
    ["STYLE", read("night.css")],
    ["MARKUP", read("page.html")],
  ]
    .map(([key, v]) => "const " + key + "=" + JSON.stringify(v) + ";")
    .join("\n");
  const main =
    'function lightWindow(seedCode,firstLanguage){\n"use strict";\n' +
    parts +
    "\n" +
    src +
    "\nboot();\n}";
  if (/<\/script/i.test(main)) throw Error("Unclosed script");
  return main;
}
export function pack(code = "", lang = "zh") {
  if (!["en", "zh"].includes(lang) || !/^[0-9-]{0,24}$/.test(code))
    throw Error("Invalid seed");
  return (
    prefix +
    "(" +
    runSource() +
    ")(" +
    JSON.stringify(code) +
    "," +
    JSON.stringify(lang) +
    ")" +
    tail
  );
}
if (process.argv[1] === fileURLToPath(import.meta.url)) {
  writeFileSync(new URL("index.html", root), pack());
}
