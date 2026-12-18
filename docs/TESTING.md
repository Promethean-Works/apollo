| Browser (screenshot) | each UI page and each required state (loaded / empty / error / loaded-with-data) | `browser.open` + `tab.waitFor*` + `tab.screenshot`, image read back via `read <path>?q=<question>` | dev server on `PORT` (default 4851) |
## 3b. Browser (screenshot) verification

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
console.log(shot);
await tab.close({ name: "apollo-<page>" });
```

- Reach each state explicitly with `waitFor*` (never fixed sleeps), then screenshot. Read the image back with `read(shot + "?q=<question>")` to confirm content.
- `app: "relay"` borrows the user's own Chrome; `persist: true` leaves the tab open for the user after the session.
- `tab.screenshot({ selector: "…" })` captures one region; `fullPage: true` the whole page.
- See `docs/DEVELOPMENT.md` §6b and §workflow step 5; this is part of the definition of done for UI changes.