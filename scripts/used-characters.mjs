import { readdirSync, readFileSync } from "node:fs";

/** Every character that can reach the screen, sorted: whatever the sources contain, plus digits, letters and signs. */
export function usedCharacters() {
  const found = new Set(" 0123456789ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz.,:;!?%&+−-–~'\"()[]/@#=<>*…·‘’“”→×");
  const root = new URL("../", import.meta.url);
  const files = readdirSync(new URL("src/", root), { recursive: true, encoding: "utf8" })
    .filter((name) => /\.tsx?$/.test(name))
    .map((name) => `src/${name}`);
  for (const file of [...files, "index.html"]) {
    for (const character of readFileSync(new URL(file, root), "utf8")) if (character > "~") found.add(character);
  }
  return [...found].sort().join("");
}
