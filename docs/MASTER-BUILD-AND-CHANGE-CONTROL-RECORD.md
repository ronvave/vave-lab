# Master Build and Change-Control Record

## 2026-10-12 — Fiji B4 blocked discipline formula recovery

Rendered the owner-provided live demo after JavaScript/data hydration. B4 is
the Graduate research disciplines table (publication geography was moved to
B5 on 2026-09-22). It showed only #REF! and Economics, counting 2 of 372
completed-degree scholars. Native CellData identifies the source failure:
Graduate Degrees!F5's ARRAYFORMULA cannot expand because F592 contains a
literal Economics value in the newly reconciled DEG-NZR-20261012-0226 row.
The exporter accepted the formula error as a discipline and excluded the
blank spill results. No layout/CSS change could restore those records.

Fiji's B4 exporter now preserves recorded canonical categories and recovers
missing/error/noncanonical entries from Field / Discipline and Broad discipline,
with the exact classification order of the existing F5 formula. Unknowns remain
blank. Raw columns are used only for this summary, never added to the public
degree allowlist. Counting still uses distinct Scholar IDs before degree display
deduplication and retains the existing Part-iTaukei exclusions. Other-country
classification is unchanged. The source worksheet and every recorded degree,
publication and geotag are untouched. Only shortDisciplines was replaced inside
the encrypted aggregates payload; every other decrypted aggregate property was
compared and remains identical. The UI caption describes this recovery and its
unclassified exclusions; refreshed its script cache hash.

Current source reconciliation: eight categories; 369 classified of 372 completed
degree scholars, 195 male / 174 female, 342 completed Master's of 346, 134
completed PhD. Counts are computed, not UI constants. Browser-tested both B4
views at desktop width and B5 region (Asia), country (Fiji), authorship (iTaukei
led), fullscreen, reset and B4 independence. Python source-rule/spill regression,
Fiji B4 DOM tests, dashboard integrity, both publication eligibility suites and
both card/mobility preservation suites pass. Fiji preservation: 67 photos,
83 saved summaries and 152 complete mobility rows / 80 universities. Corrected
the work-country test's CRLF extraction on Windows; no production work-country
code changed. Deployment and live verification follow this release.

## 2026-10-03 — Vanuatu full Tonga-template correction

Replaced the compact Vanuatu dashboard and Admin with the full Tongan panel
layout and owner editor. Province boundaries and inputs use the six Vanuatu
provinces, independently recorded islands, and the existing area-council registry.
The preview is fictional and read-only; no Tonga data, credentials or submission
endpoints are reused. The native Vanuatu Admin template now embeds the same
full editor. Actual snapshot and owner deployment remain unconfigured.
Export/model/backend/DOM/asset checks and Tonga/iTaukei preservation checks
passed locally. Live static-page checks follow publication; no live backend
claim is made. See `VANUATU-BUILD-STATUS.md` for activation requirements.

## 2026-09-30 — Tonga direct scholar page regional initiative wording

Replaced the shared About sentence with Ron’s supplied wording identifying
Fiji, Solomon Islands, and Vanuatu as sister scholarly database projects.
The CPIS hyperlink is preserved. All Tongan direct scholar/publication links
use this shared portal template. Refreshed its dashboard asset cache hash.
JavaScript syntax, iTaukei card/mobility preservation, and Tonga card/mobility
preservation checks passed. Live publication verification follows deployment;
no visual deployment claim is made in this record.

## 2026-09-24 — Tonga B4 graduate research disciplines

Added Fiji-style Gender/Degree discipline table, using Tonga Master aggregates,
confirmed Scholar-ID unions and Tangata/Fefine mapping. Export now retains
Short Discipline and calculates the aggregate before degree display deduplication.
The live Graduate Degrees sheet lacked this field; added AA4 without disturbing
existing columns (Z contains unheaded evidence notes). No classifications were
invented. The current live roster has 234 completed-degree scholars, 174 with a
completed Master's, and zero classified scholars; B4 explicitly displays that
coverage gap rather than manufactured discipline counts. Thirteen completed-degree
IDs absent from the core roster are excluded from this standalone reconciliation.

Moved the research-location map to visible B5, retaining its existing internal
map IDs and old panel-nav-b4 bookmark. The menu targets the new B4 independently.
Added source aggregation and UI regression tests for gender mapping, duplicate
records, union totals, orphan IDs, missing data, independent filters and hydration.
Tonga preservation tests pass (14 photos, 13 summaries, 86 pathways); iTaukei
preservation tests pass (59 photos, 77 summaries, 151 pathways). Shared Fiji
aggregation and styling remain unchanged. Publishing through the established
Pages and Tonga snapshot workflows; deployment verification follows publication.


## 2026-09-24 — Tonga card Island Division and paternal clan

Card banners, Panel F division counts and division filtering now use the explicit
paternal Island Division, independently of District. Adapter division fields no
longer infer values from District or maternal geography. Village labels use
`Village vlg (Clan)` and tolerate equivalent apostrophe characters in clan
counts/filtering while preserving the supplied clan order. Empty villages retain
the existing placeholder. Refreshed dashboard and Admin asset hashes.

Verified the current encrypted export for TNG-S0002 contains Tongatapu and
Haʻa Lātūhifo. The new card-geography regression exercises that actual record,
blank District, maternal privacy, clan counts and filters, and the placeholder.
Tonga and iTaukei card/mobility preservation tests passed (Tonga: 14 photos,
13 summaries; iTaukei: 56 photos, 76 summaries). JavaScript syntax passed.


## 2026-09-21 — Tonga scholar update review notice

Updated the yellow Update info notice in the Tonga scholar portal and the
dashboard's fallback modal with the requested reviewer names, Professor Tēvita
Kaʻili and Associate Professor ‘Inoke Hafoka, and wording allowing friends,
family, students and colleagues to submit updates on a scholar's behalf.
Retained the bold Please read label and refreshed the portal script cache hash.
JavaScript syntax validation and `node tests/itaukei-card-mobility.test.cjs`
passed (55 saved photos, 75 research summaries, 151 mobility rows).
Tonga card/mobility checks also passed (14 photos, 13 saved summaries,
86 scholars and pathways). Publishing through the validated GitHub Pages
workflow; live delivery is checked after deployment.

## 2026-09-21 — Solomon Islands Panel D milestone alignment

Right-anchored every line of the 1992 and 2001 annotations and constrained their
placement to the left of their year markers. The fallback also rejects connector
intersections with these annotation blocks. Both connectors remain attached to
their original year markers.

Verified in headless Chrome at 1440, 900, and 600 pixel viewport widths with local
encrypted snapshot data. Rendered geometry checks passed for right anchoring,
1992 text clearance from the 2001 connector, unchanged markers, unchanged
1972/1984 labels and connectors, and identical remaining chart SVG elements
(including bars and axes). Desktop and narrow screenshots visually inspected.
`node --check js/solomon-database-master.js` and
`node tests/itaukei-card-mobility.test.cjs` passed. No chart data or other panel
logic changed. Updated the dashboard script cache hash.

## 2026-09-22 — Solomon Islands scholar sharing and submission review

Authorized from the revised Solomon Islands implementation prompt. Baseline: 651bd6266b34bee04e11a504f3bced36f9c68c4c. Implemented separate public portal/direct route, stable Master token sync, changed-only profile form, private scholar/geography queues, verified Google Owner/Admin roles, resumable signed review plans, per-file outcomes, Owner photo merge/publish service, and country-checked public activation from Owner settings. Live Solomon headers were read on 2026-09-22 before mapping approval writes. Institution names resolve to canonical IDs; degree writes recheck stable Degree IDs. Geography writes use the actual 13-column Research Geography schema, preserve existing tags and record audit provenance.

