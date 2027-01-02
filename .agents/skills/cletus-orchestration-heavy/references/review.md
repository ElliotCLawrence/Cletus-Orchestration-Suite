# Review protocol

## Design

The Designer publishes one version with acceptance IDs. For small changes, review the short design in the ticket. Batch related tickets into a single design when they share a contract. Avoid separate rounds for unchanged parts of an already approved design.

### How many reviewers

Under the **recommended** setting the designer suggests a number and the lead confirms it. Under **all** every selected platform reviews, and under **independent** one reviewer does.

| Reviewers | When |
| --- | --- |
| 1 | The default. Contained work that follows existing patterns and is easy to undo |
| 2 | A new system, a shared interface, stored data or a migration, or a user journey that changes a lot |
| 3 | Security, privacy, payments, possible data loss, or a decision that is very expensive to reverse |

- Take the highest row that applies, up to the number of selected platforms. More reviewers than the risk calls for only adds cost.
- The lead checks the suggestion against this table. It may go higher freely. To go below the table, ask the user.
- Never go below one completed review, even when the user waives the others. The designer never reviews its own design.
- Each reviewer is on a different platform. Start with platforms other than the designer's.
- If a reviewer finds a risk from a higher row, add the missing reviewers for that version.
- Tell the user the number and the reason when you present the plan. A number the user asks for wins, but never below one.

### Running the review

Send the same snapshot to that many fresh read-only reviewers. Cover every focus below even with fewer reviewers. Run in waves within the authorized limit. Ask each to check whether the design solves the user problem and to focus on a distinct angle. Withhold other opinions until each returns its own assessment.

| Platform | Initial focus | Example review question |
| --- | --- | --- |
| Codex | Implementation, tests, performance and repository fit | Which contract breaks an existing caller, and what test would catch it? |
| Claude Code | Architecture, requirements and maintainability | Which dependency can be removed, and what failure case is unspecified? |
| Google Antigravity (AGY) | User journey, interaction states and end-to-end verification | Can a keyboard user recover from failure without losing work? |

For non-UI systems, have AGY trace the API consumer or operator experience. Rotate assignments based on observed results, available tools and user direction. Platform means the host product. Record the underlying model when known, since different hosts may use the same model.

Request a verdict, version, blockers with evidence and up to three highest-value suggestions. Do not cap blockers. Ask for explicit coverage even if clear. The lead groups duplicates, resolves disagreements with evidence and records accepted, deferred or rejected feedback with reasons. One substantiated blocker outweighs two clear verdicts. Send material revisions back to all required reviewers for a focused review of the changed design. Carry forward unchanged findings with their version history.

If a platform is unavailable, complete the others, summarize the uncovered area, and ask whether to wait or waive that named review for this version. Record the response. A design waiver never waives code review or user design approval. For a major decision, present the revised technical design, unresolved tradeoffs and recommendation for explicit approval before coding. Routine work within an approved design can proceed without another user checkpoint.

## Implementation

For every patch require a fresh non-author session. Follow the [frozen profile](profile.md). Under model policy verify different base model IDs from every author. Under independent policy a separate session on the same host and model can count. Keep author and reviewer identities across waves and restarts. Never fall back to weaker checks.

The following examples assume platform policy and all clients enabled. Start with Claude Code reviewing Codex changes, Codex reviewing Claude Code changes, and either reviewing AGY changes. Use AGY for visual and interaction checks when available. Any eligible platform can review any type of code.

Record ticket, files or diff identity, author platform(s), reviewer platform, findings and verified revision. A reviewer must not have authored the change under review. When Codex and Claude Code both edit the same patch, use AGY to review the combined patch. If all three authored distinct changes, split by contribution and cross-review each change, including integration edits. If attribution or independence is unclear, stop and surface the gap.

Keep reviewers read-only. Route edits to the builder. Review the updated diff after a fix and verify the original finding. Prior reviews cover only unchanged work. If an eligible reviewer is unavailable, use another eligible host or report the block. A green CI run cannot replace code review.

## Example sequence

Claude Code drafts design v1 for a new system and recommends two reviewers. The lead agrees. Codex and AGY examine v1 concurrently. The lead consolidates findings and obtains the user's approval for the new system. Codex builds the storage layer. Claude Code builds the editor. They review each other's patches in separate review sessions. AGY exercises the integrated journey. Codex reviews any automated tests AGY writes. The Release Engineer prepares a candidate and asks before acting. The Learner offers a specific lesson for approval.
