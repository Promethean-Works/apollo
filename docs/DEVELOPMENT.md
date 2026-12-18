5. If the change touches the UI, open the affected page in a real browser tab against the dev server (`npm run dev`, `http://127.0.0.1:4851`) and screenshot each state that must be correct (loaded, empty, error, loaded-with-data). Verify with `tab.waitForText`/`waitForUrl` then `tab.screenshot`, and read the saved image back with `read <path>?q=<question>` to confirm what the page shows.
6. Update `CHANGELOG.md` and `docs/AGENT_HANDOFF.md`.
7. Commit messages: imperative summary line, body explaining why.
- UI changes verified in a real browser tab: each affected page loads, each required state (loaded / empty / error / loaded-with-data) is reached via `waitFor*` and captured with `tab.screenshot`, and the image is read back to confirm content.
- No claim in docs or UI that is not backed by a test, a recorded run, or a screenshot.
## 6b. Browser (screenshot) verification for UI changes

```js
const tab = await browser.open({
  name: "apollo-<page>",
  url: "http://127.0.0.1:4851/<page>",
  headed: true,
  viewport: { width: 1280, height: 800 },
});
await tab.waitForUrl("<page>");
await tab.waitForText("<expected text>");
const shot = await tab.screenshot({ fullPage: true, silent: true });
console.log(shot);          // local image path
// read it back: read(shot + "?q=<what to confirm>")
await tab.close({ name: "apollo-<page>" });
```

- Dev server port: `PORT` env (default `4851`); a stale `next dev` may already be running — check `.next/dev/logs/next-development.log` or `curl http://127.0.0.1:4851/library`.
- `app: "relay"` borrows the user's own Chrome; `persist: true` leaves the tab open for the user after the session.
- `tab.screenshot({ selector: "…" })` captures one region; `fullPage: true` the whole page.