Maternal columns removed from the public export allowlist and current public scholar snapshot; no maternal-to-paternal fallback in the transformer. Existing Master maternal values remain untouched. Removed the active email-only form. Country-specific runtime scripts, storage keys, endpoint configuration, schema and refresh route are Solomon-only. Other countries remain valid publication-geography choices.

Verified with isolated Apps Script spreadsheet fixtures and browser DOM tests: submission receipt/idempotency, current-value conflicts, enum and institution mapping, wrong country/token rejection, private maternal retention, exact degree writes, append-only geography deduplication, signed Google roles and expired/wrong-audience rejection, durable partial approvals, attachment outcomes, private journal tamper rejection, badge refresh and notes retention. Existing Solomon Admin schema regressions pass. These checks do not constitute a live Google deployment or a real approval.

Deployment requirement: follow docs/SOLOMON-SUBMISSIONS-ACTIVATION.md; the generated single-file backend is apps-script/deployed/solomon-submissions-v1.gs. Public config remains empty until the existing Solomon deployment is updated and the Owner activates it. No backend deployment, reviewer list or live end-to-end approval is claimed by this repository change.

The cache-bust and dashboard-integrity gates and the required iTaukei preservation regression pass. Pixel-level browser QA was unavailable because the Chromium download timed out; DOM integration tests ran against the real encrypted snapshot. Live owner/backend activation remains outstanding.

Live deployment verification: frontend published in f38039f969093062617e16ec82bbf10aa91bcdcc; GitHub submission tests, integrity, cache checks and Pages passed. Initial token sync safely rejected historical notes in an unnamed trailing Scholars column. Follow-up appends the token header after every occupied column and expands the grid only as needed, preserving the notes.

The corrected live refresh passed. Its service account is read-only, so the authorized connected spreadsheet account initialized 81 stable tokens in the new Scholars BG1:BG82 column on 2026-09-22. Readback verified every token and Scholar ID; occupied unnamed BF cells were preserved. Published map contains only those Master-confirmed tokens. Google Apps Script activation remains the sole owner-side deployment dependency.

## 2026-09-22 — Solomon Islands pre-launch introduction

Matched the shared Solomon Islands profile introduction to the Tonga pre-launch format: review badge, project background, highlighted Update info instruction, document guidance, privacy statement and reviewed-publication explanation. Named Professor Transform Aqorau and Associate Professor Tarcisius Kabutaulaka with the user-supplied profile links. Retained Indigenous Solomon Islands scope and submission-on-behalf guidance. Existing matching CSS supplies the typography and callout styling.

JavaScript syntax, cache hashes, dashboard integrity, Solomon submission/portal regression and required iTaukei card/mobility regression passed. This is an introduction-only change; no backend activation or live approval is claimed. Updated the portal script cache hash.

## 2026-09-22 — New iTaukei graduate discipline panel B4

Inserted a single Gender / Degree table after unchanged B3. Former B4 research
geography is now B5; there were no subsequent B-series panels. Its legacy map,
filter and embed identifiers remain unchanged, preserving existing handlers.
The new panel has the stable `graduate-disciplines` anchor. Other sections and
shared profile layouts are unchanged.

The Master transformer now exports `shortDisciplines` inside the existing
encrypted aggregates snapshot. It uses the actual Graduate Degrees Short
Discipline column, completion statuses beginning Completed, exact Master's /
PhD/Doctorate stages, and distinct Scholar ID sets before degree display
record deduplication. It preserves the existing Part-iTaukei exclusion list.
The existing two-hour refresh generates new categories, totals and matching
caption counts; the UI also rerenders on Master hydration without resetting
its Gender / Degree selection. Reload retrieves the latest published snapshot.

Reconciliation: the current worksheet tables include ITK-S0416 and ITK-S0418
in discipline totals although these IDs are on Part-iTaukei and absent from
Scholars. The sheet displays 370 overall but its genders sum to 368. Preserving
the dashboard's existing exclusions yields 368 overall (194 male, 174 female),
341 completed Master's and 133 completed PhD scholars with Short Discipline.
The eligible population before blank-discipline exclusion is 371 overall and
345 Master's scholars. Source captions' fixed included counts are therefore
not copied as constants. No source spreadsheet cells were changed. Seeded only
the new aggregate property from the live source; other aggregate fields remain
unchanged. No individual-level data is added to the summary payload.

Passed Python distinct-count fixtures, DOM checks for both views, dynamic
captions, retained selection, empty/error states and B1–B5 order; JavaScript
syntax; and existing iTaukei card/mobility and filter regression tests (56
photos, 76 research summaries, 151 pathways, 78 universities). Browser screenshot
validation could not run because the Chromium download returned an invalid
archive; no live visual verification is claimed. Deployment workflow evidence
is recorded after publication.

Release evidence: implementation commit ba55d0e5092841cfe9353d38db44f47df4416a7b.
Pages deployment 35769660706 completed successfully. Live HTTP checks confirm
new B4, renamed B5, and the content-hashed JS (3f64e45b) and CSS (50c7f719).
Automatic cache-bust commit 30747b6 corrected the initial asset version strings;
local hash verification passes against that published HTML. Master refresh
35769660772 succeeded and produced a99f082ac491a763bd7a8370259fae3e0ec5a476;
its decrypted aggregate independently confirms 368 total / 341 Master's /
133 PhD and denominators 371 / 345. The refresh-triggered Pages run follows
the existing deployment queue. Browser screenshots remain unverified.


## 2026-09-22 — B4 readability refinements

Added a short instruction beneath Graduate research disciplines explaining the
default Gender view and Degree toggle. The interpretation caption now shares
B5's db-panel__hint typography (0.9rem), retaining its italics. Applied subtle
transparent alternating white/teal row fills, with the olive Total column
preserved and lightly differentiated. Both toggle views use the same styles.
No data calculations or other panels changed. Refreshed the CSS content hash;
DOM toggle and existing card/mobility regression checks passed.

## 2026-09-22 — Floating dashboard panel navigation

Added a dashboard-only A–G pill bar after the visitor scrolls beyond the first
viewport. A–C expose the agreed short panel names; D–G jump directly to their
single destinations. The bar sits below the measured sticky site header,
highlights the visible panel group, and uses horizontal pill scrolling on
narrow screens. Dropdowns support keyboard focus, Escape and outside clicks.
A3 opens its disclosure before navigation. Jumps account for the fixed bar
and preserve the existing filter hash. Stable existing panel IDs are retained.
The bar is suppressed in shared/profile routes, embedded dashboards and
fullscreen charts. No data model or existing panel handler changed.

Passed DOM navigation checks covering visibility, destination mapping,
dropdown exclusivity/dismissal, keyboard operation, A3, direct links, filter
hash preservation and shared-profile isolation; JavaScript syntax and content
hash checks; and the existing iTaukei card/mobility regressions (56 photos,
76 insights, 151 pathways, 78 universities). Browser screenshot verification
is not claimed. Release is via the validated Pages workflow.

## 2026-09-22 — Attach navigation dropdowns to their pills

Corrected a containing-block mismatch: backdrop-filter on the floating bar
made its fixed dropdown relative to the bar, while the script supplied viewport
coordinates, adding the header offset twice. Dropdowns now use absolute
coordinates relative to the bar and sit four pixels below the selected pill.
Horizontal viewport clamping, scroll/resize repositioning, and all navigation
behaviour remain intact. Added a regression with a 76px header/bar offset and
verified the resulting 4px pill-to-dropdown gap. Updated content hashes.

