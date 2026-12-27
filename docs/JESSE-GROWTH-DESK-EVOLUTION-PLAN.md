# Jesse Growth Desk Evolution Plan

**Status:** Product direction approved; this document update authorizes no application changes.

**Prepared:** 2026-11-29

## 1. Purpose and recommendation

Jesse Growth Desk already contains a substantial local-first prospecting and sales workflow. The simplest evolution is to add a small opportunity and product-development layer that reuses the existing campaign, research evidence, products, and manual AI handoff. It should connect those records instead of creating a second prospecting system or six independent top-level modules.

Recommended structure:

1. **Dashboard** — retain as the workspace overview and next-action entry point.
2. **Foundation & Discovery** — add one personal foundation profile with reusable entries for capabilities and interests; connect it to audience research and documented problems.
3. **Opportunities** — present transparent, evidence-linked intersections between the profile and audience problems, with validation questions and uncertainty.
4. **Product Studio** — add a product charter and staged outline/development tasks, linked to an opportunity and then to an existing product record.
5. **Growth** — retain the existing prospect pipeline, outreach, conversations, and sales workflow as one connected area.
6. **Settings** — retain local backup/import and Gmail controls.

Keep **AI Workbench** available as a shared manual handoff tool from relevant records. Keep **Research Review** as the single approval gate for externally generated prospect research. These can be contextual actions inside the new journey, while preserving their existing behavior and records.

## Approved Product Direction

- Retain **Dashboard** and **Settings** and adopt **Foundation & Discovery → Opportunities → Product Studio → Growth**.
- Use one personal foundation profile containing multiple reusable entries. Distinguish demonstrated skills and experience from interests and skills the user wants to develop. Capture knowledge, practical abilities, past work, examples, problems understood, constraints, and preferred working methods.
- Use the explicit opportunity statuses **Exploring**, **Needs Evidence**, **Testing**, **Supported by Evidence**, and **Rejected**. A person reviews the evidence and decides the status; no numerical score or automatic threshold declares an opportunity validated.
- Keep Product Studio local-first. Its initial scope is product charters, outlines, modules, and development tasks, supporting different digital product formats rather than assuming ebooks or courses.
- Start implementation with additive data types, normalization, and old-backup compatibility before building new UI.
- Preserve all current records and IDs, functionality, JSON backup compatibility, load-failure protections, Free-first rules, and Gmail safeguards. No paid APIs, hosting, or required cloud services.

## Approved Interface Direction and Design Specification

### Visual direction

Use **Direction A — Premium Minimalist Workspace**. Provide both light and dark appearances with a visible theme switcher. The interface is desktop-first and responsive, using deep indigo as the primary brand color, restrained violet accents, clean typography, consistent Lucide icons, spacious layouts, subtle borders, and minimal decorative animation. Build one coherent business workspace through shared components and interaction patterns; do not create separate visual systems for individual sections.

### Approved information architecture

1. **Dashboard**
2. **Foundation & Discovery**
3. **Opportunities**
4. **Product Studio**
5. **Growth**
6. **Settings**

**Growth** organizes the existing Campaigns, Prospects, Pipeline, Research Review, Outreach, Conversations, and Sales capabilities. They may appear as Growth sub-navigation, tabs, or clearly grouped tasks, while their records, safeguards, and workflows remain intact. **AI Workbench** remains a shared contextual capability available from relevant workflows, such as research, opportunity validation, charter drafting, and reply analysis; it is not an additional duplicate destination in primary navigation.

### Screen specifications

- **Dashboard:** business overview, next actions, progress, and recent activity. Distinguish recorded results from targets and calculated summaries. Provide links into the relevant workflow.
- **Foundation & Discovery:** personal profile with reusable entries; demonstrated skills and experience visibly distinct from interests and skills to develop; knowledge, practical abilities, past work/examples, problems understood, constraints, and preferred working methods. Include audience research, problem findings, and evidence with clear provenance.
- **Opportunities:** opportunity cards showing capability/problem relationships, supporting evidence, uncertainty, unresolved questions, validation notes, and the explicit statuses Exploring, Needs Evidence, Testing, Supported by Evidence, and Rejected. Status changes are user decisions; no score threshold declares validation.
- **Product Studio:** product overview and links to its opportunity; editable charter; flexible product format; format-appropriate outline, modules/components, and development tasks. Keep it local-first.
- **Growth:** organize the existing CRM workflow for campaigns, prospects, pipeline, research review, outreach, conversations, and sales. Keep research review, prospect qualification, Gmail sync, and send approval distinct and unchanged in behavior.
- **Settings:** appearance and theme switcher, local backup/export/import, AI handoff configuration, and Gmail controls. Keep AI handoff manual and Gmail permissions/sending safeguards visible and understandable.

