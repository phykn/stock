// Cuts Wanted Sans (SIL Open Font License 1.1) down to the characters this app shows.
//   node scripts/make-font.mjs path/to/WantedSansVariable.ttf
// The font comes from `npm pack wanted-sans`; the cutting is done by fonttools through uvx.
// tests/font.test.ts fails when the screens use a character the saved font lacks.
import { execFileSync } from "node:child_process";
import { writeFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { usedCharacters } from "./used-characters.mjs";

const [source] = process.argv.slice(2);
if (!source) throw new Error("usage: node scripts/make-font.mjs path/to/WantedSansVariable.ttf");
const output = fileURLToPath(new URL("../src/assets/WantedSans.woff2", import.meta.url));
const list = fileURLToPath(new URL("../src/assets/characters.txt", import.meta.url));
const characters = usedCharacters();
writeFileSync(list, characters);
execFileSync(
  "uvx",
  ["-q", "--from", "fonttools[woff]", "pyftsubset", source, `--text=${characters}`, `--output-file=${output}`, "--flavor=woff2", "--layout-features=kern,tnum,pnum,calt,ccmp,liga"],
  { stdio: "inherit" },
);
console.log(`${characters.length} characters saved to ${output}`);