## 2026-09-22 — Fiji scholar work-country classification

The Panel F work filter now admits only canonical country/territory names and
recognized aliases at its first level. Malformed country fields are resolved
from existing institution/location evidence; employer names remain available
in the country submenu. Both tree construction and row filtering use the same
resolver and institution list. Trailing parentheses/commas are stripped only
when their contents are a recognized country, preserving employer acronyms.

Source scholar records, Admin content, styling and unrelated panel handlers
are unchanged. The script cache hash is refreshed. Executable synthetic
fixtures cover employers in the country column, aliases, Cuba, country-only
selection, institution selection, reset and record immutability. The required
card/mobility regression now also audits all current adapter profiles through
the actual Panel F filter code. GitHub Dashboard integrity and cache-hash checks passed for 992645a1.
The snapshot audit covers 474 profiles and identified all eight distinct
employer labels in the country column, plus five geographic variants. It
preserves 56 saved photos, 76 research summaries and 151 mobility pathways.
The follow-up covers every audited employer (including Tetra Tech's recorded
Indo-Pacific scope), and verified Fiji offices for Pacific Disability Forum
and UNDP. Pacific Blue Foundation has both Fiji and US offices, so its blank
country is left unresolved without guessing a scholar's workplace. No
deployment or browser visual check is claimed.
Local shell and Node tools could not start (runtime ownership missing).

Release evidence (2026-09-23 UTC): user authorized publication. PR #7 merged
as e262d0134b647637f79b24b55a2e64227468c04b. Validated Pages run
https://github.com/ronvave/vave-lab/actions/runs/35847108189 passed its
integrity, iTaukei and Tongan preservation checks and deployed successfully;
GitHub Pages reported success at 10:09:34 UTC. The published script reference
uses content hash ab699240. Full-profile/filter and cache validation also
passed for final implementation 1e53513. Direct live HTTP retrieval and the
browser tool were unavailable in this session, so visual verification is not
claimed. Deployment success is confirmed by GitHub Pages.

## 2026-09-23 — Canonical universities in the Fiji work submenu