### Shared design system

Both themes use the same components, layout, semantics, and interaction behavior. Theme changes adjust design tokens only; do not maintain separate screen implementations.

#### Color tokens

Use CSS custom properties or an equivalent centralized token layer. These values are initial design targets and may be tuned for contrast during implementation.

| Token | Light appearance | Dark appearance | Use |
| --- | --- | --- | --- |
| `--color-canvas` | `#F6F7FB` | `#11131B` | Application background |
| `--color-surface` | `#FFFFFF` | `#191C27` | Cards, panels, dialogs |
| `--color-surface-raised` | `#FFFFFF` | `#202434` | Menus, popovers, raised surfaces |
| `--color-text` | `#20243A` | `#F2F3FA` | Primary text |
| `--color-text-muted` | `#69708A` | `#A9AFC3` | Supporting text |
| `--color-border` | `#E3E6F0` | `#30364A` | Dividers and outlines |
| `--color-primary` | `#303A78` | `#929CF4` | Primary actions and active navigation; deep indigo brand remains visible in both themes |
| `--color-primary-strong` | `#252E65` | `#7884E8` | Hover/pressed primary action |
| `--color-accent` | `#7864C8` | `#A18DEB` | Restrained violet emphasis |
| `--color-success` | `#24704F` | `#70C99B` | Success state |
| `--color-warning` | `#94600D` | `#E7B85F` | Caution and needs-evidence state |
| `--color-danger` | `#A13B4A` | `#F08A98` | Destructive/error state |
| `--color-focus` | `#7160D5` | `#A99AFB` | Keyboard focus ring |

Use semantic tokens instead of hard-coded colors in components. Keep text/background contrast readable; status must never be communicated by color alone.

#### Typography and spacing

- Use a clean system sans-serif stack for low resource use and reliable local rendering. Use one family throughout the workspace.
- Establish a consistent hierarchy: page title 28–32 px, section heading 18–22 px, card heading 15–17 px, body 14–16 px, supporting text 12–13 px, and compact metadata no smaller than 11 px where practical.
- Use a 4 px base spacing scale (4, 8, 12, 16, 24, 32, 40, 48). Prefer 16–24 px internal card padding, aligned form gaps, and generous separation between sections.
- Use moderate corner radii and subtle borders. Reserve shadows for overlays or clearly raised surfaces rather than applying them to every panel.

#### Navigation and page frame

- Desktop: persistent left sidebar with brand, six primary destinations, grouped Growth sub-navigation, and a visible appearance switcher; a compact page header carries the current section title and relevant actions.
- Keep search or global actions in the header only where already useful; avoid duplicating navigation links inside page content.
- Mobile/tablet: collapse the sidebar to an accessible drawer or compact navigation control. Keep the page title and primary action reachable, and prevent tables or forms from forcing the viewport wider than the device.
- Use consistent active, hover, pressed, disabled, and keyboard-focus states. Lucide icons share size, stroke weight, alignment, and accessible labels; decorative icons are hidden from assistive technology.

#### Reusable components and states

