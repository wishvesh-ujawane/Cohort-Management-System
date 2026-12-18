# Cohort Management System — Design and UX Guide

*Working name. The single source of truth for how the product looks, behaves and speaks.*

| | |
|---|---|
| **Version** | 1.1 (1.1 recorded the token, component and gallery paths; 1.0 is the first approved version: the design owner accepted every recommended value; 0.3 added shimmer, images, column layouts and shaped data visuals; 0.2 recommended a value for every open item; 0.1 was the first draft) |
| **Status** | Approved by the design owner on 17 December 2026. The approved values are recorded in Appendix A. Anything marked **[NEEDS TEAM INPUT]** blocks the work that depends on it; none is open now. |
| **Product source of truth** | [PRD.md](./PRD.md) (v3.1). References such as "PRD §12" or "HOME-02" point there. |
| **Design owner** | Wishvesh Ujawane |
| **Token and component source files** | The repository is the source. Tokens: `src/ui/tokens/tokens.css`. Shared components: `src/ui/components/`. Component gallery: the `/design` admin route, which exists only outside production. No separate design-tool file. |

---

## 1. Purpose and scope

### 1.1 Purpose

- Give designers, engineers and coding agents one set of rules, so every screen looks and behaves like part of the same product.
- Define reusable rules. One-off styling is a defect.
- Make the product brandable by configuration: a second institute changes settings, never design or code (PRD §4A).

### 1.2 Precedence

1. The PRD decides **what** the product does.
2. This document decides **how** it looks, behaves and speaks.
3. A business's brand kit decides the look of that business's public and learner-facing surfaces, inside the limits in §4.8.
4. A conflict between these is raised and resolved in the documents. It is never resolved silently in a screen.

### 1.3 Product

| | |
|---|---|
| **Name** | Cohort Management System is a working name (PRD D-28). The name shown in the product is a deployment setting. Never write "CMS". |
| **Purpose** | A generic operating platform for cohort-based training and placement institutes. Each institute runs it under its own name and brand. |
| **Users** | Internal staff of the institute: owner or admin, sales lead, counsellor, marketing, finance, instructor or operations, implementer (PRD §2). |
| **Not users** | Prospects, students and alumni. They only meet public pages, emails and documents. |
| **Main jobs** | Ease of access: reach any person, record or action in the fewest steps. Visibility: see what the system did, what needs a decision and what is at risk, through dashboards, reports and live feedback. |
| **Personality** | Neutral in colour and tone: calm and precise. Engaging through shaped data visuals, purposeful images and motion. The institute's brand is the only personality on screen. |

### 1.4 Surfaces in scope

| Surface | Audience | Look comes from |
|---|---|---|
| Admin panel | Staff | The neutral design system in this document, plus the institute's name, logo and one accent colour |
| Hosted public pages (landing, booking, payment request, preferences, download; later onboarding, survey, certificate, resource pages) | Prospects, students | The institute's brand kit |
| Embedded forms and booking widget | Visitors of the institute's own website | The host page, or the brand kit (PRD HL-02) |
| Emails and generated documents | Prospects, students | The institute's brand kit |

### 1.5 Platforms

- One responsive web application. Supported browsers: the two latest major versions of Chrome, Edge, Firefox and Safari on desktop; Chrome on Android; Safari on iOS 16.4 or later, which installed web apps need for push notifications.
- Installable on a phone as an app, with push notifications (PRD §12).
- "Desktop" means a desktop browser or the installed web app. No native phone or desktop apps. Revisit only if a customer needs something the installed web app cannot do.
- English only. Left-to-right only. India regional profile only (PRD §23).

### 1.6 How to use this document

- Before designing or generating any screen: complete §13.
- Before merging any screen: complete §14.
- A missing value is requested, not guessed.

---

## 2. Product and user principles

### 2.1 Design principles

1. **Exceptions first.** The screen leads with what needs a decision and what is broken. Routine success stays quiet.
2. **Truth over polish.** Show only what the owning system has confirmed. Unknown is shown as unknown, never as zero or success (PRD §3, principle 5).
3. **One tap to the next step.** Every record view offers its most likely next action without navigation.
4. **Explain and undo.** Every automated action shows why it happened. Every reversible action can be stopped or undone.
5. **Dense, not crowded.** Staff scan many records. Prefer compact rows, strong alignment and clear grouping over large cards and empty space.
6. **Brand is data.** Name, logo, accent colour and wording come from settings. Layout, spacing, type and behaviour never change with the brand.
7. **Motion carries meaning.** Animate to show change, cause, position or progress. Never to decorate.
8. **Phone-first for sales, desktop-first for administration** (PRD §3, principle 8).
9. **One of everything.** One component set, one icon set, one status vocabulary, one wording catalogue.
10. **Looks deliberate.** Quality comes from hierarchy, alignment, real data and restraint. See §11.
11. **Show the shape of the thing.** A funnel looks like a funnel. A timeline looks like a timeline. The shape is drawn from the data. See §5.8.
12. **Show data in flight.** Every data operation shimmers the thing it affects until the server answers. See §6.6.

### 2.2 What each role needs first

| Role | Primary device | Home view | The screen must make this effortless |
|---|---|---|---|
| Admin or owner | Desktop, phone for approvals | Command centre | See decisions waiting, problems and what the system did |
| Sales lead | Desktop | Team pipeline | Spot unassigned leads and missed deadlines |
| Counsellor | Phone | Today queue | Call, record the outcome, start the next step |
| Marketing | Desktop | Campaigns and pages | Build, preview, publish, read results |
| Finance | Desktop | Verification queue | Verify a payment with confidence |
| Instructor or operations | Desktop and phone | Batches and exceptions (Phase 2) | See only what needs attention |
| Implementer | Desktop | Setup wizard | Stand up and hand over a deployment |

Role names are defaults. Screens use the labels configured for the deployment (PRD §4A.3).

---

## 3. Visual hierarchy and layout rules

### 3.1 Hierarchy

- One primary action per view. Everything else is secondary or sits in an overflow menu.
- Order content by urgency: needs a decision, broken or at risk, done by the system, measures.
- Build hierarchy with size, weight, position and spacing first. Use colour last.
- Status colour is reserved for status. Accent colour is reserved for the uses in §4.8.
- Numbers that are compared sit in aligned columns with tabular figures.
- Every number shows its definition and date range close by (PRD HOME-03).
- Group with spacing and alignment before borders. Use borders before surface changes. Use elevation only for overlays.
- Do not nest cards inside cards.

### 3.2 Application shell

- **Sidebar:** at most nine top-level entries, grouped. Entries a role cannot use and modules that are switched off are hidden. Collapses to a drawer on small screens (PRD §12). The entries are listed below.
- **Brand slot:** logo and displayed name at the top of the sidebar. Fixed size and position.
- **Top bar:** global search, command palette entry, notifications, user menu.
- **System strip:** one persistent place for deployment-wide states: offline, kill switch active, integration down, demo or sandbox environment. It pushes content down and never covers it.
- **Content area:** page header (title, context, primary action), then content.

Sidebar entries:

| Group | Entry | Holds |
|---|---|---|
| Daily work | Home | Command centre, action centre, approvals, automation feed, notifications |
| Daily work | Inbox | Conversations and the unmatched queue |
| Daily work | Sales | The Leads and Sales modules: Today queue, leads, pipeline, tasks, demos, payment requests, playbooks, team performance |
| Business areas | Marketing | The Lead Generation and Website and content modules |
| Business areas | Operations | The Operations, Resources and Community modules (Phase 2 onward) |
| Business areas | Finance | The Finance module |
| Business areas | Automation | The Automation module |
| Oversight | Reports | The Reports module |
| Oversight | Settings | The Settings, People and AI Suite modules |

- Leads and Sales share one entry so that Reports keeps its own.
- Entry and group names are default labels from the wording catalogue.

### 3.3 Layout system

- All spacing uses the spacing scale. No arbitrary values.
- Data screens (lists, boards, workspaces, reports) use the full available width.
- One-column forms and reading content use a constrained width. Maximum width: 640 px for one-column forms, 960 px for two-column forms, 720 px for reading content.
- Pages use one, two or three columns, chosen by the rules in §3.6.
- Grid columns, gutters and page margins per tier are in the table below.
- Sticky elements are limited to the page header, table header, bulk-action bar and the primary action on a phone.
- Filters stay visible while content loads.

Grid (tiers are defined in §9.1):

| Tier | Columns | Gutter | Page margin |
|---|---|---|---|
| Phone | 4 | 16 px | 16 px |
| Tablet | 8 | 16 px | 24 px |
| Desktop | 12 | 24 px | 24 px |
| Wide | 12 | 24 px | 32 px |

### 3.4 Density