The work filter's right-hand menu now includes recognized universities only.
A work-specific registry canonicalizes department/college suffixes, aliases,
and mixed affiliations. USP College of Agriculture and USP group under
University of the South Pacific; UNSW Sydney groups under University of New
South Wales. Lancashire's old name maps to its current name, supported by
https://www.officeforstudents.org.uk/for-providers/registering-with-the-ofs/university-title/decisions/.
Standalone colleges, NGOs, employers and job titles are omitted from the
university submenu. Excelsia is a University College, not a university
(https://www.teqsa.gov.au/about-us/news-and-events/latest-news/teqsa-registers-excelsia-college-university-college).

Country-only filtering continues to include all scholars working there.
Country badges count distinct canonical universities; selecting one uses the
same canonical membership for scholar counts and linked publications. Original
profile fields and styling are untouched. Renamed the pill Countries /
Universities of work and refreshed its script hash.

Audited all current workplace labels via the existing encrypted adapter
snapshot. Added regression cases for subunits, aliases, non-universities,
multiple university affiliations, deduplication, selection of all three USP
variants, reset and record immutability. Synthetic execution and JavaScript
syntax pass. Full snapshot and preservation checks run in the PR and deployment
workflows. Local execution/browser tools remain unavailable; no visual QA is
claimed. Deployment evidence follows after release.

Release evidence: PR #8 merged as 836ee626b3e1d967c3d0432e4ea005ad6348e792.
GitHub Pages run https://github.com/ronvave/vave-lab/actions/runs/35848360039
completed validation and deployment successfully. Final script hash:
fd00b7ee. All 474 adapter profiles passed country/university filtering,
canonical membership, deduplication, reset and immutability checks. Existing
preservation checks passed with 56 photos, 76 summaries and 151 mobility rows.
No browser visual verification is claimed.


## 2026-09-24 — Tonga graduate-discipline mapping and refresh reruns

Mapped 345 Graduate Degrees records in the Tonga Master Sheet to Fiji's eight short-discipline categories. The AA5 array formula uses Field / Discipline and Broad discipline, with twelve explicit degree-ID supplements from recorded qualifications/fields. Four unresolved or ambiguous degree records have review notes and remain blank. Reconciliation gives 231 classified core scholars out of 234 completed-degree scholars.

A refresh rerun checked out its original triggering commit and conflicted with newer encrypted snapshots. Checkout now explicitly uses main so reruns start with the current snapshot. Existing content-change detection and rebase safeguards remain in place.

Pre-publication preservation check passed: node tests/itaukei-card-mobility.test.cjs; 59 saved photos, 77 research summaries, and 151 mobility rows retained. No card implementation changed. Live publication verification follows the refresh; no browser visual verification is claimed.

## Tonga review V4 preparation 2026-09-26

Approved scope: faster review, approve-only bulk selection, canonical country
entry and collaborator access diagnosis. See `TONGA-REVIEW-V4-DEPLOY.md` for exact
changes, measured fixture timings, deployment order and deferred-journal rollback
constraint. No real submissions were approved/rejected during preparation.
Preservation tests pass: Fiji 59 photos, 77 summaries, 151 mobility rows;
Tonga 15 photos, 14 summaries, 86 scholar pathways. These are observed snapshot
counts, not hardcoded UI totals. Shared-profile submission fixtures preserve
photos, summaries and linked publications. Live Apps Script deployment and real
Google login verification were initially pending authenticated access.

Backend release: signed in as the Owner, verified the baseline source and existing
private access settings, and found the missing token verifier. Created a private
Master backup and deployed the complete V4 bundle as Apps Script Version 6 on
2026-09-26 UTC. The safe runtime diagnostic passed with verifier present and three
reviewers configured. Frontend publication and live login verification follow.

Frontend release: PR #21 merged as 767d1d5c61e68a5349f431428d23ee8f377d7a75;
Pages run 36232082658 passed and deployed. Live profile country fields and invalid
input warnings verified, with no submission sent. Backend public capabilities
report V4. Owner Google login remains blocked by missing external-request consent.
A runtime diagnostic identified UrlFetchApp permission failure. Automatic approval
review requires explicit Owner approval for script.external_request before the
Google consent helper can run. Original manifest restored; no permission granted.
Do not report collaborator login repaired until live verification passes.

Authorization follow-up: the Owner explicitly approved external requests and
completed Google consent on 2026-09-26 UTC. The diagnostic fetched two public
Google signing keys successfully. Live Google login now identifies the Owner and
loads both queues (0 scholar / 16 geography Pending). Invalid historical country
values are flagged and cannot be approved. No real submission decisions were made.
The existing Version 6 deployment works after consent; editor-only diagnostics are
saved for maintenance. Individual collaborator sessions and live revocation remain
untested; signed-token role/security fixtures pass.

## 2026-09-26 — Tonga direct-profile emphasis color

Set bold inline text and URL links on Tonga direct scholar pages to #804b03,
including profile content and update-dialog links. Scoped CSS preserves the main
dashboard, Admin panels, other countries, and all scholar data. Required
iTaukei preservation check passed (59 photos, 77 summaries, 151 mobility rows).

## 2026-09-26 — Tonga Master change log comparison table

Implemented the selected Option A as a read-only UI: HST date/time, friendly
reviewer names, scholar/publication context, meaningful change descriptions, and
Before/After. Original row, event reference, actor, worksheet, field, scope and
source remain available under Technical details. Search and reviewer/type filters
operate locally over the latest 100 loaded entries. One background queue read
resolves geography publication titles; it does not block the initial log display.

Historical shared-secret actions remain Owner / individual not recorded. Google
actor aliases are display-only exact email digests; they do not authorize users.
Review statuses are explicitly distinguished from data edits. Historical truncated
values and missing times remain labelled, never reconstructed from current data.
The Master Change Log records, backend, access controls and other tabs are unchanged.

Validation: change-log fixtures passed for identity fallback, status/data distinction,
HST formatting, missing/blank/truncated values, HTML escaping, asynchronous titles,
and filter state. Required preservation test passed: 59 saved photos, 77 research
summaries, 151 mobility rows. Live authenticated visual verification requires the
Owner panel login; no production log rows or submissions were modified in testing.

## Tonga preferred public names — 2026-09-26

Scholar Update info now prefills editable Given name(s) and Family name and previews the public name. Changes enter the existing reviewed submission flow. Approval writes only Preferred Given Names / Preferred Family Name; canonical Given Names, Family Name and Scholar Name are retained. Missing preferred columns are appended only during an authenticated, validated write under the existing lock, never during reads/dry runs. Repeated approvals remain idempotent. The public export substitutes approved names before sanitization and applies the public name to ID-linked degree, mobility and authorship display records. Publication citation author strings are not rewritten.

Validation: new JS fixtures passed for prefill/changed-only submission, canonical preservation, append-only columns, dry runs, retries, conflict and invalid-input handling. Python export fixtures passed for preferred names, unchanged defaults and unmodified canonical input. Existing Tonga submissions and review-v2 tests passed. Preservation checks: Fiji 59 photos, 77 summaries, 151 mobility rows; Tonga 15 photos, 14 summaries, 86 pathways. Full deployed backend source was compared against tracked source and patched without changing private Script Properties or deployment access.

## Tonga name-block order — 2026-09-26
Moved Name shown on your public profile immediately after Who is submitting this, before paternal/maternal geography. No field, approval or data behavior changes. Refreshed direct-profile iframe version and asset hash. Syntax and preferred-name fixtures passed; required preservation check passed (59 photos, 77 summaries, 151 mobility rows).

## 2026-09-26 — Tonga private attachment analysis

Added an authenticated, saved attachment review beside each scholar submission on both Owner and collaborator screens. BibTeX, RIS and EndNote text are parsed from original private Drive uploads; PDF CV text is extracted in the browser using pinned PDF.js 6.3.289. Parsing runs asynchronously while the tab stays open; each completed file is saved privately and reopening resumes without re-parsing it. No external AI/OCR service receives CV content. Scanned PDFs and unsupported formats remain explicit manual-review work.

Proposals show current/proposed values, source record or CV page, CV/bibliography cross-references, duplicate/uncertain statuses, editable metadata and author position, and unchecked approval controls. Selected approvals run in batches of five, validate current Master values, preserve canonical/preferred names, and never remove records absent from a CV. New publication/authorship IDs are deterministic and retries fill a missing link without creating duplicates. Existing formulas cannot be overwritten. Signed private analysis, revision checks, attachment fingerprints and role allowlists protect review state; final decisions identify the reviewer. Unresolved analysed proposals prevent completing their file review. CV history, awards, service and work-in-progress remain review evidence rather than automatically counted publications.

Verified with the real submitted bibliography (17 records parsed; original private file is excluded from git), parser/duplicate/ambiguous author fixtures, conflict and interrupted import retries, selected-only approval and DOM text safety. Existing Tonga v2/v4 review, authentication, preferred-name and required iTaukei preservation tests pass (59 photos, 77 research summaries, 151 mobility rows). No real scholar proposals were approved as part of feature verification.

Live verification: backend Version 8 and Pages PR #28 deployed successfully. Inoke’s 15-page CV and 17-record bibliography were analysed privately with zero Master approvals. The live result exposed capitalization-only noise and potential bibliography type downgrades; follow-up comparison now ignores formatting-only title changes, retains established publication types, flags replacements of non-empty metadata for attention, and offers a revision-safe Refresh comparison with Master action. This also strips clearly separate location columns from extracted CV institution lines. No submitted source values are silently accepted.

### 2026-09-26 — Attachment proposal selection default

At Ron’s request, actionable attachment proposals (including needs-attention items) now start checked in both Owner and collaborator review panels. Explicit unchecks survive redraws and comparison refreshes within the open panel. Existing, duplicate, approved and declined items are excluded. Approval remains an explicit action. Verified attachment UI selection behavior and the iTaukei card/mobility preservation test.

### 2026-09-26 — Collaborator continuity, submitted names and audit log

Google token expiry now opens inline reauthentication while preserving the review DOM, notes and selections; same-account renewal does not reload. Already-bound Google identities no longer acquire the approval write lock during every authorization check. Token signature/expiry, current roster, account binding and Owner-only write restrictions remain enforced. Collaborators gain read-only `readChangeLog` access and the existing readable log presentation.

Submitted values already matching Master are shown explicitly, including repeated preferred names. New name changes display the effective current name while retaining raw expected-current values for conflict detection. Text-only submissions already satisfied can be completed explicitly without rewriting Master values. Original canonical names are retained. Live queue inspection found Hopoate-Kinikini approved at 12:19 HST and subsequently resubmitted unchanged; the latest encrypted public snapshot already contains the preferred spelling.

Validation: auth concurrency/expiry/renewal, name comparisons and canonical preservation, selected review, read-only collaborator log, and iTaukei card/mobility preservation regressions. No live submissions approved as part of testing.

### 2026-09-26 — Tonga shared-profile topic pills

Comma-separated publication topic labels now render as separate pills on direct Tonga scholar profiles. Pills wrap within the publication text column and long individual labels wrap internally, keeping country controls unobstructed. Source metadata and dashboard filters are unchanged. Required iTaukei card/mobility preservation test passed.


## 2026-09-26 — Approved Tonga publication geography in dashboard summaries

Live Master audit: all 16 Approved geography submissions have corresponding verified Research Geography rows; both rejected suggestions remain excluded. The current exported snapshot contains the reviewed evidence, so no duplicate source rows or re-approval is necessary. B5 already consumes the verified country bridge. Fixed C2 Island Division counts and the Island Division summary cards to include explicit division-only approvals, count each publication once per division, and show how many have no district specified. Country-only/national Tonga evidence now enters the non-district category without inventing district assignments. Supplemental summary tables also use the evidence bridge instead of legacy Publications flags.

Validation: `tongan-approved-geography-panels.test.cjs` exercises real approved records through the adapter, B5 country collections, C2 national/division totals and summary cards, including multi-district deduplication. `itaukei-card-mobility.test.cjs` passes (59 saved photos, 77 summaries, 151 mobility rows, 78 universities). Approved data still appears after the successful scheduled Master refresh (every two hours) or Owner-triggered refresh.

### 2026-09-27 — Tonga direct-profile summary readability

Matched Fiji's direct-profile KPI typography (33px bold numbers, 15px labels,
112px cards, larger icons and dividers) in Tonga's shared-page summaries.
Added fuller Tonga-specific descriptions for Database overview and Tongan
scholarship, with 16px dark text. Counts and their populations are unchanged;
no completed-degree exclusion or fixed update date was invented. Responsive
cards switch to two columns and then one column. Updated asset and iframe
cache versions. JavaScript syntax, diff whitespace, and the required
itaukei-card-mobility regression test pass (59 photos, 77 summaries, 151
mobility rows / 78 universities). Live visual verification pending deployment.

### 2026-09-27 — Tonga dashboard publication topic pills

