# 뭘 모을까?

Phone app (installable web app, Korean only) that shows what happened to people who bought US ETFs with the same amount of won over and over. React, TypeScript, Vite; no server storage. README.md explains the calculation and the folders.

- If `docs/horizon/PLAN.md` exists, a session continuing the build uses the build skill to do its first unchecked task.
- Check with `npm run lint && npm run build && npm test && npm run e2e`.
- `src/market/` is pure calculation and knows nothing about screens. `feed/` is plain JavaScript because the script, the server function and the app all load it.
- Words on screen: short, 해요체, no finance jargon, nothing that reads as advice to buy. Gain is red, loss is blue, and colour is never the only sign.
- After adding a character no screen used before, `tests/font.test.ts` fails: run `scripts/make-font.mjs` again (see README).
- `vercel.json` holds a strict Content-Security-Policy, also used by `vite preview`: no inline scripts or styles, no other hosts.
- An iPhone's home-screen app starts empty and gets settings only through its address (`src/app/install.ts`). Do not link the manifest on Apple phones.