- **Cards/panels:** shared surface, border, padding, heading, and optional footer/action slot. Use cards for opportunities and summaries; use rows/tables where comparison is clearer.
- **Buttons:** consistent primary, secondary, quiet, and destructive styles. Primary actions are limited to one main action per view or dialog where possible. Destructive and external actions require clear labels and the existing confirmation rules.
- **Inputs:** consistent labels, help text, required markers, error text, control height, focus ring, and disabled state. Do not use placeholder text as the only label.
- **Tables/lists:** aligned columns, readable row spacing, clear empty state, responsive overflow strategy, and visible sorting/filter state where those controls exist.
- **Dialogs:** shared title, description, content, and action layout; trap focus, support Escape where safe, and return focus to the trigger. Confirm destructive actions and Gmail sends using the existing approval requirements.
- **Navigation:** shared primary item, Growth sub-item, active marker, icon treatment, and accessible selected state.
- **Status badges:** consistent shape and type scale for opportunity, research, prospect, conversation, and product statuses. Pair color with text/icon. Keep their distinct meanings; do not collapse research review, prospect qualification, and opportunity validation into one status system.
- **Progress indicators:** use for real measured completion or explicitly named targets only. Show numerator/denominator or descriptive label and do not imply validation, market demand, or buying intent.
- **Empty states:** explain what is absent and offer a relevant next action without generating fake examples or records.
- **Error states:** state what failed, whether data was saved, and a safe recovery action. IndexedDB load failure must not silently show an empty workspace as if it were new.
- **Success states:** confirm the specific completed local action and only claim external success after the external service confirms it.
- **Loading states:** use restrained inline indicators/skeletons for real work; preserve context and avoid decorative animation.

#### Responsive behavior and theme persistence

Use a fluid content area with readable maximum widths for forms and long text; allow dense data views to adapt through stacked fields or intentional horizontal scrolling within their panel. At narrower widths, reduce grid columns, stack paired controls, move sidebar navigation into a drawer, and keep dialogs within the viewport. Maintain usable touch targets and keyboard access.

Persist the user's light/dark/system preference in local application storage, preferably the existing IndexedDB settings record to avoid a second preference store. If a pre-render theme flash requires an early preference read, keep any duplicate lightweight preference synchronized and non-sensitive. Default to the operating-system appearance when the user selects “System”; retain the explicit switcher in Settings and the shared application frame. Never store Gmail credentials or tokens as part of theme preference handling.

The approved interface direction guides future UI implementation; it does not authorize changing current routes or application behavior in this documentation task.

## 2. Evidence and limits

This report separates three kinds of statements:

- **Current implementation finding:** observed in the current source files and configuration in the project folder.
- **Public-site observation:** visible on Synthesise AI’s public marketing page, not an examination of its private application.
- **Recommendation / inference:** proposed direction for Jesse Growth Desk, not a claim about Synthesise AI’s internal design.

The requested REA browser scenario could not be completed: the available REA browser launcher required a Chromium executable that was not present at its advertised path, and no connected page target was available for passive inspection. The public page was therefore reviewed through a text rendering of the official site. No login, private account, or proprietary implementation was accessed. This limits Synthesise AI observations to public marketing descriptions and navigation labels.

### Synthesise AI: publicly observed

The public home page presents the product as a guided digital-product creation service. It explicitly describes identifying a “Unique Value Zone” where audience struggles intersect with a user’s skills and knowledge; creating a step-by-step product charter; and a signposted process for product creation. It also claims AI-powered synthesis and a framework for organizing expertise into products. The page links to Login and Get Started but does not expose the authenticated onboarding questions, evaluation rubric, charter fields, development workspace, or end-to-end interaction sequence.

The public page advertises paid access (including a one-time price on the page when reviewed). That commercial offer is not a proposed dependency for Jesse Growth Desk. No claims are made here about Synthesise AI’s algorithms, data model, quality, or private product behavior.