- Default density is compact and readable on a desktop. Compact table rows are 36 px high. Comfortable rows are 44 px. Control heights are in §4.4.
- Density is a per-user choice between compact (the default) and comfortable. It changes tables and lists only, never forms.
- On touch devices, controls grow to the touch target size (§8) even when rows stay compact.

### 3.5 Page archetypes

Every screen is one of these. A new archetype needs a change to this document.

| Archetype | Used for | Layout rules |
|---|---|---|
| **Command centre** | Role home | Two or three columns on desktop. Decisions and exceptions take the leading column. KPI tiles sit in a row, each with a trend line, never as oversized numbers. The pipeline is shown as a funnel (§5.8). The health strip is prominent only when something is wrong. Each action item links to its record and clears when resolved. |
| **List** | Leads, payments, bookings, templates, imports | Header, saved views, filter bar, table, bulk-action bar. Filters live in the address bar so views can be shared. Bulk actions show the affected count first. |
| **Board** | Pipeline | One column per stage, with a count. Cards show a fixed, minimal set of fields. Dragging has a non-drag alternative. On a phone, one stage at a time. |
| **Workspace** | Inbox, lead work | Three panes on desktop: list, conversation and timeline, context. One pane at a time on a phone, with a bottom bar. The next best action is one tap. |
| **Record** | Person, batch, payment | Header with identity, stage, owner and key status, plus the next action. The timeline is the spine. Context panel holds details, tasks, active automations and the playbook. |
| **Queue** | Today, verification | Ordered: overdue, due today, new. One item in focus. One-tap outcome. Keyboard shortcuts on desktop. |
| **Approval inbox** | Everything waiting on a person | Each item states exactly what will happen, why, who asked and when it expires. Approve or reject with a note. Group approvals show progress. Fully usable on a phone. |
| **Editor** | Form, landing page, template, sequence, rule, resource | Structure, properties and preview. The preview shows the institute's brand kit, not the admin look. Save state, draft or published state and version are always visible. Publishing is a separate, permissioned action. |
| **Wizard** | Setup, import | Steps are visible and resumable. Each step shows done, skipped or blocked with the reason. Nothing is written before the final confirmation. A review step shows counts before commit. |
| **Report** | Funnel, sources, activity, cash | Title, definition, date range and data freshness. A shaped visual or chart (§5.8) plus a table of the same data. Filters in the address bar. |
| **Settings** | Configuration | Grouped sub-navigation. One topic per page. Each versioned rule shows who changed it and when. Secrets are write-only. |
| **Log and feed** | Automation feed, run log, audit | Newest first. Each entry shows actor, time, reason and outcome, with stop or undo where reversible. |
| **Sign-in** | Access | Two columns on desktop: the sign-in form beside the institute's sign-in image. One column on a phone. Institute logo and displayed name. No marketing content. |
| **Public page** | Hosted pages | Brand kit applied. Phone-first. One purpose per page. No admin chrome. Honest failure message with a fallback. |

### 3.6 Column layouts

Use one, two or three columns. Pick the layout from the content, never for decoration.

| Layout | Use for | Split on the 12-column grid |
|---|---|---|
| One column | A focused task: a short form, a wizard step, a confirmation, reading content. Every screen on a phone. | Constrained width (§3.3) |
| Two columns | Main content with support beside it: record and context, form and live preview, form and summary, list and detail, settings menu and page, sign-in form and image. Long forms with many short fields. | 8 and 4 for main and support. 6 and 6 for form and preview, or for comparison. |
| Three columns | Workspaces (list, conversation, context). Dashboards and card galleries. A row of three short, related fields. | 3, 6 and 3 for workspaces. 4, 4 and 4 for dashboards and galleries. |

Rules:

- One column leads. The others support it.
- Never more than three page columns. A row of small tiles or cards inside a column may hold up to four. Boards scroll sideways and are exempt.
- Columns fold in a fixed order as the screen narrows: three become two, then one. The supporting column folds first, into a tab, a sheet or a section below.
- Reading order and focus order run left to right, then top to bottom. They match the order on a phone.
- Short forms use one column. Long forms on the desktop and wide tiers use two columns, with fields grouped under section titles and read row by row.
- Three columns in a form are only for a row of short, related fields, such as city, state and PIN code.
- On tablet and phone every form is one column.
- A field that needs width, such as an address, notes or rich text, spans all columns.
- Columns align to the grid and share one gutter.
- Dashboards mix spans on the same grid: a wide visual beside a narrow list, with tiles in a row above.

---

## 4. Token and visual-system guidance

This section fixes the structure, the roles, the rules and the values. The design owner approved the values on 17 December 2026. The token file implements them and must match this document.

### 4.1 Token structure

