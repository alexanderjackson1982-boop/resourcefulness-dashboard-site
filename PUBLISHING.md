# Publishing a dated Resourcefulness briefing

The dashboard loads `daily.json` from its own site once when the page opens. It does not run research, contact assistants, schedule updates or publish social posts. A new file must be committed and deployed before readers can see it. Refresh the page after deployment.

The initial published snapshot covers 18 December 2026 and was prepared manually. Future snapshots must preserve their actual publication method and source coverage. This site is a saved briefing, not a continuously updating live feed.

## Publication contract, version 1

All data in this repository and its Pages site is public. Include only material approved for public publication. Keep credentials, tokens, private messages, customer records, private group content and subscription article bodies out of the file. Paraphrase relevant evidence and link to its source. Do not claim a channel was checked if it was inaccessible.

Required metadata for a published snapshot:

```json
{
  "schema_version": 1,
  "status": "published",
  "briefing_date": "2026-12-18",
  "published_at": "2026-12-18T16:00:00Z",
  "timezone": "Europe/London",
  "publication": {
    "method": "manual",
    "scheduled_run_verified_at": null
  },
  "summary": "A short editorial summary based on the supplied evidence.",
  "priorities": [],
  "social": [],
  "prospects": [],
  "opportunities": [],
  "direction": [],
  "contributors": [],
  "coverage": [],
  "sources": []
}
```

The timestamps above are format examples, not evidence of a publication. Set `published_at` to the actual release timestamp. `briefing_date` is the date the report covers, not the most recent deployment date. Dates use `YYYY-MM-DD`. Timestamps use ISO 8601 with seconds and a time zone, for example `2026-12-18T08:30:00Z` or `2027-07-01T08:30:00+01:00`.

`status` accepts `awaiting_publication` or `published`. `publication.method` accepts `manual` or `scheduled`. Leave `scheduled_run_verified_at` null until an actual unattended run and its deployed result have been checked. A manual upload does not establish scheduled reliability. The page labels publication method and the recorded verification separately. Freshness is calculated from `briefing_date` using the reader's clock in Europe/London, checked each minute and when the tab becomes visible. These checks update labels only; they do not reload the data or rebuild cards. Publication timestamps more than five minutes ahead of the reader's clock are rejected. Scheduled verification cannot be later than `published_at`.

## Records

Each collection is an array. An empty or missing collection produces an honest empty state. Strings are plain text, not HTML or Markdown. Use complete evidence and useful next actions rather than a daily quantity target.

| Collection | Fields for each record |
| --- | --- |
| `priorities` | `title`, `why`, `next_action`, `source_ids` |
| `social` | `title`, `platform`, `draft`, `audience`, `purpose`, `review_status`, `source_ids`, optional `asset` |
| `prospects` | `name`, `location`, `signal`, `fit`, `qualification`, `next_action`, `outreach_draft`, `source_ids` |
| `opportunities` | `title`, `organisation`, `scope`, `rate`, `deadline`, `fit`, `next_action`, `response_draft`, `source_ids` |
| `direction` | `title`, `hypothesis`, `evidence`, `counterargument`, `next_test`, `source_ids` |
| `contributors` | `name`, `role`, `status`, `submitted_at`, `contribution`, `note`, `provenance`, `source_ids` |
| `coverage` | `name`, `status`, `checked_at`, `note` |
| `sources` | `id`, `title`, `url`, `published_date`, `checked_at` |

`title` is required for priorities, social, opportunities and direction. `name` is required for prospects, contributors and coverage. Each source needs a unique `id`. A complete or stale contributor entry also needs a valid `submitted_at` timestamp and a nonempty `contribution`; otherwise it is downgraded to unverified. Connection history does not establish a fresh contribution. For SCOUT via Grok Bot, the underlying model remains unverified unless separately evidenced.

Contributor `status` accepts `complete`, `not_received`, `stale` or `unverified`. Use `complete` only for an actual dated submission in scope. `stale` records an earlier submission, with its original date. `not_received` and `unverified` display status and `note` as an editor's note, without attributing contribution text to the assistant. Unknown statuses become unverified. Do not present an editor's assessment as Claude's or another assistant's response.

Use these exact canonical contributor names: `ChatGPT Work`, `Claude`, and `SCOUT via Grok Bot`. The dashboard always shows this expected roster. An omitted name receives an explicit `not_received` status and a clearly labelled editor note, with no invented contribution. Additional named contributors are permitted. Names are case-sensitive after trimming outer whitespace. Use one record per name; duplicate names retain the first record and raise a data warning.

A `complete` contributor is downgraded to `stale` when its London submission date precedes `briefing_date`. A submission timestamp after `published_at` is downgraded to `unverified`, and its contribution is not attributed. The supplied provenance and editor note are preserved, with a validation explanation added separately to the note.

Contributor `provenance` is an optional object with `source`, `url` and `note`. Preserve the actual origin and submission details. Use public-safe evidence only. If a private source cannot be linked publicly, describe the verified origin accurately without exposing private content or suggesting an independent public verification. The provenance note remains separate from the contribution.

`source_ids` is an array of source IDs, for example `["source-1"]`. Unknown IDs and absent references are shown as evidence gaps. An optional plain-text `evidence_note` can explain an original hypothetical example with no external source; it does not establish factual verification. `published_date` is the source's publication date, when known. `checked_at` is the actual review timestamp. Unknown optional dates may be null. A source URL alone does not prove its contents were read.

Enums:

- `social.review_status`: `draft` or `approved`. Approved means approval recorded by the publisher, not automatic posting. Use `draft` unless approval has occurred.
- `prospects.qualification`: `candidate`, `qualified` or `needs_review`. Use `qualified` only when the evidence, business fit and suitable reason for contact have been checked. A public signal alone does not establish buying need.
- `coverage.status`: `checked`, `partial`, `unavailable` or `not_checked`. Explain limits in `note`, including headline-only access or a missing group review.

An optional social asset has this shape:

```json
{
  "url": "assets/original-chart.png",
  "alt_text": "An accurate description of the supplied image.",
  "note": "Original chart. Explain any illustrative figures and their source."
}
```

Upload the asset in the same release. Safe same-origin relative paths such as `campaign_comparison_illustrative_1200.png` or `assets/original-chart.png` are supported. Same-origin PNG, JPEG and WebP images can display inline. Other valid HTTP or HTTPS URLs appear as links. Protocol-relative remote URLs, embedded credentials and non-HTTP schemes such as `data:`, `javascript:` and `file:` are rejected. There is no remote image proxy. Original SVG/PNG exports for the fictional reference pack remain separate from current briefing content.

## Safe release procedure

1. Gather and reconcile the dated evidence and actual assistant contributions. Record inaccessible sources and missing contributions honestly.
2. Review all content for public publication and verify source links. Keep draft outreach and social content clearly labelled.
3. Write a complete replacement `daily.json`. Check JSON syntax, metadata, source references and any new asset paths before committing.
4. Commit the file and any assets together. Preserve `index.html`, `daily.js`, `.nojekyll` and the illustrative reference pack.
5. After Pages deployment, open the site, confirm the briefing date, publication method, all six views and source coverage. Test one draft copy and any new asset link.
6. Only after an actual unattended publication succeeds, record its verification timestamp in a later release. Keep failure reporting independent of the public dashboard.

Invalid or missing snapshots leave example mode visible. Malformed entries are omitted with a warning. Arrays are capped at 100 entries and the payload at 1 MB. Text uses `textContent` or textarea `value`; JSON cannot inject HTML. Links permit HTTP/HTTPS only and reject embedded credentials. No user input is transmitted by the dashboard.