Source reviewed: [Synthesise AI official website](https://synthesise.ai/) (public home page, reviewed 2026-11-29). The descriptions above are public claims from that page, not independently tested outcomes.

## 3. Current project architecture and functionality

### Application shape

- **Frontend:** React 18, TypeScript, Vite, Tailwind CSS, and `lucide-react`.
- **Local browser data:** `src/db.ts` stores the workspace as one serialized state record in IndexedDB database `jesse-growth-desk`, version 1. The state contains products, prospects, drafts, sales, campaigns, research batches/leads, conversations, and settings.
- **Recovery:** JSON export/import runs through the app and `safeImport`; compatibility normalization supplies defaults for newer optional arrays and fields. Gmail credentials are not part of this workspace backup.
- **Local Gmail service:** Node.js server in `server/gmailBackend.mjs`, started alongside Vite by `scripts/dev.mjs`. OAuth refresh credentials and stored client secret use macOS Keychain via `@napi-rs/keyring`; the app communicates with this local service. The Gmail connection uses separate send and read-only scopes. Read synchronization accepts known saved Gmail IDs rather than searching the inbox.
- **Dependencies:** no AI API SDK or hosted database dependency is present. Existing runtime dependencies are React, React DOM, Lucide, and the Keychain binding; TypeScript/Vite/Tailwind are development/build tools.

### Existing navigation and purpose

| Area | Current purpose and implementation | Recommendation |
| --- | --- | --- |
| Dashboard | Overview of target, qualified prospects, follow-ups, revenue, and quick actions. | Preserve; evolve to show evidence-backed opportunity and product-development next steps without presenting estimates as outcomes. |
| Products | Manage general commercial offerings (the `Product` type is retained for compatibility and has offering types). Holds description, price, URL, audience, problem, buyer characteristics and related details. | Preserve data and IDs. Extend product development through linked charters/outlines rather than overloading product fields. |
| Discovery | Campaigns select offering(s), countries, target, categories, and audience; shows research/prospect progress and routes into Workbench. Daily target is stored once at workspace settings level. | Extend into an initial Foundation & Discovery journey; keep campaign targeting and global daily-target semantics distinct. |
| Pipeline | Prospect records and stages: Potential, Qualified, Interested, Buyer. Qualification UI requires public email/source and relevance evidence for qualified-or-later states. | Preserve distinctions and approval safeguards. Make discovery/research/qualification visibly distinct in any evolution. |
| AI Workbench | Generates task prompts for seven tasks using selected campaign/product/prospect context and global target where relevant; user copies prompt, opens ChatGPT or Perplexity/configured tool, and pastes output back. It does not itself conduct live research. | Preserve manual handoff. Invoke it contextually for audience synthesis, opportunity validation, charter drafting, and current tasks; label AI suggestions as unverified. |
| Research Review | Parses pasted provider output into research batches/leads. Users review exact email source, evidence, relevance, activity, uncertainty and duplicates before qualifying a prospect. | Preserve as the single research approval gate. Do not create a competing “AI verified” or “discovery qualified” state. |
| Outreach | Holds editable drafts and follow-up state. Normal send is gated by prospect qualification evidence, reviewed recipient/content, confirmation, and Gmail result; ambiguous outcomes are treated cautiously. | Preserve; connect product charter/product context where useful without bypassing individual send approval. |
| Conversations | Stores local conversation history; supports manually recorded messages and manual Gmail sync restricted to known thread/message IDs. Matches can remain unmatched or need review. No auto-send or auto-qualification. | Preserve local records, read-only sync, manual matching, and explicit Gmail sending approval. |
| Sales | Records sales tied to products and prospects; shows revenue/conversion summaries. | Preserve and link sale learnings to product/opportunity as optional evidence, not proof of demand by itself. |
| Settings | Workspace JSON backup/import, daily target and AI tool configuration, Gmail connection, reply-sync permission and test-send controls. | Preserve; do not add duplicate target or AI-provider settings. |

### Relevant implementation paths

- App navigation, workspace loading, persistence orchestration and page composition: `src/App.tsx`.
- Core types, IndexedDB load/save, record normalization, JSON import and conversation-sync persistence: `src/db.ts`.
- Prompt templates and campaign-aware prompt assembly: `src/aiPrompt.ts`.
- Research extraction, URL normalization, evidence checks, duplicate resolution and qualification: `src/research.ts` and `src/ResearchReview.tsx`.
- Gmail conversation merge/send helpers: `src/conversationUtils.ts`; Gmail API parsing: `src/gmailApi.ts`; frontend local-service session: `src/useGmail.ts`; local OAuth/Gmail service: `server/gmailBackend.mjs`.
- Qualified-prospect email editor: `src/EmailEditor.tsx`; conversation UI: `src/Conversations.tsx`; technical test email settings: `src/GmailTestSettings.tsx`.
- Deterministic evidence-linked offering recommendation and personalized draft preparation: `src/offeringEngine.ts`.
- Existing verification files cover backup compatibility, campaign prompt behavior, OAuth configuration, and recommendation engine behavior under `tests/`.

## 4. Preserve, improve, consolidate, and avoid

### Preserve

- IndexedDB as the local workspace store and JSON export/import as the recovery path.
- Existing product, campaign, prospect, research, outreach, conversation, sale, and Gmail records and their IDs.
- User-reviewed evidence, exact public email source URL, uncertainty, duplicate review, and separate qualification process.
- Gmail minimum scopes, read-only reply synchronization only against known saved threads/messages, and an explicit review/approval step for every outbound email.
- The free-first principles in `docs/ARCHITECTURE-PRINCIPLES.md`: local deterministic logic, manual ChatGPT/Perplexity handoff, no required paid APIs, no automatic bulk send, and no unsupported claims.

### Improve

- Give the user one guided starting point to record their own capabilities, then connect those records to audience/problem evidence.
- Carry source links and confidence/uncertainty through from audience research to opportunities, product charters, and products.
- Make local calculated matches explainable: show which user-entered skills and which evidence-backed audience problems contributed to the match.
- Keep evidence provenance consistent when users revise an audience finding or mark an opportunity as rejected, uncertain, or worth validating.
- Use the existing prompt builder and manual review route instead of adding an AI service integration.

### Consolidate carefully

- **Discovery, Workbench, and Research Review** overlap around campaigns and research, but serve different stages. Keep the distinction: Discovery frames a campaign; Workbench prepares a prompt; Research Review checks imported evidence and approves eligible records. A future UI may place these actions together in one guided workspace without merging their data states.
- **Products and offering recommendations** share generalized commercial-offering records. Continue to use the current product/offering identity; charters should link to it rather than make a second product catalog.
- **Prospect pipeline and research leads** are intentionally different records: unreviewed research leads are not pipeline prospects. Preserve the approval boundary.
- **Outreach and Conversations** have different responsibilities. Keep draft approval/sending in Outreach and conversation history/sync in Conversations, with shared draft/thread links.

### Could be simplified later, but not removed in this proposal

There is no proven unused feature in the inspected source that should be deleted. The present navigation exposes ten destinations, and the main app orchestrates many workflows in `App.tsx`; this can make the experience feel fragmented and the central component difficult to change. Prefer grouping and contextual entry points before code extraction or removal. The user specifically prohibited removing existing features.

## 5. Proposed coherent user journey

1. **Record the foundation.** One editable profile contains multiple reusable entries. Each entry has a type that distinguishes demonstrated skills/experience, knowledge, practical abilities, past work and examples from interests and skills the user wants to develop. Also capture problems understood, constraints, and preferred working methods. Treat these as user-provided information, not verified credentials.
2. **Describe an audience and its problems.** Reuse campaign context and the existing research handoff. Capture audience segment, problem statement, source URL, observed evidence, date/context, and uncertainty. Keep public evidence, user assumptions, AI suggestions, and actual customer feedback as distinct evidence types. A public discussion or AI-generated report may suggest a problem to investigate; neither proves buying intent.
3. **Review opportunity intersections.** A local deterministic matcher may find relationships between foundation entries and audience problems. Explain which capabilities relate to which problem, link the evidence, surface uncertainty and unresolved questions, and show why the match appeared. A keyword match is a calculated suggestion, not AI and not proof of need, demand, or buying intent.
4. **Validate uncertainty.** Use structured questions and reusable checklists for who experiences the problem, how often, current alternatives, cost/impact evidence, buying constraints, customer feedback, and what would disconfirm the idea. Record sources, feedback context, assumptions, and open questions separately. The user assigns one of the five approved statuses; no automatic score or threshold changes it.
5. **Create a product charter.** Start from a reviewed opportunity and a reusable template: intended audience, evidence-backed problem, proposed outcome, scope, exclusions, format, prerequisites, delivery steps, assumptions, risks, and success measures. Support multiple digital formats (for example, templates, toolkits, workbooks, audio, video, software, or mixed-format products) without treating this list as fixed categories. Mark generated text as a draft suggestion until edited and approved.
6. **Plan and develop the product.** Turn the charter into an outline, modules/components appropriate to its format, and small development tasks, with status, notes, and optional links to local files. Keep development records local; do not require cloud document services.
7. **Move to growth when ready.** Link the approved product to a campaign, then use existing prospect discovery, Research Review, Pipeline, approved outreach, Conversations, and Sales. A new product concept must not automatically create a campaign, prospect, or sales claim.

## 6. Free-first intelligence architecture

Use a layered approach and label output origin:

| Output type | First implementation | UI label / limitation |
| --- | --- | --- |
| Foundation entries | Structured local forms distinguishing demonstrated capability from interest/development goals | “User entered”; examples and work history are user-provided and not independently verified. |
| Public evidence | User-pasted/manual findings with exact source URLs and reviewed through the appropriate evidence workflow | “Public evidence”; source capture does not prove the interpretation or buying intent. |
| User assumptions | Explicitly recorded hypotheses and estimates | “User assumption”; never merge silently into sourced facts. |
| Customer feedback | User-recorded feedback with date/context and source or interaction type where available | “Customer feedback”; preserve the person's actual words where appropriate and distinguish a stated opinion from a purchase. Feedback alone does not establish broader demand. |
| Matches, sorting, totals, reminders | Local JavaScript and deterministic rules | “Calculated match” with visible inputs; explain capability/problem relationship, evidence, uncertainty, and unresolved questions. Not AI or proof of demand. |
| Summaries, concepts, charters and task suggestions | Existing manual ChatGPT/Perplexity handoff; user reviews and edits pasted result | “AI suggestion · unverified”; availability/usage follow each tool’s free-plan limits; no unlimited access is assumed. An AI report is not evidence of buying intent. |
| Optional local model | Evaluate only after profiling target Mac hardware and offline/privacy needs | Optional experiment, never a requirement. Record model size, memory/storage needs, latency and setup; no model/API key prerequisite. |

The initial useful version can work without any local model: structured questions, evidence capture, a transparent match explanation, templates, and manual AI handoff are enough. Do not describe a keyword/intersection score as Synthesise AI-style machine learning or as a prediction of commercial success.

## 7. Data model and migration implications

Current IndexedDB uses a single `state` record at database version 1. The existing `Store` already has campaigns, general product/offering records, research batches/leads, evidence-aware prospects, drafts, sales, conversations, and settings. Additions should remain additive and optional so old records continue to load.

Potential additive records (names are conceptual, not finalized schema):

- **One foundation profile with reusable entries:** an entry kind distinguishing demonstrated skills, demonstrated experience, knowledge, practical abilities, past work/examples, problems understood, interests, and skills to develop; include description, evidence/example notes, constraints and preferred working methods where relevant. Keep demonstrated capability distinct from aspiration.
- **Audience problem findings with provenance:** audience description, problem statement, evidence excerpts, source URLs, observation date/context, uncertainty, and origin/type. Use an explicit origin such as public source, user assumption, AI suggestion, or customer feedback. Store customer feedback with context and avoid presenting a single comment as general market proof. Avoid duplicating full reports when a ResearchBatch or source reference is enough.
- **Opportunity:** links to foundation entries and audience findings; a plain-language explanation of their relationship; cited evidence links; uncertainty; unresolved questions; validation notes; and one of the five approved statuses. Do not store an automatically validated boolean. A calculated match may retain terms or rule version for explanation, but its status is a user decision, not a numeric threshold.
- **Product charter / development plan:** link to an opportunity and optionally an existing product ID; charter sections, draft/approved state, chosen digital format or a flexible format description, outline, format-appropriate modules/components, task records, and optional local attachment references (not file contents by default).

The first implementation step is additive type definitions and optional collections, followed by normalization and backup compatibility before any new UI. Keep existing collection names, records, and IDs intact. No new IndexedDB store or schema-version bump is needed unless a concrete scale/performance need appears. JSON import must accept old backups with no new fields; export must preserve old and new fields. A load failure must remain an explicit error state and must never initialize or save an empty workspace over existing data. Test migrations and backup round-trips using copies/fixtures, not the user's only workspace data.

Avoid duplicating audience/product/lead content across campaigns, research batches, opportunity records, and charters. Prefer stable IDs plus short snapshots only where a historical record needs to preserve what the user saw at approval time.

## 8. Risks and safeguards

- **Unproven demand:** a problem statement, public discussion, customer comment, AI-generated report, or keyword match is not by itself proof of buying intent. Keep evidence, assumptions, suggestions, feedback, and validation status separate.
- **False precision:** numeric scores can imply more certainty than keyword overlap warrants. Do not use an automatic numerical threshold to set or describe a validated status. Show relationship, evidence, uncertainty, and open questions; status is an explicit user decision.
- **AI hallucinations:** treat all returned claims as unverified suggestions. Preserve source URLs where provided and require user review; missing source is not silently repaired by model output.
- **Qualification leakage:** never turn an audience problem, email verification, reply, or recommendation into automatic prospect qualification or “Interested” status.
- **Gmail privacy:** keep existing minimum OAuth scopes and read-only retrieval restriction. No inbox-wide search, modifying Gmail messages, background polling, or automatic send should be introduced. Every outbound email continues to require the existing individual approval flow.
- **Local data safety:** additive migrations, backup round-tripping, load/write failure handling and clear restore instructions are critical. Do not test migrations against the user's only workspace copy.
- **One-file orchestration:** `src/App.tsx` carries navigation and many mutations. Avoid a sweeping rewrite; introduce narrow typed modules and components only as new workflows are built.
- **Scope growth:** the full journey is broad. Ship in slices and keep growth functionality stable while new foundation/product records are evaluated.
- **External tool privacy and quotas:** manual handoff may expose whatever context the user chooses to paste to that external provider. Give the user a preview before copying and support minimal-context prompts. Free-plan availability and usage are provider-controlled.

## 9. Recommended implementation order

1. **Additive data types and normalization.** Define the single-profile entry model, evidence-origin distinctions, audience findings, opportunity fields/statuses, and product-charter/development records. Normalize absent or malformed new optional data without changing existing records or IDs.
2. **Backup compatibility and load-failure protection.** Before UI work, confirm old JSON imports unchanged, new fields round-trip through export/import, malformed data fails safely, and IndexedDB load failure cannot save an empty workspace over existing data. Use fixtures/copies for migration checks.
3. **Foundation capture.** Build the personal profile with reusable entries. Distinguish demonstrated experience/skills from interests and development goals; capture knowledge, practical abilities, past work, examples, problems understood, constraints, and preferred methods. Keep the data local and editable.
4. **Audience evidence and provenance.** Add audience/problem findings with separate public-source evidence, user assumptions, AI suggestions, and customer feedback. Reuse the manual handoff and existing review practices; do not convert findings directly into prospects or buying-intent claims.
5. **Opportunities and validation.** Add transparent local matching that explains the capability/problem relationship, supporting evidence, uncertainty, and unresolved questions. Use the five explicit statuses and user decisions only—no numeric threshold or automatic validation. Include questions that can support or disconfirm the opportunity.
6. **Product Studio.** Add editable charters, flexible digital format selection, format-appropriate outlines/modules, and development tasks linked to opportunity and existing product IDs. Keep records local; no cloud editor or service dependency.
7. **Connect Growth.** Link approved product concepts to existing products/campaigns and connect reviewed public research to the existing Research Review, Pipeline, Outreach, Conversations, and Sales. Preserve routes, records, IDs, qualification gates, Gmail scopes, read-only sync limits, and individual send approval.
8. **Regression and recovery checks.** Run the production build and focused tests for new data normalization, legacy backup compatibility, load failure, provenance distinctions, manual status selection, and preserved Gmail/qualification safeguards. Do not send a real email during testing.

## 10. Complexity estimate

The proposal is a medium-to-large product evolution, not a small UI change. Foundation capture and backup-compatible records are a small first slice. Evidence-backed audience findings and transparent opportunity matching are medium. Product charters, outline/task management and links across the existing CRM are medium-to-large. A safe end-to-end rollout is best handled incrementally across these stages; estimate effort after the first approved data model and scope are agreed.

## 11. Implementation boundary

The product direction and sequencing above reflect Jesse's approved decisions. This plan revision does not itself modify application behavior or user data. Any implementation must follow the additive-first sequence, preserve old backups and all existing records/IDs, and retain current Gmail and prospect safeguards. No paid APIs, hosting, or required cloud services are part of the approved direction.
