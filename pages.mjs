import { mkdirSync, writeFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { pack } from "./build.mjs";

// Only the hosted edition has preview metadata. Exported HTML gets the plain
// prefix from pack(), even when the sender opens a tracking or referral URL.
export function hosted(owner = "tryu-ai", repo = "half-a-song") {
  for (const key of [owner, repo]) {
    if (!/^[a-z0-9-]+$/i.test(key)) throw new TypeError("Invalid GitHub path");
  }
  const image = "https://" + owner + ".github.io/" + repo + "/duet.jpg";
  const about =
    "Light eight windows. Let a friend answer in blue. 我点了橘灯，蓝灯留给你。";
  const meta = [
    ["name", "description", about],
    ["name", "source-code", "https://github.com/" + owner + "/" + repo],
    ["name", "twitter:card", "summary_large_image"],
    ["property", "og:type", "website"],
    ["property", "og:title", "Half a Song for You · 留半首给你"],
    ["property", "og:description", about],
    ["property", "og:image", image],
    ["property", "og:image:width", "1200"],
    ["property", "og:image:height", "630"],
    [
      "property",
      "og:image:alt",
      "Amber and blue windows, two cats and the last train at dusk.",
    ],
  ]
    .map(
      ([key, name, value]) =>
        `<meta ` + key + `="` + name + `" content="` + value + `">`,
    )
    .join("\n");
  return pack().replace("</head>", meta + "</head>");
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const dir = new URL("./docs/", import.meta.url);
  mkdirSync(dir, { recursive: true });
  writeFileSync(new URL(".nojekyll", dir), "");
  writeFileSync(new URL("index.html", dir), hosted(...process.argv.slice(2)));
}
