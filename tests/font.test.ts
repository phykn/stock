import { readFileSync } from "node:fs";
import { expect, it } from "vitest";
import { usedCharacters } from "../scripts/used-characters.mjs";

it("has every character the screens use in the saved font", () => {
  const saved = new Set(readFileSync(new URL("../src/assets/characters.txt", import.meta.url), "utf8"));
  const missing = [...usedCharacters()].filter((character) => !saved.has(character));
  expect(missing, "run scripts/make-font.mjs again").toEqual([]);
});
