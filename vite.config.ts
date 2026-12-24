import react from "@vitejs/plugin-react";
import type { Connect, Plugin } from "vite";
import { defineConfig } from "vitest/config";
import { GET } from "./api/latest.js";
import { offline } from "./pwa/plugin.ts";
import vercel from "./vercel.json" with { type: "json" };

/** Serves api/latest.js in `vite dev` and `vite preview` the way Vercel does in production. */
function localApi(): Plugin {
  const handler: Connect.NextHandleFunction = async (request, response) => {
    const result = await GET(new Request(`http://localhost${request.originalUrl ?? "/"}`));
    response.statusCode = result.status;
    result.headers.forEach((value, name) => response.setHeader(name, value));
    response.end(await result.text());
  };
  return {
    name: "local-api",
    configureServer: (server) => void server.middlewares.use("/api/latest", handler),
    configurePreviewServer: (server) => void server.middlewares.use("/api/latest", handler),
  };
}

export default defineConfig({
  plugins: [react(), offline(), localApi()],
  test: { dir: "tests" },
  // The security rules of the deployed app, so the browser tests run under them too.
  preview: { headers: Object.fromEntries(vercel.headers[0]!.headers.map(({ key, value }) => [key, value])) },
});