Panel G now renders comma, slash, semicolon, pipe and dash-separated discipline
lists as individual topic pills, matching the direct profile presentation.
Compound phrases containing “and” stay intact. Repeated display topics are
removed and each pill retains its original discipline filter key. Master data,
counts, profile enrichment and geography controls are unchanged.
Validation: actual renderer fixture confirms individual pills and click filtering;
JavaScript syntax and Tonga/iTaukei card-mobility preservation suites pass.
Dashboard asset hash refreshed. Authenticated live visual checks not claimed.

### 2026-09-27 — Distinct publication topics within conjunctions

Reviewed all 240 current discipline labels and added explicit display mappings
for 129 combined phrases. Gambling harm and Tongan studies, Pacific nursing
and Indigenous research methods, and similar distinct topics now get separate
pills on the dashboard and its shared-profile renderer. Shared modifiers are
expanded (Analytical chemistry; Organic chemistry); established compound fields
remain intact. Spaced list delimiters no longer break K–12 or Indigenous/Pacific.
Source values and original filter keys are preserved. Syntax, vocabulary fixtures,
and Tonga/iTaukei card-mobility checks pass. No authenticated visual pass claimed.

### 2026-09-27 — Fiji publication topic pills

Reviewed all 351 current discipline strings. Publication cards now separate
list-delimited fields and use 29 explicit editorial mappings for distinct
combined topics and shared modifiers (e.g. Indigenous education / Pacific
education, Electrical engineering / Electronics engineering). Established
compound fields and relational topics remain intact; parenthetical qualifiers
retain their punctuation. Repeated topics are suppressed per publication.
The original source discipline remains the click-filter key. This display-only
change uses the existing publication renderer, including shared profiles.
Validation: all current labels, actual rendered chips, deduplication, filter
callbacks, shared modifiers and preserved compounds pass targeted fixtures.
Syntax and Fiji/Tonga card-mobility preservation suites pass (Fiji: 59 photos,
77 summaries, 151 mobility rows / 78 universities). Asset hash refreshed.
Authenticated live visual verification is not claimed.

### 2026-09-27 — Solomon Islands publication topic pills

Reviewed all 79 current Primary Discipline labels. The publication renderer now
separates list-delimited fields into individual chips and applies 33 reviewed
compound-topic mappings, including international fisheries law / ocean governance
and language education / literacy education. Sexual and reproductive health,
peace and conflict resolution, and other meaningful compounds remain intact.
Parenthetical qualifiers retain punctuation and duplicate chips are suppressed.
Original discipline values remain the filter keys; source data is unchanged.
This renderer also supplies shared scholar publication lists.
Validation: all current labels, actual rendered chips, click filtering, deduplication,
shared modifiers and preserved compounds pass targeted fixtures. JavaScript syntax,
Solomon sharing and required iTaukei card-mobility preservation checks pass.
Dashboard asset hash refreshed. No authenticated visual verification claimed.

### 2026-09-27 — Tonga and Solomon publication discipline dropdowns

Panel G now uses the same eight short discipline labels, ordering and classifier
as Fiji's public dropdown. Matching uses the original publication discipline
sets without replacing their detailed values, preserving the separated topic
chips on publication cards and shared profiles. Discipline chip/chart clicks
select the corresponding broad category; dropdown selection, active highlighting,
filter chips and reset remain aligned. Source fields and other filter scopes
are unchanged.
Validation: exact parity with Fiji's categories and classification across 240
Tonga and 79 Solomon labels, dropdown construction, matching/nonmatching/missing
publication tags and clearing the discipline filter pass. Syntax, required
Fiji/Tonga card-mobility and Solomon sharing checks pass. Asset hashes refreshed.
No authenticated browser visual verification claimed.


### 2026-09-28 — Konai Helu Thaman CV reconciliation (TNG-S0038)

Updated the original Tongan Scholars Master file from the user-supplied, undated
CV (activities through 2022), preserving existing IDs and newer metadata.
Added 64 bibliography/report records and 65 contribution links, 31 historical
appointments/service records, one funding record and 66 activity/evidence rows.
Recorded provenance in Source Register and Change Log. Corrected the 1974 UCSB
work to a Master's thesis and completed its degree year/title using USP's
institutional repository. One ambiguous 2009 citation remains pending review;
it was not counted as a new publication. Private CV contact details and the
full CV were not published.

Native read-back verified 3,649 populated cells with no differences. Refresh
run 36357104444 (rerun job 108758380891) succeeded, producing snapshot 567428b.
The actual dashboard adapter resolves the original shared-profile token to
TNG-S0038, with 93 distinct linked records; its existing display rules return
86 publications / 78 first-authored, including conference records in the
canonical total. Saved photo and approved research summary remain intact.
The MA record now resolves to 1974 with its thesis title. Required Fiji and
Tonga card/mobility preservation suites pass; Tonga retains 22 photos, 22
summaries and 86 pathways / 47 universities. No browser visual verification
is claimed. Public display categories and filters were not redesigned.


### 2026-09-27 — Tonga shared-profile project attribution

Replaced the shared-profile About paragraph's project-lead sentence with Ron's
provided wording, including titles, Indigenous Fijian (iTaukei) identification,
and Tongan collaborator names. Retained all three existing link destinations
and linked the complete titles and names. Updated the portal asset hash.
JavaScript syntax and required iTaukei card/mobility preservation checks pass.
Only the attribution sentence and its cache version changed; no browser visual
verification is claimed.

### 2026-09-27 HST — Tonga owner audit display

At Ron's request, legacy Owner audit entries now display Ron Vave in both the
Owner and collaborator Master change logs. Named Google-account attribution
remains exact; unknown/missing actors are not relabeled. Raw historical audit
records remain available in Technical details. Owner authorization is unchanged.
The backend source now records Ron Vave (owner; legacy login) after successful
legacy authentication, ignoring any caller-supplied actor. That writer change
requires Apps Script redeployment; browser access currently redirects to the
signed-out Apps Script landing page. UI asset hashes updated. Auth regression
and required card/mobility preservation tests pass.


### 2026-09-28 — Fiji B2 scholar-search marker alignment

Fixed scholar degree selection, single-result search and multi-result framing
to use the displayed university marker position. Fullscreen markers wrap near
140°E; search previously zoomed to canonical negative longitudes and matched
popups by those coordinates, hiding Hawaiʻi and other wrapped institutions.
Popup lookup now uses country/university identity, also preserving correct
selection when nearby institutions share coordinates or are spread apart.

Regression checks pass for 928 scholar-degree selections at 109 universities
in inline/fullscreen views, including Ron Vave's PhD, popup opening and name
preselection. Required card/mobility preservation suite passes (61 photos,
79 research summaries, 151 pathways). Updated dashboard asset hash.
Browser visual verification is not claimed; deployment verification follows.

### 2026-09-28 — Tonga and Solomon Islands B2 search alignment

Applied the approved Fiji marker-position fix to both dashboards: degree
selection and fallback search frame displayed markers; popup selection uses
institution identity rather than raw coordinates. Updated both asset hashes.
The shared geographic regression fixture exercises 928 scholar-degree choices
at 109 institutions against each dashboard's actual search functions in both
inline/fullscreen modes, including wrapped and collocated markers. These are
regression fixture counts, not Tonga/Solomon roster counts. JavaScript syntax,
Fiji preservation and Tonga card/mobility suites pass. Browser visual testing
is not claimed. User explicitly approved pushing this update.


### 2026-09-29 — Repeatable Tonga graduate-degree submissions

The shared-profile Update info form now prefills every recorded Master's/PhD
and provides Add a 2nd / 3rd / subsequent degree buttons. Each block has its
own university, country, completion year, thesis URL and PDF upload. Existing
multiple-degree edits retain Degree IDs; a single existing degree retains the
legacy changed-only approval route. Blank added blocks produce no submission.

