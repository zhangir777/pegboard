# Pegboard

A tool library you can use with your hands or by asking. The wall shows which tools are free on your dates. An assistant on the page can read the wall, find dates that work, fill your tray and ask you to reserve.

Built for the Cognizant Open Agentic Web Challenge (Devpost, 2026). It is a demo: there is no real desk, nothing is saved, and reloading the page hangs every tool back.

## Try it

Open https://zhangirakhmetov.me/pegboard/, or run it on your computer. There is nothing to install or build.

```
npx serve .
```

The page works without the assistant. To talk to it, open **AI model settings** under "Ask Pegboard" and connect a provider with your own key. Then try:

- "I need to patch a hole in drywall next week. What do I need?"
- "Find four days when the drill and the spirit level are both free."
- "Put them in my tray and reserve them."

When you finish on a shared computer, delete the saved setup in the settings, then close the tab.

## What the assistant can and cannot do

| Action | Effect |
| --- | --- |
| `get_tool_wall`, `get_job_guide`, `find_dates` | Reads only |
| `set_dates`, `add_to_tray`, `remove_from_tray` | Changes your tray. You can undo it, so it runs when you ask, without a dialog |
| `reserve_tray` | Cannot be undone. The page opens a dialog and waits for you |

- The buttons and the assistant call the same functions, so they obey the same rules: three tools, seven days, open Tuesday to Saturday, up to 30 days ahead.
- Tools that can hurt you have a safety note. Only a person can tick "I have read this". The assistant has no action for it and is refused until you do.
- Every refusal says what is wrong and which field to fix, so the assistant can recover instead of guessing.

## For other agents

- Manifest: [`agent-manifest.json`](agent-manifest.json)
- Agent network: [`pegboard.network.json`](pegboard.network.json), generated from [`pegboard.hocon`](pegboard.hocon)
- Bridge for other sites: `bridge/action-bridge.html`. It shares only the three reads. Other sites cannot touch a tray or reserve.

## Privacy

Your messages and the page's data (dates, tray, wall) go to the model provider you choose. Your key is kept in your browser and goes only to that provider. The site has no server, no analytics and asks for no personal details.

## Files

| Path | What it is |
| --- | --- |
| `index.html`, `styles.css`, `fonts/` | The page |
| `js/data.js`, `js/rules.js`, `js/clock.js`, `js/page.js` | Tools, loan rules, dates, page behaviour |
| `site-actions.js`, `site.js` | The actions offered to the assistant, and the setup that connects them |
| `bridge/` | Read-only access for other sites |
| `agent-manifest.json`, `agent-mcp.json`, `.well-known/`, `links.json` | Files that agents look for |
| `runtime/` | Reference runtime, copied unchanged from [cognizant-ai-labs/agentic-web](https://github.com/cognizant-ai-labs/agentic-web) (Apache-2.0) |
| `tests/` | Tests |

## Tests

```
node --test "tests/*.test.mjs"
```

They need Node 22 and no packages. They cover the loan rules, the page, the assistant's actions and the bridge. The assistant tests use a scripted model, so they do not show how well a real model plans.

## Limits

- Stock, loans and prices are invented.
- GitHub Pages cannot send a `Content-Security-Policy` header, which the runtime recommends for `sandbox-worker.js`. Pegboard has no coded tools, so nothing runs there.

## License

MIT for this site. `runtime/` is Apache-2.0. The Barlow fonts are under the SIL Open Font License.
