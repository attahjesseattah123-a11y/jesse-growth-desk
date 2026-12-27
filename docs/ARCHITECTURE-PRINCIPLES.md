# Jesse Growth Desk Architecture Principles

These principles guide future product and engineering decisions for Jesse Growth Desk. They complement the existing prospect verification, Research Review, outreach approval, and backup safeguards.

## Free-first, approval before paid upgrades

Jesse Growth Desk must remain practically useful without requiring subscriptions, paid API access, hosting, domains, or other paid services. Every essential capability must have a usable free implementation or workflow.

Paid services may be proposed when they offer a meaningful improvement, but must not be introduced until Jesse explicitly approves the specific service. Before requesting approval, explain:

- What the service does and why it may help.
- Expected and recurring costs, and whether charges depend on usage.
- Free alternatives.
- Privacy and security implications.
- Whether the app remains useful when the service is not connected.

Never silently add a charge or make an essential workflow depend on an unapproved paid service. Do not assume free AI tools provide unlimited usage.

## AI: manual handoff first

- Do not add mandatory paid AI APIs or API keys.
- Initially use the user's existing ChatGPT and Perplexity access through manual handoff: prepare prompts with saved product, campaign, prospect, and other relevant context; let the user copy them to the selected tool; and let the user return results for review. Availability and usage are subject to each tool's free-plan limits; do not assume unlimited usage.
- Keep external research claims attributed to the external tool and user workflow. The application must not imply it performed live research when it did not.
- Use local JavaScript for deterministic work where appropriate, including calculations, matching, scoring, duplicate detection, summaries, and workflow management.
- Treat AI output as unverified input. User review remains necessary before saving, qualifying, or acting on it.

## Local-first data and recovery

- Preserve IndexedDB as the local persistence layer for the browser-based app.
- Essential functionality must not depend on a paid cloud backend, mandatory synchronization, or a paid database.
- Maintain JSON export and import so users can back up and recover their workspace.
- Explain that browser-local records are available in that browser on that device and may be lost if browser data is cleared or the device is unavailable. Encourage regular backups.
- Keep credentials and short-lived authorization tokens out of IndexedDB and backup files.

## External services and Gmail

- Keep external integrations optional; the core workspace should remain useful when they are disconnected.
- For Gmail, request only the minimum OAuth scopes necessary for each approved feature. Disclose additional permissions and request them only when the corresponding feature is used. Respect Gmail API quotas, applicable account sending limits, and Google's authorization requirements; do not promise unlimited usage.
- Require the user's individual review and explicit confirmation for every outbound message. Do not add automatic or bulk sending.
- Do not add inbox-reading permission unless an inbox feature is separately proposed, explained, and explicitly approved.
- Never put OAuth client secrets in frontend code or request/store a user's email password.

## Prospecting quality and daily targets

The product direction supports a configurable operational target of up to 100 prospects per day across the workspace. A target is a planning aid, not a quota that overrides evidence or quality. Do not change the application's current target behavior as a side effect of documenting this principle.

Keep these states distinct in product language and workflows:

1. **Discovered:** a possible prospect identified for review.
2. **Researched:** public information has been collected, with sources and uncertainty recorded.
3. **Email verified:** an exact email is visibly published at a recorded source URL, and the user has reviewed that evidence. Email verification does not automatically qualify a prospect.
4. **Qualified:** reviewed evidence supports relevance to the selected product and campaign.
5. **Ready for outreach:** qualification and required product/prospect information are present, and a message has been reviewed by the user.

Never fabricate prospects, contact details, evidence, buyer intent, or product fit to reach a target. Never guess, derive, or reconstruct an email address. A discovered or researched record is not automatically qualified or ready for outreach.

## Evidence, qualification, and user approval

- Require a verifiable public source URL for every publicly displayed email used to qualify a prospect. A publicly displayed email and its supporting source URL may be marked email-verified after user review; email verification remains separate from qualification.
- Preserve evidence and source URLs supporting why a prospect may be relevant to a product. Distinguish observed facts from inference and identify uncertainty.
- Do not claim a business has a problem, need, or buying intention without direct supporting evidence.
- Review research evidence before approval. Do not weaken Research Review or qualification requirements to increase counts.
- Support product recommendations with observable evidence; do not present unsupported fit as fact.
- Keep outreach drafts editable and require explicit user approval before sending.
- Preserve existing Research Review, prospect qualification, backup, and approval safeguards when extending the application.

## Change review

Before adopting a paid service or materially changing these principles, document the proposal and its tradeoffs and obtain Jesse's explicit approval for any paid commitment. Implement changes in a way that keeps free workflows usable and preserves existing local data and safeguards.