Additional-degree changes are retained in Structured Submission JSON and an
automatically generated degree-details review attachment, supported by the
existing deployed endpoint. Admin displays them separately with Degree IDs.
New degree creation / multiple-degree corrections require manual reconciliation
in Graduate Degrees, followed by the existing attachment import/review outcome;
this change does not claim automatic degree-row creation. The attachment keeps
that work pending, including text-only additional-degree submissions. Distinct
upload field names preserve PDF associations. Existing six-file, 12 MB/file and
30 MB total service limits are checked in the form.

Validation: repeatable-degree DOM/submission tests cover third degrees, existing
IDs, blank sections, changed-only behavior and PDF identity. Preferred-name and
review-v4 tests, JS syntax, diff checks, and required Fiji/Tonga card/mobility
preservation suites pass. Portal/CSS/Admin cache hashes refreshed. No live
synthetic submission was sent and no browser visual verification is claimed.


### 2026-09-29 — Additional Tonga degree sections opened on demand

Show only the first Masters and PhD blocks initially, even when multiple degrees
are recorded. The Add a 2nd / 3rd button reveals the next saved degree before
creating a blank block. Hidden degree records remain untouched. The targeted
multiple-degree test verifies initial hiding and prefill on click; syntax and
required card/mobility preservation checks pass. Portal hash refreshed.


## 2026-09-29 — retained Tonga profiles and statistical eligibility

Ron instructed that TNG-S0164 remain visible, with all publications and degrees,
but be excluded from paternal-criteria Indigenous Tongan totals. Master Roster
Tier is the explicit counting flag; README row 8 records the rule and future
summary reminder. Counted Scholars / Graduate Degrees / Authorship are hidden,
formula-driven views for Dashboard statistics; original relational rows remain.
Transformer aggregates, discipline tables, world points and body-composition use
the counted cohort. Adapter graduate maps and Panel D use a separate counting
view, while profiles and personal publication totals use the full records.
B3 filters the explicit exclusion. No missing-parent inference or other-country
changes. Regression verification is recorded with the deployment result.


## 2026-09-30 — Fiji direct-profile publication card sizing

Rendered inspection of Ron Vave's live direct profile showed publication cards at 390px minimum height with an absolutely positioned geography toolbar measuring approximately 220px collapsed. Tonga uses publication content and geography controls as two normal-flow columns. Commit 6ceb492 groups Fiji publication content into one column and places the geography toolbar alongside it in a single natural-height grid row, replacing the 20-row span in the latest source. Original publication metadata is cloned to preserve thesis and university details. Province, Pacific country and UN M49 editors and submission handlers remain intact.

Validation: `node tests/itaukei-card-mobility.test.cjs` passed (65 saved photos, 82 research summaries, 151 mobility rows / 78 universities); diff whitespace check passed. GitHub Dashboard integrity and cache checks passed. Pre-commit desktop preview was blocked by browser ERR_BLOCKED_BY_CLIENT. User subsequently authorized pushing. Deployment 36770267742 is pending behind an earlier waiting Pages deployment; no live visual verification or claim of a deployed fix has been made. User requested another push, recorded by this follow-up commit to retrigger deployment.


## 2026-10-01 — Fiji direct-profile publication dropdown flow

Live rendered inspection of Ron Vave's shared profile confirmed the province panel computed to position:absolute and top:43.1094px, extended below its 174.40625px card, and was covered by the next publication. Dashboard CSS overrode the less-specific direct-profile relative-position rule. Commit b637fc6e36fedbf4fe73003de566584f3c872081 adds a narrowly scoped, higher-specificity rule for geography panels: relative positioning with automatic offsets, no transform, and toolbar-width sizing. Expanded menus participate in the existing natural-height grid; collapsed cards keep their content-based sizing. No scholar records or Admin enrichment changed.

Validation: node tests/itaukei-card-mobility.test.cjs passed against the available checkout (65 saved photos, 82 research summaries, 151 mobility rows / 78 universities). Live deployment validation pending at time of this record; the checkout has stale Git alternates and was not used to push changes. Source updated through the repository contents API.


## 2026-10-01 — Approved publication geography restored

Master inspection confirmed Ron Vave's Oct 1 approvals wrote verified geography rows 4542–4560, including the Solwara chapter's Fiji and 11 Pacific countries and the authorship article's Palau, Solomon Islands and New Zealand. The live encrypted geography snapshot already contained them. Older profile submissions stored synthesized eight-character item keys; the adapter indexed Research Geography exclusively by canonical Master publication IDs, so approvals were orphaned at render time. Country editors also initialized empty and the profile did not render approved country labels.

Adapter commit 92d5bbfec0bf22fbb7f27aa89c4d41cfe12d60c3 resolves unique legacy keys through the real publication roster, refuses ambiguous mappings, and exposes geography for profile rendering. Dashboard cache updated in b33c0661ec601ec1026d68955baf7a1b627ccf1e. Profile commit ffe1f3f753186c4e15b9b1ed41745e12b5c97154 restores saved countries and Fiji national selections, renders approved location tags, and sends canonical publication IDs for future submissions. Master records and approval evidence preserved.

Validation: existing card/mobility integrity suite passed (65 saved photos, 82 research summaries, 151 mobility rows / 78 universities); profile JavaScript syntax passed. Executing repaired adapter against the current live geography snapshot (1593 rows) verified the Solwara chapter's 12 locations, the authorship article's Fiji/Palau/Solomon Islands/New Zealand, and all 14 provinces for Cultural ecosystem services. Live deployment verification pending at time of entry.


## 2026-10-01 — Compact geography pills

Commit 3ef71702c05415cb5b211349d31f6e4823541614 removes the cloned provincial geography badges before rendering one deduplicated set in the original tag container, preserves discipline badges, and uses the existing db-item__badge--tag style for every geography pill. Provinces retain their pink pin; countries and Fiji national/general use a small blue SVG pin. Profile syntax and card/mobility integrity checks passed. Deployment visual verification pending.


## 2026-10-01 — Tonga approved publication geography display

Restored approved geography on both shared scholar profiles and dashboard publication lists. Profile toolbar now consumes the adapter's normalized country/islandDivision/district/specificIsland/site fields, preselects approved Tonga and Pacific locations, and displays approved other countries as read-only fields separately from new draft entries. Publication rendering emits one compact deduplicated set of approved locality and country badges, preserves clickable district filters, and uses blue country pins. Profile cloning preserves geography icons instead of splitting their text. Adapter resolves unique legacy synthesized publication keys to Master IDs while rejecting ambiguous aliases; new profile submissions already use canonical Master IDs. Cache revisions updated. Master data unchanged.

Validation passed: Tonga card/mobility suite; approved-geography C2/division suite; real adapter legacy-key/country-field fixture; jsdom renderer/editor checks for compact unique badges, blue country SVGs, restored Tongatapu/Solomon Islands selections and read-only Germany. Deployment visual verification pending. Final code/cache commit ffa363598cb11e01ffdb9efa6b6c9d0e55a7d952.

## 2026-10-03 — Tonga attachment analysis eligibility

Headshot-only submissions now display “Only a headshot was submitted. No CV or reference file is available to analyse.” and disable Analyse attachments. Other unsupported-only submissions explain the supported formats and retain original downloads for manual review. Mixed submissions analyse only CV PDFs and .bib/.ris/.enw exports; the summary counts supported analysed documents. Historical analysis records are preserved. Shared Owner/collaborator script and both cache references updated. JavaScript syntax and iTaukei card/mobility preservation checks passed (65 photos, 82 summaries, 151 mobility rows).

