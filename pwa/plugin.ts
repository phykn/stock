import { createHash } from "node:crypto";
import { readdirSync, readFileSync } from "node:fs";
import { join, relative } from "node:path";
import type { Plugin } from "vite";

/** Only seen by the apps in which a link to this one is shared. */
const LINK_PREVIEW = "preview.png";

/** Emits sw.js with the list of every file the app needs, versioned by their contents. */
export function offline(): Plugin {
  let publicDir = "";
  return {
    name: "offline",
    apply: "build",
    configResolved(config) {
      publicDir = config.publicDir;
    },
    generateBundle: {
      // After Vite has written index.html, so a change in there makes a new version too.
      order: "post",
      handler(_options, bundle) {
        const hash = createHash("sha256");
        const files = ["./"];
        for (const [name, output] of Object.entries(bundle).sort(([a], [b]) => a.localeCompare(b))) {
          hash.update(name).update(output.type === "chunk" ? output.code : output.source);
          if (name !== "index.html") files.push(`./${name}`);
        }
        for (const entry of readdirSync(publicDir, { recursive: true, withFileTypes: true })) {
          if (!entry.isFile() || entry.name.startsWith(".") || entry.name === LINK_PREVIEW) continue;
          const path = join(entry.parentPath, entry.name);
          const name = relative(publicDir, path);
          hash.update(name).update(readFileSync(path));
          files.push(`./${name}`);
        }
        const source = readFileSync(new URL("./sw.js", import.meta.url), "utf8")
          .replace("__VERSION__", hash.digest("hex").slice(0, 12))
          .replace('"__FILES__"', JSON.stringify(JSON.stringify(files)));
        this.emitFile({ type: "asset", fileName: "sw.js", source });
      },
    },
  };
}