- Three layers: **primitive** (raw values), **semantic** (roles such as "primary text" or "danger background"), **component** (a component's own parts).
- Components reference semantic tokens only. No raw value appears in a component or a screen.
- The brand accent enters at the semantic layer. Nothing else changes per deployment.
- Token names are lower case and hyphen-separated, in the order category, role, variant, state. Examples: `color-text-secondary`, `color-status-failed-bg`, `space-4`, `radius-md`, `motion-duration-fast`. Semantic names describe purpose, never appearance. Primitive names describe the value, such as `grey-700`.
- A value that is not a token is not allowed. If a token is missing, add it here first.
- Sizes in this document are CSS pixels at the default browser text size. They are implemented in relative units so text scaling works.

### 4.2 Colour

Required semantic roles. Their values follow the rules below.

| Group | Roles |
|---|---|
| Surface | Page, raised, overlay, subtle, inverse |
| Border | Default, strong, focus |
| Text | Primary, secondary, muted, disabled, link, on-accent, on-status |
| Accent | Base, hover, pressed, subtle, on-accent. Derived from the institute's accent colour (§4.8). |
| Status | Neutral, in progress, confirmed, needs attention, failed, unknown. Each with foreground, background and border. |
| Data | A categorical series set and a sequential set for charts. Distinguishable with colour-vision deficiency. Independent of the accent. |

Rules:

- The neutral palette carries the interface. Colour is the exception.
- Status colours are fixed across all deployments. They are not brandable.
- Never use colour as the only signal. Pair it with text and an icon (PRD §12).
- Light theme is required. No dark theme in Phase 1; decide again after Phase 1. Semantic tokens must allow a second theme without component changes.
- User-configurable items such as stages, tags and sources never use status colours. Stages and sources have no colour. A tag may have an optional colour from the categorical data set, shown as a small swatch beside its label.
- Channels (email, WhatsApp, Instagram) are identified by icon and label, not by a coloured background.
- Links in running text are underlined. Colour alone does not mark a link.

Neutral primitives:

| Primitive | Value | Primitive | Value |
|---|---|---|---|
| `grey-0` | #FFFFFF | `grey-500` | #7E8082 |
| `grey-50` | #F9FAFB | `grey-600` | #616365 |
| `grey-100` | #F1F4F6 | `grey-700` | #46484A |
| `grey-200` | #E4E6E9 | `grey-800` | #27292B |
| `grey-300` | #D2D4D7 | `grey-900` | #121416 |
| `grey-400` | #A3A5A7 | `grey-950` | #060709 |

Semantic values, light theme:

| Role | Value |
|---|---|
| Surface: page | `grey-50` |
| Surface: raised | `grey-0` |
| Surface: overlay | `grey-0` |
| Surface: subtle | `grey-100` |
| Surface: inverse | `grey-900` |
| Border: default | `grey-200` |
| Border: strong, for the edges of fields and controls | `grey-500` |
| Border: focus | `grey-900`, 2 px wide, separated from the control by a 2 px gap in the surface colour. White on inverse surfaces. |
| Text: primary | `grey-900` |
| Text: secondary | `grey-700` |
| Text: muted | `grey-600` |
| Text: disabled | `grey-400` |
| Text: link | Accent text (§4.8) |
| Text: on inverse | `grey-0` |
| Scrim behind dialogs | `grey-950` at 40% opacity |

Status values:

| Tone | Foreground | Background | Border | Default icon |
|---|---|---|---|---|
| Neutral | #46484A | #F1F4F6 | #D2D4D7 | Circle |
| In progress | #17559B | #ECF4FE | #B7D4F9 | Clock |
| Confirmed | #09672E | #EAF8EC | #B6DDBD | Check |
| Needs attention | #774A00 | #FDF1E4 | #EBCBA7 | Warning triangle |
| Failed | #9B1F1D | #FEF0EE | #F6C3BC | Cross |
| Unknown | #46484A | #FFFFFF | #7E8082, dashed | Question mark |

- Text and icons on a status background use that tone's foreground.
- Unknown is the only tone with a dashed outline and no fill.
- A status may use a more specific icon than its tone's default. It keeps the tone's colours.

Data values:

| Set | Values, in order of use |
|---|---|
| Categorical | #0072B2 blue, #B37903 amber, #651675 purple, #009A9A teal, #E26272 coral, #005211 green |
| "Other" series | #616365 |
| Sequential, light to dark | #DCEAF9, #A9C8E8, #73A3D4, #3A7EBF, #005A9D |

- A chart shows at most six series. The rest are grouped as "Other".

### 4.3 Typography

- Interface typeface: Source Sans 3. Monospace typeface for references, identifiers and code: Source Code Pro. Both are under the SIL Open Font License, include the rupee sign and have equal-width digits by default.
- Selection criteria: neutral sans-serif, legible at small sizes, tabular figures, the rupee sign, licence that allows self-hosting.
- Fonts are self-hosted. No third-party font service.
- The admin typeface is not brandable. Brand-kit fonts apply to public surfaces and documents only.
- Type scale, weights and line heights are in the table below.
- Required roles: page title, section title, subsection title, body, dense body, label, caption, numeric display, monospace.
- Use the fewest sizes and weights that express the hierarchy. No size or weight outside the scale.
- Tabular figures for every number in a table, KPI, amount or time.
- Sentence case everywhere. No all-capitals text for emphasis.
- Left-align text. Right-align numeric columns. Never justify.

Type scale. Two weights only: regular (400) and semibold (600).

| Role | Size / line height | Weight | Used for |
|---|---|---|---|
| Page title | 24 / 32 px | 600 | One per page |
| Section title | 18 / 24 px | 600 | Panels, dialog titles |
| Subsection title | 15 / 20 px | 600 | Groups within a section |
| Body | 15 / 24 px | 400 | Paragraphs, descriptions |
| Dense body | 15 / 20 px | 400 | Tables, lists, controls, navigation |
| Label | 14 / 20 px | 600 | Field labels, column headers, badges |
| Caption | 14 / 20 px | 400 | Help text, timestamps, metadata |
| Numeric display | 28 / 32 px | 600 | KPI values |
| Monospace | 14 / 20 px | 400 | References, identifiers, code |

- On touch devices, text typed into a field is 16 px, so phone browsers do not zoom the page on focus.

### 4.4 Spacing and sizing

- One base unit. Every spacing and size value is a step on one scale. Base unit: 4 px. Steps: 0, 2, 4, 8, 12, 16, 20, 24, 32, 40, 48, 64, 80 px. The 2 px step is only for the gap between an icon and its text.
- Spacing shows grouping: related items sit closer than unrelated ones.
- Control heights, table row heights and icon sizes are tokens, listed below.
- Minimum pointer target sizes follow §8.

Sizes:

| Token | Value |
|---|---|
| Control height | 28 px small, 32 px default, 40 px large, 44 px on touch devices |
| Table row height | 36 px compact, 44 px comfortable, at least 48 px on touch devices |
| Icon size | 16 px in dense controls and tables, 20 px in navigation and buttons, 24 px at page level |
| Sidebar width | 240 px expanded, 56 px collapsed |
| Top bar height | 48 px |

### 4.5 Shape, borders and elevation

- One radius family used consistently by component type. 2 px for checkboxes and tags. 4 px for buttons, fields, badges and menu items. 6 px for panels, cards, popovers and toasts. 8 px for dialogs and sheets. Fully round for avatars, switches and presence dots.
- Border width is 1 px. The focus indicator and selected-state indicators are 2 px.
- Structure uses borders and surface tone. Shadows are for overlays only: menus, popovers, dialogs, toasts and dragged items.
- Three elevation levels. Each is a shadow in `grey-950` plus a 1 px default border.

| Level | Used for | Shadow |
|---|---|---|
| 1 | Menus, popovers, tooltips | Offset 0 by 2 px, blur 8 px, 8% opacity |
| 2 | Dialogs, sheets, side panels | Offset 0 by 8 px, blur 24 px, 12% opacity |
| 3 | Toasts, dragged items | Offset 0 by 12 px, blur 32 px, 16% opacity |

- Layer order, lowest first: content; sticky elements; shell (sidebar, top bar, system strip); drawer and side panel; dialog with its scrim; popover, menu and tooltip; toast.

### 4.6 Iconography and imagery

- One icon set, one stroke weight, sizes from the scale. Tabler Icons (MIT licence), outline style, 1.5 px stroke. It includes WhatsApp and Instagram icons, so the channels need no second set.
- No emoji as icons (PRD §12).
- An icon without a visible label has an accessible name and a tooltip.
- The same concept always uses the same icon. Keep an icon-to-meaning list with the wording catalogue.
- Avatars use a photo or initials on a neutral surface.

Images are part of the product. Use them wherever they help someone recognise, preview or understand.

| Image type | Where | Source |
|---|---|---|
| Identity | Logo, square mark, avatars of staff and people | The institute. Initials when there is no photo. |
| Previews | Thumbnails of landing pages, forms, templates, documents, certificates and QR codes | Generated by the system from the real item |
| Covers | Programme, batch and resource cards in galleries | Uploaded by the institute. Programme and batch covers are not in the PRD yet. |
| Sign-in image | The second column of the sign-in screen | A brand setting (§4.8). A neutral default ships with the product. |
| Spot illustrations | Empty states, setup steps, error and no-access pages, completed steps | Composed from the icon set |
| Public page images | Hero, instructor, testimonial and image blocks | The institute, through the page editor (PRD LG-02) |

Image rules:

- Every image has a job: identify, preview, explain or set context. An image with no job is removed.
- Spot illustrations are composed from the icon set: a 48 px icon in grey lines on a tile in the subtle accent, so they follow each institute's brand. No illustrator is needed. A custom-drawn set in the same line style may replace them later, as one set.
- Each slot has a fixed shape: 1:1 for avatars and marks, 16:9 for covers and page previews, 4:3 for thumbnails in lists. An upload is cropped to its slot around a chosen focal point. It is never stretched.
- The product ships no stock photographs. Photographs come from the institute. The demo pack carries its own fictional, licence-cleared samples.
- While an image loads, its slot shimmers at the final size (§6.6). If it fails, the slot shows initials or an icon. The layout never moves.
- No text inside images. Text over an image sits on a scrim and meets contrast (§8).
- Every image has a text alternative. A purely decorative image is hidden from assistive technology.
- An image never carries information that is not also in text.
- Images are sized for their slot and load only when near the screen.

### 4.7 Motion tokens

- Duration tiers and easing curves are tokens, listed below.
- Every animation uses these tokens. Usage rules are in §6.5.
- An exit uses the tier one step quicker than its entrance.
- No spring or bounce easing.

Motion values:

| Token | Value | Used for |
|---|---|---|
| Duration: fast | 100 ms | Hover, press, toggle, tooltip |
| Duration: standard | 200 ms | Menu, popover, tab, badge change, fade |
| Duration: slow | 300 ms | Drawer, sheet, dialog, pane change, list reorder |
| Duration: emphasis | 400 ms | Chart draw-in only |
| Duration: highlight | 1000 ms | The fading highlight on a value or row that changed live |
| Duration: shimmer pass | 1500 ms, repeating | One pass of the shimmer across an element (§6.6) |
| Easing: enter | Cubic Bézier 0, 0, 0, 1 | Elements arriving |
| Easing: exit | Cubic Bézier 0.3, 0, 1, 1 | Elements leaving |
| Easing: move | Cubic Bézier 0.2, 0, 0, 1 | Elements moving or resizing on screen |
| Easing: linear | Linear | Progress indicators and shimmer |

### 4.8 Brand theming

The institute's identity is a setting, edited in the panel by an owner. It applies without a release.

| Setting | Applies to | Source |
|---|---|---|
| Displayed product name | Sidebar, sign-in, browser title, installed app name, system emails | PRD PROV-03 |
| Organisation name | Headers, documents, legal lines | PRD SET-09 |
| Logo | Sidebar, sign-in, public pages, emails, documents | PRD SET-09, RES-01 |
| Accent colour (one) | Admin panel | PRD SET-09 |
| Sender names and domain | Emails, hosted pages | PRD PROV-03 |
| Labels (for example counsellor or advisor, batch or cohort) | All wording | PRD §4A.3 |
| Regional profile | Number, date, currency formats | PRD §4A.2 |
| Brand kit: colours, fonts, cover and page styles, header, footer with legal-entity line, tone rules, banned wording | Public pages, emails, documents | PRD RES-01 |
| Square mark, used for the collapsed sidebar, favicon and installed app icon | Admin panel and public pages | Not in PRD |
| Sign-in image | Sign-in screen | Not in PRD |
| Support email, support phone or WhatsApp number, website address, social links | Public pages, emails and documents only | Not in PRD |

Rules for the admin panel:

- The product ships with a neutral default identity. Default accent: #1F3A56, a dark ink blue. Its derived set: hover #122D48, pressed #08233D, subtle #E6F2FE, label on accent #FFFFFF.
- One accent colour only. A second brand colour in the admin needs a PRD change.
- The institute supplies one colour. The system derives the full accent set from it by the method below.
- The accent is allowed on: the primary action, the selected navigation item, links, selection and progress indicators, and spot illustrations.
- The accent is never used for: status, body text, page or panel backgrounds, the focus indicator, chart status meaning.
- The focus indicator is a system colour, so it stays visible under any accent.
- Contrast is checked when the colour is saved, against every supported theme (§8). A failing combination is never shipped: the setting shows the check result and the adjusted colours before saving.
- If the accent is close to a status colour, nothing changes: status always carries text and an icon, and destructive actions are marked by label, style and confirmation.
- The brand setting has a live preview showing the shell, a primary button, a link, a status badge and a chart.
- Brand changes are versioned and audited like other business rules (PRD SET-05). Reset to default is available.
- Logo: fixed slot, shown on a neutral surface, never recoloured, stretched or cropped. With no logo, show the displayed name as text.
- Logo files: SVG (sanitised on upload) or PNG with a transparent background, at most 1 MB each. Two files: a horizontal logo and a square mark. Slots: 144 by 32 px in the sidebar, 240 by 64 px on sign-in, 32 by 32 px for the square mark. A PNG is at least twice its slot size. With no square mark, show the first letter of the displayed name on a neutral tile.
- No brand value is hard-coded anywhere: no institute name, logo, colour or wording in code, tokens or default content.
- No product attribution in the admin or on public pages. The About page shows the product version (PRD SET-11).

Accent derivation. Work in the OKLCH colour space. Keep the hue and chroma of the institute's colour and change lightness only.

1. **Base:** the colour as given. If its contrast against any light surface (raised, page, subtle) is below 3:1, lower its lightness until it reaches 3:1.
2. **Label on accent:** white, if it reaches 4.5:1 on the base. Otherwise the primary text colour, if that reaches 4.5:1. Otherwise lower the base's lightness until white reaches 4.5:1.
3. **Hover and pressed:** the base with lightness lowered by 0.05 and 0.09. Raise it by the same amounts instead when the label is the primary text colour. For a base darker than lightness 0.30, raise it too, and to at least 0.27 and 0.33.
4. **Subtle:** the same hue at lightness 0.955, with chroma capped at 0.035. Text on it uses the primary text colour.
5. **Accent text,** for links and accent-coloured icons: the base, with lightness lowered until it reaches 4.5:1 on every light surface and on the subtle accent.

The setting shows the colour as given beside the derived set, so the owner sees any adjustment before saving.

Rules for public surfaces:

- Hosted pages, emails and documents use the brand kit, not the admin look (PRD §12).
- Content and layout structure come from approved blocks and templates. The brand kit supplies the look. Authors and AI cannot override it (PRD §9.19).
- Accessibility rules in §8 apply to public surfaces too. A brand kit whose text or control colours fail contrast cannot be saved. The setting offers the nearest passing colour. Decorative colours are not checked.
- Embedded widgets take colours and fonts from the host page or the brand kit, and must stay legible on both light and dark host pages.

Acceptance rule: every screen is reviewed under at least two different brand configurations, such as the two fictional institutes of the partner demo (PRD §4A.7, item 7). It must look intentional in both.

---

## 5. Component selection and usage rules

### 5.1 General rules

- One component set throughout (PRD §12). Component base: shadcn/ui with Radix, pending PRD D-3.
- Never ship the base library's default theme. Every component is restyled with this document's tokens.
- Use an existing component. A new component or variant needs a documented need, all states in §6.1 and an entry in the component source.
- Every interactive element carries a test identifier (PRD §12).
- Every visible string comes from the wording catalogue (§7).
- Components do not set their own outer margins. The layout does.

### 5.2 Choosing a component

| Need | Use | Do not use |
|---|---|---|
| Main action of a view | One primary button | Two primary buttons |
| Secondary actions | Secondary buttons, then an overflow menu | A row of equal-weight buttons |
| Destructive action | Danger-styled button plus confirmation | The primary style |
| Choose one of a few options | Radio group or segmented control | A select hiding two options |
| Choose one of many | Select; combobox with search when the list is long | Radio lists that scroll |
| Choose several | Checkbox group or multi-select with visible chips | Hidden multi-select |
| Setting that applies immediately | Switch | Checkbox |
| Option saved with a form | Checkbox | Switch |
| Compare many records | Table | Card grid |
| Browse items that have a look, such as pages, templates, programmes and resources | Card gallery with a preview or cover image | A text-only table |
| Show a process, a flow or a part of a whole | A shaped visual (§5.8) | A plain bar chart when a natural shape exists |
| Work items through stages | Board | Table with a stage column only |
| Sections of one record | Tabs | Sidebar entries |
| Short create or edit, keeping context | Side panel on desktop, full-screen sheet on phone | A new page |
| Long or multi-step task | Full page or wizard | A dialog |
| Blocking decision | Dialog | Toast or banner |
| Extra, non-essential detail | Tooltip or popover | Tooltip for essential information |
| Result of a routine action | Toast, with undo where reversible | Dialog |
| Field problem | Inline message at the field | Toast |
| Page or system problem | Banner in the page or the system strip | Toast only |
| State of a record | Status badge: icon plus text | A coloured dot alone |
| Find anything, run an action | Global search and command palette | Deep menus |

### 5.3 Product components

These are product-specific and reused everywhere. Each has one design.

| Component | Rule |
|---|---|
| **Status badge** | Icon plus text from the status vocabulary (§6.3). Same status, same badge, everywhere. |
| **KPI tile** | Value, label, definition, date range, freshness. Shows "unavailable" with the last good time when data is missing. |
| **Action centre item** | What is wrong, which record, how long, one action. Links to the record. Clears when resolved. |
| **Approval card** | Exactly what will happen, reason, requester, expiry, approve and reject with note. |
| **Timeline entry** | Actor, time, event, result. Automated entries carry a "why" link. |
| **Actor marker** | Distinguishes person, automation, AI assistant and external client by icon and label. |
| **"Why" link** | Opens which recipe, which trigger, which version (PRD §12). |
| **Autonomy level control** | Shows level and name together (for example "L2 Approve"). A capped class shows the cap and the reason. |
| **Send preview** | What will go, to whom, on which channel, when, at what cost class. Shown before every send (PRD §12). |
| **Composer** | Shows what can be sent now on each channel and why not otherwise. Blocks what is not allowed. |
| **Blocked notice** | Reason (consent, hours, window, template, cap, provider), what happens next, the available action. |
| **Count preview** | The number of records affected, shown before any bulk action. |
| **Integration status row** | Status from a real check, last successful check, what breaks if down, reconnect and test. |
| **Freshness stamp** | Time of the last good data on any report, KPI or synced view. |
| **Kill switch** | Clearly separated from routine controls. Confirmation with a reason. Active state shown in the system strip. |
| **Presence indicator** | Who else is viewing or replying in a conversation (PRD INB-02). |
| **Environment marker** | Persistent marker in demo, sandbox, preview and development deployments. Test records are labelled as test. |

### 5.4 Navigation

- Sidebar rules in §3.2. Navigation labels come from the wording catalogue.
- Hide what a role can never use. Disable, with the reason, what is unavailable right now.
- The address bar is the state: filters, saved views, selected tab and open record can be shared and restored.
- Back returns to the previous view with its scroll position and filters intact.
- Breadcrumbs appear on nested pages, so the parent is one step away.
- Global search and the command palette reach any person, lead, student or page and run common actions. Shortcut: Ctrl+K on Windows and Linux, Command+K on macOS.
- On a phone, a bottom bar gives the main destinations (PRD §12). Five at most: the role's home, its two most-used destinations, notifications, and "More", which opens the drawer. The table below lists them per role.
- Notifications open the related record, not a generic page.

Bottom bar on a phone:

| Role | Destinations |
|---|---|
| Admin or owner | Home, Approvals, Inbox, Notifications, More |
| Sales lead | Home, Leads, Inbox, Notifications, More |
| Counsellor | Today, Leads, Inbox, Notifications, More |
| Marketing | Home, Campaigns, Pages, Notifications, More |
| Finance | Verification queue, Payments, Approvals, Notifications, More |
| Instructor or operations | Decided with the Phase 2 screens |

- A user with several roles gets the bar that matches their home view.

### 5.5 Forms

- One column for short forms. Two columns for long forms on desktop (§3.6).
- Label above the field. A placeholder is never the label.
- Required is the default. Mark optional fields with the word "optional". Do not rely on an asterisk alone.
- Help text sits under the label, in place. Not in a tooltip.
- Use the right input type and autocomplete purpose for each field.
- Validate format when the user leaves a field. Validate everything on submit. The server is the authority.
- On failure: keep everything the user typed, show the message at the field, and for long forms add a summary at the top and move focus to it.
- An error says what is wrong and how to fix it.
- Saving disables repeat submission and shows progress. Success appears only after the server confirms (PRD §18).
- Drafts save automatically. Show the save state: saving, saved, failed.
- Warn before leaving with unsaved changes when automatic saving does not apply.
- Secrets are entered once and never shown again in full (PRD SET-04). Restricted fields are masked.
- Amounts, phone numbers and dates use the regional profile's formats. Show a preview where a format is easy to confuse, such as day-first and month-first dates.
- Undo for routine actions. Typed confirmation for destructive or high-impact ones (PRD §12).
- Do not ask for the same information twice in one flow.

### 5.6 Tables and lists

- Saved views, column choice, filters in the address bar and bulk actions with a count preview on every list (PRD §12).
- Column order: identity first, status near it, numbers right-aligned, actions last.
- The header stays visible while scrolling. Sorting is visible and reversible.
- Truncate with an ellipsis and give access to the full value. Never truncate amounts or statuses.
- Row actions are visible or reachable by keyboard and touch. Never hover-only.
- Long lists are virtualised or paged. Show the total count and the current range.
- Selection persists across pages and states how many are selected.

### 5.7 Charts

- Charts answer one question each. The title states the question or the measure.
- When the data has a natural shape, use it (§5.8). Otherwise use bars and lines. Do not use pie or donut charts to compare categories.
- Every chart has a table view of the same data and a text summary for assistive technology.
- Label axes and units. Start bar charts at zero.
- Series are distinguished by more than colour: labels, markers or patterns.
- First-party figures and analytics-provider figures are shown separately and labelled (PRD LG-09).
- No three-dimensional effects and no gradient fills. No chart or shape that is not drawn from data.

### 5.8 Shaped visuals

A visual takes the shape of the thing it shows. This is what makes dashboards and reports engaging without decoration.

| Concept | Visual form | Drawn from |
|---|---|---|
| Sales funnel, from visit to enrolled | A funnel: centred bands that narrow stage by stage | Band width follows the stage count. The conversion rate sits between bands. |
| Pipeline by stage | A segmented flow bar above the board | Segment length follows the count in each stage |
| Source to outcome | A flow diagram, with a stream from each source to each outcome | Stream width follows the number of people |
| A person's journey | A stage track with the current stage marked | The person's stage history |
| Batch progress | A timeline with sessions as points and a marker for today | Session dates and completion |
| Attendance | A grid of students by sessions | One cell per session, with a symbol as well as colour |
| Seats in a batch or demo slot | A fill meter | Seats booked against capacity |
| Fees | A segmented bar: verified, pending, overdue | The amount in each state |
| Response deadline | A draining bar or ring that changes tone on breach | Time left against the deadline |
| Group approval | A row of approvers, each marked as they decide | Decisions made against decisions needed |
| Message delivery | A step track: sent, delivered, read | The states the provider reports |
| Sequence or automation | A step flow from trigger to outcome | The saved definition |
| Setup or import progress | A progress ring or bar with a count | Steps or rows done against the total |
| Trend on a KPI | A small trend line in the tile | The same period as the number |

Rules:

- The shape is drawn from the data. A fixed picture of a funnel, gauge or flow is prohibited.
- Exact values are labelled on or beside the shape. The shape is never the only way to read a number.
- A part too small to draw at scale is drawn at a minimum size and marked as not to scale.
- Every shaped visual keeps a table view and a text summary (§5.7).
- Colour follows meaning: status tones for states, the data set for categories.
- Parts respond to pointer, touch and keyboard. Focusing or tapping a band shows its figures and opens the records behind it.
- A shape may draw in once, in the direction of the process: a funnel fills from the top, a flow runs from source to outcome (§6.5).
- If a concept has no natural shape, use bars or lines. Do not invent a metaphor.
- One shared component per shape, used wherever that concept appears.

---

## 6. Interaction states and behaviour

### 6.1 Component states

Every interactive component defines all states that apply: default, hover, focus-visible, pressed, selected, disabled, read-only, loading, error, dragging, drop target.

- Hover never reveals something that is unavailable to keyboard or touch.
- Focus-visible is always shown and never removed.
- A disabled control states why, in adjacent text or on focus.
- Read-only looks different from disabled.

### 6.2 System states

From PRD §18. Every data view designs each state that can occur.

| State | Rule |
|---|---|
| **Loading** | Skeletons that match the final layout for lists, boards, inbox and dashboards. They shimmer (§6.6). Filters stay visible. No full-page spinner. A skeleton appears only when loading passes 200 ms, and then stays for at least 300 ms so it does not flash. |
| **Saving** | Disable repeat submission and show progress in the control. The element being saved shimmers until the server answers (§6.6). |
| **Empty: nothing yet** | Say what the screen is for and offer the first permitted action. |
| **Empty: filtered out** | Say that filters hide the results and offer to clear them. |
| **Empty: not connected** | Say which integration is missing and link to connect it. |
| **No access** | Explain without revealing whether the record exists. Offer a way to request access. |
| **Integration down or expired** | Last verified time, what is affected, how to reconnect, the manual alternative. Never "connected" because a credential is stored. |
| **Send or automation blocked** | Reason, what happens next, available action. Nothing is dropped silently. |
| **Action failed** | Keep the input. Say what to do. Offer the fallback. |
| **Duplicate or uncertain** | Show the candidates or the unknown state for review. Never resolve automatically. |
| **Partial success** | State how many succeeded and failed, and where the failures are. |
| **Background job** | Progress stays visible and survives navigation. The result is announced when done. |
| **Approval expired or rejected** | Tell the requester. State that nothing happened. |
| **Data unavailable** | Show the time of the last good data. Never zero. |
| **Offline** | Banner in the system strip. Drafts are kept locally until the connection returns. |

### 6.3 Status vocabulary

One vocabulary across the product, always text plus icon (PRD §12).

| Tone | Means | Examples from the PRD |
|---|---|---|
| Neutral | Inactive or not started | Draft, Off, Archived |
| In progress | Started, not yet confirmed | Scheduled, Queued, Accepted, Sent, Requested, Proof received, In review |
| Confirmed | Confirmed by the system that owns it | Delivered, Read, Verified, Approved, Connected |
| Needs attention | A person should look | Overdue, Needs attention, Blocked, Consent not recorded |
| Failed | Did not happen | Failed, Rejected |
| Unknown | Cannot be determined now | Unknown, Unavailable, Awaiting reconciliation |

Rules:

- The confirmed tone is used only for states confirmed by the owning system.
- These pairs are different states and never share a badge: scheduled and sent, accepted and delivered, sent and delivered, proof received and verified, credential stored and connected.
- Unknown has its own look. It is never shown as neutral, zero or success.
- Provider error text is shown with the failed state (PRD INB-06).
- The full status-to-tone map is below. It is kept with the wording catalogue.

Status-to-tone map:

| Area | Neutral | In progress | Confirmed | Needs attention | Failed | Unknown |
|---|---|---|---|---|---|---|
| Message | | Queued, Accepted, Sent | Delivered, Read | | Failed | |
| Integration | Not set up † | | Connected | Needs attention | Disconnected | Unknown |
| Payment request | | Requested, Proof received, Part paid | Verified | Expired | | |
| Approval | | Waiting † | Approved | Expired | Rejected | |
| Demo booking | Cancelled | Booked †, Rescheduled | Attended | | No-show | |
| Task | Open † | | Done | Overdue | | |
| Scheduled send | Cancelled | Scheduled | | Blocked | | |
| Background job or import | | Running †, Held for approval | Completed † | Partly failed | Failed | Awaiting reconciliation † |
| Page, form or template | Draft, Unpublished | Scheduled | Published | | | |
| WhatsApp template | Local draft | Submitted † | Approved | | Rejected | |
| Learner resource | Draft, Archived | In review | Approved | | | |
| Setup step | Skipped | | Done | Blocked | | |
| Consent | | | Recorded † | Not recorded | Opted out, Do not contact | |
| Report or KPI data | | | | | | Unavailable |

- Words marked † are not status words in the PRD. They are added to the wording catalogue.
- "Not set up" keeps a fresh deployment from showing every integration as broken. It needs adding to PRD SET-01.
- The failed tone also marks a hard stop: opted out and do not contact.
- Lead stages are not statuses. They are plain labels.

### 6.4 Action behaviour

| Risk of the action | Pattern |
|---|---|
| Routine, reversible | Do it. Confirm with a toast that offers undo. |
| Bulk | Show the affected count first, then confirm. |
| External send | Show the send preview, then confirm. |
| Destructive or high-impact | Dialog naming the object and the consequence. Typed confirmation. |
| Money, publish, access | Goes to the approval inbox where the policy requires it. The requester sees who must approve. |

- Optimistic updates are allowed only for routine, reversible writes. Never for sends, money, publishing or anything owned by another system.
- A toast never holds the only path to an action or the only record of an error.
- Undo window: 8 seconds, paused while the toast is hovered or focused. A toast with no action closes after 5 seconds.
- Live data updates in place without a refresh. New items never move content under the pointer or steal focus. When the user has scrolled away, show a "new items" control instead.
- Dragging always has an equivalent without dragging, usable by keyboard and single pointer.
- Keyboard shortcuts exist for the queue and common actions on desktop. They are listed in a help overlay. Single-key shortcuts can be turned off.

### 6.5 Motion

The product should feel alive and responsive. Motion is used wherever it helps the user see what changed.

Use motion for:

| Purpose | Examples |
|---|---|
| Feedback | Press, toggle, save confirmed |
| State change | A status badge moving from sent to delivered; a resolved item leaving the action centre |
| Position and origin | Drawer, sheet, side panel, pane change on a phone, a card moving between board columns |
| Liveness | A new message, feed entry or approval arriving; a KPI changing; presence |
| Progress | Skeleton to content, upload, import, a wizard step completing |
| Data in flight | Shimmer on whatever is being loaded, created, changed or removed (§6.6) |
| Flow and direction | A funnel filling from the top, a flow running from source to outcome, a timeline drawing forward (§5.8) |
| Small confirmations | A check mark drawing in, a tab marker sliding, a progress ring closing |
| Attention | A critical alert, once |

Rules:

- Every animation must answer "what changed?" or "where did it come from or go?". If it answers neither, remove it.
- Use only the motion tokens (§4.7). Exits are quicker than entrances.
- Motion never delays or blocks input. Any animation can be interrupted.
- Motion never shifts layout the user is reading or about to tap.
- A list that reorders animates the move so the user can follow it.
- A value that changes live updates in place with a brief highlight. Its digits may roll from the old value to the new one.
- No count-up from zero on load. It shows numbers that are not true.
- Charts may draw in once on first render. On a filter change they move between states. They do not replay.
- Content that belongs together appears together. No long staggered entrances. Sequence is allowed only where order is the meaning: a funnel, a flow, a timeline.
- No looping animation except progress, shimmer and presence. Anything that moves on its own for more than five seconds can be paused.
- Nothing flashes more than three times a second.
- Completion is acknowledged with restraint. No confetti, no celebration screens.
- If a device cannot keep an animation smooth, drop the animation.

Reduced motion:

- No information is conveyed only by animation (PRD §12).
- With reduced motion, movement and scaling are replaced by a fade or an instant change. Feedback, progress and state changes remain.
- Each user has a motion preference: follow the system setting (default), reduced, or full. An explicit choice outranks the system setting.

### 6.6 Shimmer for data operations

Every data operation shimmers the thing it affects, from the moment it starts until the server answers. Shimmer means "in flight, not yet confirmed".

| Operation | What shimmers | When the server answers |
|---|---|---|
| Load | A skeleton in the shape of the content | The content replaces it with no layout shift |
| Create | A placeholder in the final shape, where the new record will appear | The record replaces it, with a brief highlight |
| Update | The row, card or field being changed. Its content stays readable. | The new value shows, with a brief highlight |
| Delete or archive | The row or card, dimmed | It collapses. A toast offers undo where reversible. |
| Bulk action | Every affected row, with a running count in the bulk-action bar | Each row settles as it completes |
| Upload | The image or file slot at its final size, with progress | The image or file name appears |
| Background job | The job's row and its progress bar | The result is announced (§6.2) |

Rules:

- Only the affected element shimmers. One save never shimmers the page.
- Shimmer is never shown on confirmed content. It stops the moment the server answers.
- On failure the shimmer stops, the element returns to its last confirmed state, the input is kept and the error is shown (§6.2).
- The control that started the operation also shows progress and blocks repeat submission.
- Shimmer covers the product's own round trip only. Waiting on a provider or a person is a status (§6.3), not a shimmer.
- Changes made by other people or by automations use the live highlight (§6.5), not shimmer.
- One shimmer everywhere: the same sweep, the same speed, left to right.
- Values: base `grey-200`, sweep `grey-100`, one pass in 1500 ms. Over existing content the shimmer is a translucent layer, so the text stays readable.
- Timing: for a write, the shimmer starts at once and shows for at least 300 ms, so it is always seen. For a load, the 200 ms delay in §6.2 applies. After 5 seconds a text status joins the shimmer.
- Assistive technology is told when an element is busy, and when it is saved or has failed.
- With reduced motion, the shimmer is a still tint with a text status such as "Saving".
- Shimmer never blocks the rest of the screen. The user can keep working.

---

## 7. Content and microcopy guidance

### 7.1 Source and labels

- Every visible string comes from one wording catalogue (PRD §12). No text is written directly in a screen.
- Business terms are configurable. Never hard-code counsellor, batch, programme, demo or any stage name. Use the label for the deployment.
- The displayed product name and organisation name always come from settings.
- English only for now. Write so strings can be translated later: no text built by joining fragments, no meaning carried by word order alone.

### 7.2 Voice

- Neutral, plain, direct. Short sentences. Present tense. Active voice.
- Say what happened, why, and what to do next.
- No hype, no jokes, no apology rituals, no exclamation marks, no emoji.
- No blame. Describe the situation, not the user's mistake.
- Use the word staff use for the thing. One term per concept across the product.
- Plain words over technical ones. An error code may follow the message, never replace it.

### 7.3 Patterns

| Element | Rule |
|---|---|
| Buttons | Verb plus object: "Send payment request", "Verify payment". Never "OK", "Yes" or "Submit" alone. |
| Page titles | The name of the thing or the task. No welcome messages. |
| Confirmations | Name the object, the count and the consequence. The confirm button repeats the verb. |
| Errors | What is wrong, then how to fix it. Keep the input. |
| Empty states | One sentence on what the screen is for, then the first action. |
| Blocked actions | The reason in plain words, what happens next, what the user can do. |
| Toasts | State the completed result in past tense: "Lead assigned". |
| Help text | One sentence. What to enter, or what the setting changes. |
| Automated actions | State what the system did and link to why. |
| Destructive actions | State whether it can be undone. |

### 7.4 Truthful wording

- Use the exact status word for the state (§6.3). "Sent" never means "delivered".
- Never show a number when the data is unavailable. Say "unavailable" and give the time of the last good data.
- Label estimates, drafts, test records and simulated sends as such.
- AI-written content is labelled (§10).

### 7.5 Formats

- Formats follow the regional profile (PRD §12). For India: rupee amounts with Indian digit grouping, dates as day month year, times in IST.
- Show the time zone on scheduling screens.
- Recent times may be relative ("5 minutes ago") with the exact time available. Deadlines and money dates are always exact.
- Phone numbers are shown in one normalised format.
- Names and identifiers are never truncated in confirmations.

---

## 8. Accessibility requirements

Target: WCAG 2.2 level AA on every surface, admin and public (PRD §12, §17).

- **Contrast:** text at least 4.5:1; large text at least 3:1; interface components, focus indicators and meaningful graphics at least 3:1. This holds under every allowed accent colour and theme.
- **Colour:** never the only way to convey information.
- **Keyboard:** every function works from the keyboard. Focus order follows reading order. No keyboard trap.
- **Focus:** always visible, never hidden behind sticky headers, bars or overlays.
- **Skip link:** a way to jump past the shell to the main content.
- **Target size:** at least 24 by 24 CSS pixels for every pointer target. On touch devices: at least 44 by 44, and 48 by 48 for the one-tap actions in the Today queue, with at least 8 px between targets.
- **Names and roles:** every control has a visible label or an accessible name that matches its visible text. Icon-only buttons are named.
- **Structure:** one main heading per page, headings in order, landmarks for navigation, main content and search.
- **Forms:** labels are programmatically linked. Errors are identified in text, linked to the field and announced. Input purpose is declared for personal data fields.
- **Status messages:** toasts, save states, live updates and background results are announced without moving focus.
- **Overlays:** dialogs trap focus while open and return it on close. Escape closes. Content shown on hover or focus can be dismissed and can be hovered.
- **Dragging:** every drag action has a single-pointer and keyboard alternative.
- **Shortcuts:** single-key shortcuts can be turned off or remapped.
- **Time limits:** warn before a session or signed link expires where the user can act on it. Do not lose typed work.
- **Motion:** see §6.5. No flashing above three times a second. Auto-moving content can be paused.
- **Zoom and reflow:** usable at 200% text size and at a width of 320 CSS pixels without two-dimensional scrolling, except for data tables, boards and charts.
- **Orientation:** works in portrait and landscape.
- **Tables and charts:** tables have header cells. Charts and shaped visuals have a data table and a text summary.
- **Images:** every image has a text alternative. Decorative images are hidden from assistive technology. Text over an image meets contrast.
- **Authentication:** sign-in does not depend on memory or puzzle tests. Password managers and paste are allowed.
- **Language:** the page language is declared.
- **Testing:** automated checks on every screen, plus keyboard-only and screen-reader passes on critical journeys. Screen-reader passes use NVDA with Chrome on Windows, VoiceOver with Safari on iOS and TalkBack with Chrome on Android. Browsers are listed in §1.5.

---

## 9. Responsive behaviour

### 9.1 Tiers

Four tiers: phone, tablet, desktop, wide. Phone: below 640 px. Tablet: 640 to 1023 px. Desktop: 1024 to 1279 px. Wide: 1280 px and above. On the desktop tier the sidebar starts collapsed to icons. On the wide tier it starts expanded.

| Element | Phone | Tablet | Desktop and wide |
|---|---|---|---|
| Navigation | Drawer, plus the bottom bar | Drawer or collapsed sidebar | Sidebar |
| Workspace | One pane at a time | Two panes | Three panes |
| Table | Stacked rows showing priority fields | Fewer columns | Full columns |
| Board | One stage at a time, with a stage switcher | Horizontal scroll | All stages, horizontal scroll if needed |
| Side panel | Full-screen sheet | Side panel | Side panel |
| Dialog | Full-screen or bottom sheet | Dialog | Dialog |
| Primary action | Fixed at the bottom, in thumb reach | In the page header | In the page header |
| Filters | In a sheet, with active filters summarised | Collapsible bar | Visible bar |
| Charts and shaped visuals | Simplified, with the table view one tap away | Full | Full |
| Page columns | One | Up to two | Up to three |
| Forms | One column | One column | One or two columns |

### 9.2 Device priority by screen

| Priority | Screens |
|---|---|
| Complete on a phone | Today queue, person record, call outcome, inbox, approvals, notifications, action centre, payment request |
| Designed for desktop, usable on a phone | Lists, reports, settings, payment verification, run log |
| Edit on desktop; view and approve on a phone | Landing page editor, form editor, sequence and rule editors, import mapping, resource editor. Editing needs the desktop tier or wider. On smaller screens these open read-only, with preview, approve, publish and pause. |

### 9.3 Rules

- Design each screen for its priority device first, then adapt. Never shrink a desktop layout onto a phone.
- Every table defines its column priority for narrow widths.
- No hover-only controls. No information that exists only on wide screens.
- Call and WhatsApp buttons open the phone's own apps (PRD §12).
- Respect device safe areas when installed as an app.
- The on-screen keyboard never covers the focused field or the primary action.
- Layout responds to the width of its container, so panes and side panels adapt like screens.
- Public pages are designed for a mid-range phone on a mobile network first (PRD §17).
- Text does not shrink below the body size on a phone to fit content.

---

## 10. AI-specific UI patterns

AI arrives in later phases (PRD §9.17, §9.19, D-10, D-25). These rules apply from the first AI feature.

- **Label it.** AI-drafted content is marked as a draft by AI until a person accepts it. The label is text plus icon.
- **A person sends.** No AI draft is sent or published without a person's action. The control to send belongs to the person, not the AI panel.
- **Changes are proposals.** AI edits appear as proposed changes, accepted or rejected one by one. Rejecting changes nothing. Accepting creates a version.
- **Show sources.** A draft lists the references it used.
- **The AI cannot style.** It returns content only. Layout and look come from templates and the brand kit. The interface offers no control that suggests otherwise.
- **Acting goes through approvals.** An action proposed by an assistant appears in the approval inbox with the exact action, like any other request.
- **Same permissions.** The assistant never shows or does more than the signed-in user can. A refusal explains the limit.
- **Mark the actor.** Timeline, feed and audit entries distinguish person, automation, AI assistant and external client (§5.3).
- **Memory is visible.** A proposed memory rule ("remember this?") needs explicit approval. Every rule can be read, edited, switched off and deleted.
- **Checked content.** Technical content in an AI draft must be marked as checked before approval.
- **State uncertainty.** Where the AI is unsure or lacks data, it says so in the output. No confident filler.
- **Cost and limits.** Show budget use where a request counts against it. When AI is switched off, over budget or unavailable, say which, and keep the manual path working.
- **Kill switch.** The AI and external-client switch state is shown in the system strip when active.
- **Input.** A plain instruction box with examples of what can be asked. Show progress while generating. Generation can be stopped.
- **No AI decoration.** No sparkle motifs, gradients, glow or "magic" wording. AI features use the same components and tone as the rest of the product.
- **Works without AI.** Every screen with an AI feature is complete and usable with no provider connected.
- **Streaming.** Draft text appears as it is generated, with a stop control. Proposed edits appear only when complete. Assistive technology is told "generating" and "draft ready", not each word.
- **AI label.** A neutral-tone badge reading "AI draft" with the AI assistant's actor icon, and a dashed left edge on the drafted block until a person accepts it. After acceptance the label goes and the version history keeps the origin.

---

## 11. Anti-patterns and prohibited choices

### 11.1 Generic generated-app look

- Shipping the component library's default theme.
- Purple, indigo or rainbow gradients. Gradient text. Glow. Glass and blur effects.
- Large rounded cards with soft shadows for everything. Cards inside cards.
- Dashboards made of oversized hero numbers with decorative icons.
- Centred, narrow layouts for data screens. Wasted space around dense data.
- Stock photographs, blobs and background patterns. Images with no job (§4.6). Mixed illustration styles.
- A funnel, gauge or flow drawn as a fixed picture instead of from the data.
- Emoji as icons or in headings. Mixed icon sets.
- Marketing language inside the product: "supercharge", "seamless", "magic".
- Placeholder content: lorem ipsum, invented metrics, fake names in shipped screens.
- Dark-only or neon styling.
- Every screen looking like a different template.

### 11.2 Dishonest or unsafe interface

- Showing success before the server or provider confirms it.
- Showing zero, empty or "connected" when the truth is unknown.
- Using one badge for different states, such as sent and delivered.
- Dropping a blocked or failed action without telling the user.
- Merging, re-sending or re-charging automatically after an uncertain result.
- Hiding the reason for an automated action.
- Confirm dialogs for routine reversible actions, or none for destructive ones.
- Revealing in a no-access message whether a record exists.

### 11.3 Usability

- More than one primary action in a view.
- Hover-only controls. Tooltips holding essential information.
- Placeholder used as the label.
- Colour as the only signal.
- Full-page spinners. Layout that jumps when content loads.
- Errors shown only in a toast.
- Dialogs stacked on dialogs.
- Infinite scroll with no count and no way back to a position.
- Disabled controls with no explanation.
- Long forms in dialogs.
- More than three page columns. Multi-column forms on a phone.
- Truncated amounts, statuses or names in confirmations.

### 11.4 Motion

- Animation as decoration: parallax, floating elements, animated backgrounds.
- Count-up numbers on load.
- Bounce and spring on routine interface elements.
- Staggered entrance of every list row or card.
- Shimmer on confirmed content, or across a whole page for one save.
- Confetti and celebration screens.
- Animation that blocks input or replays on every visit.
- Auto-playing carousels.

### 11.5 Brand

- Hard-coding any institute's name, logo, colour, wording or price.
- Using the accent colour for status, body text, large backgrounds or the focus indicator.
- Recolouring, stretching or cropping a logo.
- Letting the brand change layout, spacing, type or behaviour in the admin.
- Applying the admin look to public pages, or a brand kit to the admin beyond logo, name and accent.
- Using a third party's brand colours as interface colours.

### 11.6 Process

- Inventing a token value, a component or a status that is not in the source.
- One-off styles on a single screen.
- New wording outside the catalogue.
- Designing only the happy path.

---

## 12. Canonical design references

Use these in this order. A reference informs behaviour. It never overrides this document.

| Reference | Use it for |
|---|---|
| [PRD.md](./PRD.md) §3, §12, §13, §17, §18 | Principles, UX rules, roles, performance targets, required states |
| [PRD.md](./PRD.md) §4A, §9.10, §9.19 | Branding, settings, brand kit |
| [PRD.md](./PRD.md) §11 | The screen list |
| [WCAG 2.2](https://www.w3.org/TR/WCAG22/) | Accessibility criteria |
| [WAI-ARIA Authoring Practices Guide](https://www.w3.org/WAI/ARIA/apg/) | Keyboard and screen-reader behaviour of each component pattern |
| [shadcn/ui](https://ui.shadcn.com/) and [Radix Primitives](https://www.radix-ui.com/primitives) (pending PRD D-3) | Component behaviour and accessibility baseline. Not appearance. |
| Building blocks in PRD §19.2 | Tables, command palette, charts, drag and drop, forms. Behaviour only. |
| Pattern references in PRD §19.2 (Chatwoot for inbox, Twenty for CRM, Cal.com for booking) | Interaction patterns only. Do not copy code or visuals. |
| Token file, shared components folder and in-app component gallery | The working copy of values and components. Paths are recorded in the header at Phase 0. |
| Visual benchmarks: Linear, Stripe Dashboard, GitHub | The quality bar: Linear for density and keyboard use, Stripe Dashboard for tables and money states, GitHub for neutral, status-rich lists. Measure against them. Do not copy them. |
| Starter pack and demo pack | Realistic content and brand configurations for design review |

SaaSUniverse is feature inspiration only (PRD §22.1). It is not a visual reference.

---

## 13. Preflight checklist before generating UI

Complete every item before designing or generating a screen. Stop and ask if an item cannot be answered.

**Requirement**

- [ ] The PRD requirement identifiers for this screen are listed.
- [ ] The roles that can open it, and what each may see and do, are known (PRD §13).
- [ ] The priority device is known (§9.2).

**Structure**

- [ ] The page archetype is chosen (§3.5).
- [ ] The column layout is chosen, with its folding order (§3.6).
- [ ] Where the data has a natural shape, a shaped visual is planned (§5.8).
- [ ] Each image slot has a job, a source, a shape and a fallback (§4.6).
- [ ] The single primary action is named.
- [ ] The content order follows urgency (§3.1).
- [ ] Every component comes from §5. Any new component is approved first.

**States**

- [ ] Loading, each kind of empty, error, no access, partial, unknown and offline states are listed (§6.2).
- [ ] Every status shown maps to the status vocabulary (§6.3).
- [ ] Every data operation on the screen is listed with what shimmers (§6.6).
- [ ] The risk class of every action is known, with its confirmation pattern (§6.4).
- [ ] Hidden versus disabled is decided for each restricted control (§5.4).

**System**

- [ ] Every value needed exists as a token. Nothing marked [NEEDS TEAM INPUT] is guessed.
- [ ] All wording is in the catalogue. Configurable labels are used.
- [ ] No institute name, logo, colour or wording is hard-coded.
- [ ] Formats come from the regional profile.

**Interaction**

- [ ] Each planned animation has a stated purpose and a reduced-motion form (§6.5).
- [ ] Keyboard order, shortcuts and focus handling are planned.
- [ ] The narrow-width layout is planned, including table column priority.
- [ ] Content for review comes from the demo pack, not placeholders.

---

## 14. Final UI QA checklist

A screen is not done until every applicable item passes.

**Consistency**

- [ ] Only tokens are used. No raw colour, size, spacing, radius, shadow or duration.
- [ ] Only components from the shared set are used, with no local restyling.
- [ ] One primary action. One icon set. No emoji.
- [ ] The screen matches its archetype.
- [ ] Nothing in §11 is present.

**Brand**

- [ ] Reviewed under two different brand configurations. It looks intentional in both.
- [ ] Layout, spacing and type are identical across brands.
- [ ] The accent appears only where §4.8 allows.
- [ ] Displayed name, logo and labels come from settings.

**Truth and states**

- [ ] Every state in §6.2 that can occur is designed and reachable in testing.
- [ ] No success is shown before confirmation. No zero is shown for unknown.
- [ ] Every status is text plus icon, from the vocabulary.
- [ ] Automated actions show why, and offer stop or undo where reversible.
- [ ] Sends show the send preview. Bulk actions show the count.
- [ ] Numbers show definition, date range and freshness.
- [ ] Every load, create, update, delete and upload shimmers the affected element until the server answers, and nothing else.
- [ ] Shaped visuals are drawn from the data, labelled with exact values, and have a table view.
- [ ] Images have text alternatives, fixed shapes and fallbacks.

**Content**

- [ ] All text is from the catalogue, in sentence case, in the product voice.
- [ ] Buttons are verb plus object. Errors say what is wrong and how to fix it.
- [ ] Amounts, dates, times and phone numbers follow the regional profile.

**Accessibility**

- [ ] Contrast passes for text, controls and focus, under both brand configurations.
- [ ] Every function works by keyboard. Focus is visible and never hidden.
- [ ] Controls have names. Fields have linked labels and announced errors.
- [ ] Status messages are announced. Overlays manage focus.
- [ ] Targets meet the minimum size. Dragging has an alternative.
- [ ] Usable at 200% text size and at 320 CSS pixels wide.
- [ ] Automated accessibility checks pass.

**Responsive**

- [ ] Checked at every tier. Nothing is lost or hover-only on a phone.
- [ ] The primary action is reachable on a phone. The keyboard covers nothing essential.
- [ ] Tables, boards and charts follow §9.1.
- [ ] Columns fold in the planned order. Forms are one column on tablet and phone.

**Motion and performance**

- [ ] Every animation has a purpose and uses motion tokens.
- [ ] With reduced motion, nothing is lost and nothing moves.
- [ ] No layout shift on load, live update or image load.
- [ ] Lists load and routine saves complete within the PRD §17 targets.

**Engineering hand-off**

- [ ] Every interactive element has a test identifier.
- [ ] Filters, views and selected records are in the address bar.
- [ ] Any new token, component, status or wording is added to its source and to this document.

---

## Appendix A. Approved values

The design owner approved every value below on 17 December 2026. Each was open in version 0.1 and recommended in version 0.2 or 0.3. To change one, change it in its section and here, and raise the version.

| Area | Decision in brief | Section |
|---|---|---|
| Source files | The repository is the source: token file, components folder, in-app gallery | Header, §12 |
| Platforms | Two latest versions of the main browsers; iOS 16.4 or later; no native apps | §1.5 |
| Navigation | Nine sidebar entries in three groups; a five-item bottom bar per role; Ctrl+K or Command+K | §3.2, §5.4 |
| Layout | 4, 8, 12 and 12 columns; one-column forms 640 px, two-column forms 960 px, reading 720 px; column splits of 8 and 4, 6 and 6, 3-6-3 and 4-4-4; compact or comfortable density per user | §3.3, §3.4, §3.6 |
| Tokens | Hyphenated names: category, role, variant, state | §4.1 |
| Colour | Neutral grey scale; six status tones; six-series chart set; no dark theme in Phase 1; colour only on tags | §4.2 |
| Typography | Source Sans 3 and Source Code Pro; five sizes, two weights | §4.3 |
| Spacing and size | 4 px base unit; 32 px default control; 36 px compact row | §4.4 |
| Shape | Radius 2, 4, 6 and 8 px; three elevation levels; seven layers | §4.5 |
| Icons and imagery | Tabler Icons, outline, 1.5 px stroke; spot illustrations composed from the icon set; image shapes 1:1, 16:9 and 4:3; a sign-in image setting | §4.6, §4.8 |
| Motion | 100, 200, 300 and 400 ms; no spring; 8-second undo; 200 ms skeleton delay; shimmer pass 1500 ms, at least 300 ms on a write, text status after 5 seconds | §4.7, §6.2, §6.4, §6.6 |
| Brand | Default accent #1F3A56; derivation in OKLCH; SVG or PNG logo plus a square mark; contact fields; no attribution; a failing brand kit is blocked | §4.8 |
| Status | Full status-to-tone map, with new status words marked † | §6.3 |
| Accessibility | 44 px touch targets, 48 px for one-tap queue actions; NVDA, VoiceOver, TalkBack | §8 |
| Responsive | Tiers at 640, 1024 and 1280 px; editors need the desktop tier | §9.1, §9.2 |
| AI | Streamed drafts with a stop control; "AI draft" badge with a dashed edge | §10 |
| References | Linear, Stripe Dashboard and GitHub as quality benchmarks | §12 |

Approved here, but needs a PRD change before it is built:

- Cover images for programmes and batches (§4.6).
- The sign-in image, square mark and contact fields as brand settings (§4.8).
- The "Not set up" integration status and the other status words marked † (§6.3).

How the values were checked, on 17 December 2026:

- **Colour contrast.** Every text, border, status and chart colour was computed against the three light surfaces. All meet the ratios in §8.
- **Accent derivation.** The method was run on twenty colours, including yellow, white, black, pink and lime. Every derived set met the ratios in §8.
- **Chart colours.** The set was compared under simulated protanopia, deuteranopia and tritanopia. Its closest pair is at least as far apart as the closest pair of the Okabe-Ito reference set.
- **Typefaces.** The font files were inspected. Both contain the rupee sign, have equal-width digits by default and carry the SIL Open Font License.
- **Icons.** Tabler Icons was checked for WhatsApp and Instagram icons and for its MIT licence.
- **Not checked.** How the values look together on a real screen, and the column splits, image shapes and shimmer timing, which can only be judged in use. Review them in the component gallery once it exists, and correct this document where a value fails there.