## 2026-10-03 — Ron Vave: Tonga publication-count policy
Fixed canonical scholar totals retaining reports/conference papers while badges hid conferences. One explicit five-type eligibility rule now controls canonical totals/first-authored/type tallies and the dashboard snapshot; public type filters and chips match. Master source rows are preserved. Direct-profile iframe and script versions refreshed. Added regression coverage for the screenshot's 61-to-19 scenario, duplicate/missing links, excluded types and badge-sum equality; preserved existing thesis and card/mobility tests. Latest synced TNG-S0165 data verifies 18 total / 15 first-authored (6 journal articles, 7 chapters, 2 books, 1 PhD thesis, 2 Master's theses). Policy recorded in AGENTS.md.

## 2026-10-03 — Ron Vave: include Reports
Ron revised the publication policy to include Reports for all Tongan scholars. Added reports to the canonical total/first-authored allowlist, dashboard type filters, card badges and geography summary overrides; revised the exclusion note, repository policy and regression test. All other excluded types remain excluded.

## 2026-10-03 — Ron Vave: fallback scholar heading
Changed the neutral scholar-card banner from TONGA SCHOLAR to TONGAN SCHOLAR when no recognized paternal island division supplies its heading. Existing island headings and Master data are preserved.

### Vanuatu rendered acceptance follow-up — 2026-10-03

The full reference Dashboard and owner Admin were merged in PR #41. Live inspection detected inherited degree-to-publication synthesis and a verification-field mismatch. The Vanuatu adapter now counts only explicitly catalogued publications, maps already approved research geography into the reference renderer, and counts graduate destinations from completed degree records. Fictional previews do not display invented refresh timestamps or collaboration claims. Meaningful DOM regressions verify three example publications, three graduate universities, two study provinces, and one linked work for VAN-S9001.

## 2026-10-06 — Ron Vave: Tonga submission queue refresh
Owner authenticated reads now use uncached POST bodies, matching the existing collaborator transport and deployed read-action dispatcher, instead of GET URLs carrying credentials. HTTP/non-JSON failures provide endpoint diagnostics. Both review panels reload queues on tab entry, after becoming ready, and every 30 seconds while active and idle, preserving surviving card notes/selections. Active editing defers background reloads. Last successful refresh is visible; failed refreshes mark old data and badge counts unverified and prevent review saves until refreshed. Existing review authorization and server conflict checks remain intact; no submission decisions were changed.
Validation: new two-queue refresh/transport regression covers HTTP 404, reopen, idle external completion, preserved notes and stale counts; existing v4 review and login/acknowledgement tests pass. Live authenticated Owner/collaborator outcomes cannot be inferred from the screenshot.

## Vanuatu Admin connection repair — 2026-10-11 HST
Dedicated reader validation succeeded (run 38215824669 attempt 2). Owner deployed Vanuatu Admin v2; GET service metadata verified and an unauthenticated POST rejected. Restored existing endpoint/secret controls; prefilled deployed endpoint; private JPEG enrichment uploads and authenticated saves prepared for publication. Owner secret remains entered directly by owner, never collected in chat. Backend/export/model checks pass; iTaukei preservation gate confirms 67 photos, 83 summaries and 151 mobility records. Real authenticated browser save remains pending owner connection and VANUATU_WRITE_ENABLED activation. No real profile changed by this repair.


## 2026-10-11 HST — Vanuatu Admin profile opening latency

Profile clicks now render from the loaded scholar list immediately; they no longer await a full Apps Script read. Connected-session reads reuse native data without the former one-minute expiry and do not wait behind forced refreshes. Cold position/degree requests still share one authenticated fetch; late responses are discarded when the user switches or closes profiles. Successful connection reads update Save permission controls without replacing user drafts. Writes and connection tests still force fresh reads, retaining conflict/version checks. No credentials, data approval rules or UI pathways changed.

Validation: `node tests/vanuatu-admin-read-performance.test.cjs` passes shared cold requests, repeated cached profile reads, browsing during pending forced refresh, fresh save conflict checks and connection invalidation. JavaScript syntax passes. iTaukei preservation gate passes with 67 photos, 83 summaries and 151 mobility rows. Cold Apps Script background reads remain subject to server latency; profile rendering no longer depends on them. Cache-bust hashes updated for both edited scripts.


## NZ repository reconciliation — Fiji — 12 October 2026 (HST)

Owner request: reconcile `3_Fiji.xlsx` against the authoritative iTaukei master and refresh the dashboard; continue other Pacific country files and report each completion.

- All 666 source rows audited: 357 matched existing records, 285 new bibliographic records (199 in the six eligible types), 3 duplicate input entries consolidated, and 21 entries held for unconfirmed Fiji relevance.
- Added 24 exact existing-roster authorship links. Retired the duplicate bridge to the duplicate Gibson record and the incorrect Waisiko Loco link to Ratu Aminisitai Loco's Canterbury MSc thesis; no new Indigenous identity was inferred.
- Corrected three PhD-labelled publications to Masters, including entry type and thesis-level fields. Repaired Litea Meo-Sewabu's shifted PhD publication and degree fields; added Mosese Qasenivalu's repository-verified 2008 Masters episode.
- Native audit: `NZ Reconciliation 2026-10-12`; 94 review items: `NZ Follow-up 2026-10-12`. Original excluded/uncertain bibliography retained. Scholar counts recalculated from distinct eligible publication IDs; no genealogy, identity, photo or research-summary fields overwritten.
- Applied Ron's 2026-10-03 six-category rule consistently to the native summary, sanitized headline configuration, scholar totals, first-author counts and dashboard item filter. Reports count; conference contributions, preprints, book reviews, unresolved thesis levels and other types do not. Legacy output key `publications_headline_five` remains for compatibility and now contains the six-category total.
- Native summary and deployed snapshot both verify 4,058 eligible publications. Published iTaukei association includes the pre-existing Researcher Authorship bridge; its 2,017 associated eligible records differ from the native scholar-only authorship summary (1,972). Strict existing reconciliation checks passed without weakening tolerance.
- Native complete-row verification succeeded in Actions run 38333331128. Refresh 38333475800 and validated deployment 38333557987 succeeded. New Fiji and existing Tonga publication fixtures passed; badges sum to totals and missing/duplicate links do not inflate counts.
- Production preservation tests passed: 67 saved photos, 83 research summaries, 152 valid mobility rows / 80 universities, canonical joins and shared-profile guard. No Admin enrichment files were replaced. Visual browser QA was unavailable; native reads, source verification and actual deployed-loader tests provide the verification.
- Workbook connector intermittent timeouts were resolved by a complete native batch write. The existing service account is read-only: its attempted write returned 403 before mutation; the auxiliary workflow was changed to verification-only and did not receive additional access.


## 2026-10-13 — Ron Vave: Tonga insights-only save
Corrected false Master diffs from browser input newline normalization and automatic normalization of untouched ORCID values. Unchanged fields now compare against their browser-displayed baseline while preserving the exact Master oldValue for concurrency checks. Insights/photo/enrichment-only saves continue through GitHub without requiring Master write-back; actual Master changes still require the endpoint, with the changed field names now shown. Clear previous multi-row editors before loading another scholar and ignore stale asynchronous responses. Regression tests exercise the actual save function with an unconfigured endpoint, preserve raw oldValue, and verify real edits and invalid new ORCIDs remain blocked. Tonga geography and card/mobility preservation checks passed (32 photos and 32 saved summaries).

