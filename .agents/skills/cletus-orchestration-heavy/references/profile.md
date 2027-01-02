# Team preferences and resuming work

From the trusted checkout run `node configure.cjs --show` to inspect and `node configure.cjs` to set or change the local profile. The wizard saves only after confirmation in `~/.config/herdr-orchestration/preferences.json`. Every client on this account reads the same file. Keep it out of the bundle. Without a profile use [defaults](../config/defaults.json) for previews and ask which hosts to authorize before first delegation. PATH is a hint. Verify actual client access. Never infer consent from detection. A disabled client keeps its installed copies and receives no updates until reselected.

## Start a run

1. Confirm the project location for new projects first. Record the selected profile, approved scope, worker budget and design seats for the run. Keep them across waves and restarts. A profile change applies to new runs. If it conflicts with an open run, pause affected dispatches and reconcile with the user. Never bypass a disabled host or drop an outstanding review.
2. For **ask**, propose the smallest team once and wait for approval unless the user already requested delegation. For **explicit**, only delegate on a direct team request. For **automatic**, eligible assignments may start within the selected limits. Direct requests for one role stay in this session. No setting grants release, persistent effort, design waiver or memory approval.
3. Adaptive uses Solo for quick tasks (lead only), Pair for small tasks (one worker at a time), Team for features and Full for projects with all needed stages. Team and Full both allow up to `maxWorkers`. Solo cannot claim independent verification, so leave required independent checks pending. Ask before expanding the approved team or budget.
4. Run from the cletus-orchestration-heavy folder, for example `node scripts/plan.cjs design-review --reviewers 2 --authors claude --mode pair --active 0`, where authors is the designer's platform. Leave both out unless the design setting is recommended. Without authorization the output may include preview candidates. Only dispatch when decision is authorized and slots are positive. Use `--approved` only after user agreement or `--explicit` for a direct delegation request. Use `--max-workers N` for a narrower run budget or a user-authorized run cap; raising above the profile's `maxWorkers` also needs separate `--cap-approved`. Approval for a team, or `automatic` activation, never approves a higher cap. The tools plan and check records. They cannot enforce limits across processes or verify consent.
5. Default **tabs** uses [named tabs](worker-tabs.md). For **split** use a verified app or TUI split targeting the lead, preserving focus. For **background** use authorized Core workers. Verify runtime, target, receipt, ownership and cleanup per [runtime rules](herdr.md) for every layout. Ask before substituting an unsupported layout.
6. **Adaptive** adjusts Balanced routing to fresh capacity evidence. **Balanced** uses fixed role order. **Economy** favors Helium and reduces routine coordination effort. **Quality** requests High. See [usage](usage-management.md). Share only the ticket, constraints, acceptance criteria and relevant changes. Report worker counts, observed models, effort, tokens by provider where available, unknowns and outstanding work. Never invent cost or quota estimates.

## Counting slots

Before each launch, recount and pass `--active N`. N is every other active worker plus every other reserved slot. Leave out the lead and the one reservation you are launching. With a cap of 7, a reserved seventh worker launches at `--active 6`, and an eighth sees 7 and gets no slot. Include background work. Reserve one slot at a time and recount after each handoff or retirement.

## Reviews

With **recommended**, the lead confirms the [number of reviewers](review.md#how-many-reviewers) the designer suggested, each on a different host. Record the confirmed number in `design.reviewers`, the chosen hosts in `design.panel` and the reason in `design.panelReason`, with one review per host. Keep an unavailable host on the panel until it has reviewed, the user waives it, or you replace it and record why. For later launches pass the same hosts with `--panel codex,agy`, so a change in availability cannot swap a reviewer. With **all**, each configured host reviews the same design in a fresh session. With **independent**, one fresh non-author session covers all perspectives. Keep unavailable seats pending. Complete available reviews before asking about a specific missing seat for that revision.

Code always needs a fresh non-author session. **Platform** excludes every author host. **Model** excludes all actual author base models (supply --author-models alongside --authors). Verify model IDs using [configured models](../config/models.json). Effort changes do not qualify. **Independent** allows the same model in a new session. For one client choose independent or, if multiple models are available, model. For two or three clients prefer platform. See [review](review.md) for evidence and rechecks.

## Optional local record

For coordinated projects include [continuity](continuity.md) in the staffing proposal. Use only when the user wants project files for coordination. Otherwise maintain the ledger in context or an approved tracker. Run from the cletus-orchestration-heavy skill folder with the chosen project root.

```sh
node scripts/workspace.cjs init "/path/to/project"
node scripts/workspace.cjs status "/path/to/project"
```

Init creates a Git-ignored .orchestration folder once. Keep secrets out. The lead updates run.json manually alongside the design, tasks, reviews, test evidence and decisions. Record proposals only in lessons until approved. Retain the policy snapshot. Example patch entry in patches, using actual session identifiers and immutable revision and evidence references in real work.

```json
{
  "ticket":"B2", "revision":"diff-7",
  "authors":[{"host":"codex","session":"writer-1","model":"gpt-6.3-astra"}],
  "reviews":[{"seat":"independent","host":"claude","session":"review-2","model":"claude-opus-5-6","revision":"diff-7","verdict":"clear","evidence":"reviews/B2.md"}]
}
```

Use the same fields for design, preserving generated seats. For a named design seat only, record a user waiver with seat, revision, verdict "waived", reason and userApproval evidence. For a run-specific worker cap that differs from the frozen profile without triggering profile drift, store top-level `"runCap": {"maxWorkers": 7, "approval": "User approved cap 7 for run in D2"}` outside `policy` (`approval` is required whenever `runCap.maxWorkers > policy.maxWorkers`, or `workspace.cjs` fails closed to `policy.maxWorkers`; narrower run caps need no raise approval and are enforced by `workspace.cjs` and `dashboard.cjs`). Store one workers entry per worker and per reserved slot, but not for the lead, with host, session, status and optional measured tokens. Mark closed only after verifying retirement. On resume verify the record against actual work, user decisions, live sessions and evidence. Status exits 1 for pending checks and 2 for errors. A clean record alone cannot establish completeness, authorization or release readiness.
