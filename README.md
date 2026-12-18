# Resourcefulness dashboard

A responsive public briefing dashboard with a retained illustrative preview.

**First dated snapshot: 18 December 2026, published manually. Unattended publication has not yet been verified.**

## Included

- Six views: Today, Ready to review, Companies, Paid work, Direction, and Contributions and sources.
- Original LinkedIn and Facebook drafts using explicitly illustrative campaign figures.
- An original comparison chart with in-page PNG and SVG export controls.
- Clearly fictional company and contract cards, with placeholder outreach copy.
- Local navigation, filtering, search, copy and review controls.
- Safe rendering of a dated, public `daily.json` snapshot across all six views.
- Separate publication, freshness, source coverage and assistant contribution status.

The supplied files contain no credentials, private messages, customer records, private workspace links or source article bodies. The page requests its own `daily.json` once on opening and may load same-origin images explicitly supplied in that snapshot. It does not poll, call external research services or send user input. It has no external dependencies. Review controls affect this page only. They do not send messages, publish social posts or update another system.

## Data and publishing

Until a valid published snapshot is supplied, the page shows clearly labelled examples. Those examples are not a live lead list, contract feed or daily intelligence report. The example strategy section does not establish demand or endorse a new service. Published snapshots are dated saved reports, not live feeds.

Daily research and publishing automation remain separate. Follow `PUBLISHING.md` for the JSON contract and release checks. Publish only material approved for public display. Never put service credentials, private research or account tokens in this repository or its client-side code.

Serve `index.html`, `daily.js` and `daily.json` from the same directory. `.nojekyll` disables Jekyll processing on GitHub Pages. Clipboard and download permissions can vary by browser or embedded viewer. PNG export uses the browser's canvas support; SVG export is also available. Invalid, unavailable or awaiting-publication snapshots leave the illustrative example mode visible.