## 2026-11-25 FJT — Ron Vave: Fiji Panel F abstract-derived keyword index
Owner request: let the Fiji Panel F research-keyword search also match publication abstracts without publishing the abstracts themselves (abstracts stay in `PUBLICATION_PRIVATE_FIELDS`).

- New `scripts/abstract_keyword_index.py`, called from `master_file_transformer.py`. For each Scholar ID it pools the abstracts of six-type eligible publications linked through the Authorship bridge. Text is lowercased, punctuation and digits are removed, and stopwords and publisher boilerplate are dropped (stopwords break phrases). It keeps two-word content phrases plus single words that never pair, de-duplicated and sorted. Output is `data/itaukei-master-abstract-index.json`, encrypted to `.json.enc`. The plaintext is gitignored.
- Adapter: optional 14th fetch (failure → null, so the dashboard and Admin keep working without the file). Dashboard: `buildScholarKeywordText` appends the scholar's terms. Search tooltip updated. `demo-gate.js` ENC_FILES, `encrypt_data.py` TARGETS and the refresh workflow (paths, stash list, CONTENT_FILES) include the new file. Cache-busting `?v=` hashes regenerated.
- Index coverage: 121 scholars, built from 227 eligible linked abstracts. About 790 eligible abstracts sit on publications not linked to an iTaukei scholar.
- Verified in a local Playwright preview against live data, before vs after. Unfiltered total unchanged at 481. climate 83→88, "climate a" 16→17, "climate ad" 7→9, "climate adapt" 7→9 (adds Veitayaki, Waqa-Sakiti), adapt 45→58. No scholar was lost from any search. `tests/itaukei-card-mobility.test.cjs` and `scripts/test_master_adapter.js` passed.

## 2026-11-25 FJT — Ron Vave: Regional abstract search and Panel D → E linking
Owner request: apply the Fiji abstract search to the Regional dashboard (Panel D directory, Panel E publications), and make a Panel D word search carry into Panel E without retyping.

- `scripts/regional_directory.py`: each linked publication of the six counted types with an abstract of 40+ characters gets `k`, its distinct content words (stopwords removed, accent-folded, sorted, no word order), inside the encrypted directory. Abstracts themselves are never published. Regional search matches each word separately, so single words suffice (no word pairs as in Fiji). Hawaiʻi's public-release gate already strips abstracts, so Hawaiʻi gains nothing. Coverage at build time: 867 of 6,102 linked publications, 430 scholars; bundle +220 KB.
- `js/pacific-scholars-directory.js`: the Panel D search text includes the abstract words of the scholar's publications. After each render it passes the search and the matching Scholar IDs to Panel E.
- `js/pacific-scholars-publications.js` + CSS: Panel E search includes the publication's abstract words. While Panel D has a word search, Panel E lists only publications linked to the matching scholars that themselves contain every word, under a banner ("Following the Panel D search …", with matching-scholar counts and an Unlink button). Unlink, typing in the Panel E search or Clear filters releases the link; a new Panel D search re-links; clearing Panel D clears it. Untargeted filters, cards and counts unchanged.
- Verified in local Playwright previews built from the same Master pull (before vs after code; test passcode; Vanuatu enrichment unavailable locally on both sides). Directory total unchanged at 1,336 scholars / 5,427 Panel E items. Panel D: climate 167→181, adapt 76→111, "climate adapt" 60→76, "climate change" 119→135, mangrove 20→22. Linked Panel E for climate: 240 publications by 127 of the 181 scholars. No page errors. `tests/itaukei-card-mobility.test.cjs` passed.
- Existing time-limited viewer links use a separate viewer copy and gain the abstract words only when a new viewer link is issued.

## 2026-11-29 HST — Ron Vave: B3 simple views on all country dashboards
Owner request: replace the B3 chord with simpler views on Fiji and every country dashboard, with no university chord.

- New shared `js/mobility-views.js` (Pathway grid default; At a glance and Country flow toggles; hover lists scholars, click lists every scholar). Loaded by `itaukei-chord-flanked.html` (Fiji, Solomon Islands) and the Tonga, Samoa, Vanuatu and Hawaiʻi chord pages. Chord figure, rings key and chord explanation are hidden; models, filters, counting policies and source data are unchanged.
- B3 panel hints updated on all six dashboards to describe the three views. Iframe and script cache keys regenerated (`scripts/bust_cache.py --check` passes).
- Verified in local Playwright previews of all six cohorts using data read from each Master file (Vanuatu has no M>PhD tab, so its preview pairs were assembled from Graduate Degrees for layout only): three toggle buttons, chord hidden, hover tooltip and click list work, clicks do not toggle fullscreen. `tests/itaukei-mobility-filters.test.cjs`, `tests/itaukei-card-mobility.test.cjs`, `tests/tongan-card-mobility.test.cjs` and `tests/vanuatu-dashboard-parity.test.cjs` passed. `scripts/check_vanuatu_assets.py` already fails at the previous commit (admin page), unrelated to this change.
- Master data to review: duplicate Fiji mobility rows for ITK-S0221, ITK-S0244 and ITK-S0270 (views count each once); a Solomon Islands degree has country "Not yet verified".

## 2026-11-29 HST — Ron Vave: B3 filter bar removed on all country dashboards
Owner request (screenshot): remove the B3 filter controls (Where scholars did their…, Select Region, Select Country(s), Reset filters and help note) from every country's B3. `js/mobility-views.js` now hides `#mobility-filters` from first paint, so every view always shows all pathways; the full-screen toggle row gains the top padding the filters used to provide. Filter code is left in place but unused. Local previews of all six cohorts confirmed the bar is hidden and counts are unchanged (Fiji 150, Tonga 89); filter, Fiji card/mobility and Tonga card/mobility tests passed. Cache keys regenerated.

## 2026-11-29 HST — Ron Vave: B3 Pathway grid country flags
Owner-approved mockup: each Master's country row label has its flag to the left (labels left-aligned so flags form a column) and each PhD country column label has its flag above. "Other" uses a neutral striped tile. Flags come from `img/regional/flags-uni/` where available, otherwise flagcdn (same pattern as the Samoa flag module). Shared `js/mobility-views.js`, so all six country dashboards change together; counts and other views unchanged. Previewed locally (Fiji, Solomon Islands, Tonga). Cache keys regenerated; filter and card/mobility tests passed.

## 2026-11-29 HST — Ron Vave: B3 Country flow flags
Owner request: add flags to the country names in the Country flow view. Flags sit beside each bar in aligned columns (left of the bar on the Master's side, right of the bar on the PhD side) with names outside them; "Other" uses the striped tile. Same flag sources as the Pathway grid. Shared `js/mobility-views.js`, so all six dashboards change together; counts unchanged. Previewed locally (Fiji, Solomon Islands, Hawaiʻi). Cache keys regenerated; filter and card/mobility tests passed.

## 2026-11-29 HST — Ron Vave: country B3 restyled to match Regional B2

- `js/mobility-views.js` now uses the Regional B2 look on all six country B3 panels: Arial/navy ink, dark pill view toggle with teal active button, blue/green photo banners (`img/regional/b2/banner-*.webp`) with column flags positioned over the grid, cream Total column and green PhD-totals row.
- Pathway grid cells show `NN% (n)` as a share of all pathways shown, coloured with the B2 bands (grey ≤3%, blue 4–7%, yellow 8–9%, orange 10–14%, rose 15–24%, maroon ≥25%); empty cells show "–". Same-country cells keep the dashed outline.
- At a glance: B2 banner headings, cards with blue/green/maroon top bars, B2 palette bars. Country flow: B2 fonts and ink; country ribbon colours unchanged.
