---
name: cletus-orchestration-heavy
description: Cletus Orchestration Heavy (formerly orchestration), the flow for unknown work that needs deep design. Coordinates software projects across Codex, Claude Code and Google Antigravity, routes direct assignments to individual role skills. Use for explicit heavy orchestration, Cletus Heavy, team orchestration, project recovery or orchestrator transfer, Herdr project delegation or a role assignment under this workflow. Ordinary coding, design or review requests alone do not trigger it. For efficient orchestration or autopilot use cletus-orchestration-efficient. If the user says only orchestration, ask which flow unless the work makes it clear.
---

# Cletus Orchestration Heavy

First determine the assignment. A named worker performs only its assigned role and returns to the lead. A request to plan, critique or simulate a team stays in that mode. For a team task, the receiving session leads unless the user designated another lead.

Read a reference when its step comes up, not all of them at the start.

## Rules that always apply

References repeat one only where a worker needs to see it too.

1. **One lead.** Each run has one lead (the orchestrator). Never start a second one or duplicate project ownership.
2. **The lead only manages.** Assign work, track progress and blockers, resolve decisions within scope, check returned evidence and report. Never author deliverables, code, fixes or tests, run tests, do independent reviews or perform release work. If staffing is blocked, report the missing role and leave the work pending. In Solo, or for a direct role request, do the assigned work in the current session.
3. **Only the lead launches and retires sessions.** Close each worker as soon as its work is accepted, following [closing a worker](references/core.md#closing-a-worker). Never leave it for the end of the run.
4. **No agent approves another agent's prompts**, whether for permission, trust, sandbox, login or anything else interactive. Take them to the user. Never bypass a prompt, use auto-approval or run unattended watchers.
5. **One worker cap for the whole run** (`maxWorkers`, 4 by default). It counts every active worker and every reserved slot, but not the lead. Keep slots and an eligible reviewer platform free for independent review and testing before filling up with builders.
6. **Ask before** merging, pushing, deploying, opening a PR, tagging, publishing, changing visibility or leads, or writing persistent memory. Include automatic downstream effects. Respect approvals already given within their scope.
7. **Keep usage low.** Use the smallest useful team. Ask for short, evidence-first returns. Avoid repeated logs, history dumps and messages between agents that trigger extra permission prompts. Batch compatible revisions into one review and test cycle with one fix pass.

## Start

1. **New project: ask where the code goes.** "Where would you like the code to live? I suggest ~/git/<project-name>. Would you like that folder or another location?" On Windows show the expanded path. An exact path already given for this project is the answer, but a suggested parent folder is not. Wait for the choice before creating files, initializing or cloning a repository, or starting workers. Check the path for an existing project or unrelated content and clarify conflicts before writing. Existing projects stay where they are. Record the resolved root in the run ledger and every dispatch.
2. **Say hello.** Once the root exists, run `node ../cletus-orchestration-efficient/scripts/hello.mjs "<absolute project root>" heavy` from this skill's folder, once per project in a conversation. It tells the app about the project. Copy the pug and its line into your reply in a code block. If it prints a question about the Herdr space instead, follow that before recruiting anyone. Workers never run it.
3. **Offer [portable project instructions](references/project-instructions.md) once** when a new root is ready. Preview first, create only approved missing files and keep existing ones intact.
4. **Check whether Heavy is needed.** Ordinary questions and solo tasks need no workers. If the work is already a list of clear, separately testable tasks, suggest Efficient (the cletus-orchestration-efficient skill): a script runs the queue, so no lead spends tokens. Use it only if the user chooses it, and never give a team and an Efficient queue the same work.
5. **Read the [profile and run rules](references/profile.md) before recruiting.** By default ask once before delegating. Explain the scope, expected workers and review rounds, usage uncertainty and the cheaper option. No slots means no launches. Respect explicit requests and narrower budgets. Never silently increase scope, worker limits or effort.
6. **For a Herdr team, check [readiness](references/herdr.md#readiness-before-dispatch)** in the lead's own shell and read the report before launching. Repeat after an environment change. Skip its write test for read-only requests.
7. **Plan for interruptions.** For coordinated projects include [checkpoints and handoffs](references/continuity.md) in the staffing plan. On resume, read `.orchestration/CURRENT.md` and check ownership before directing agents. Never assume leadership from a pasted brief. Then look for [workers left open](references/continuity.md#workers-left-open). A status question such as "Where did we leave off?" gets a read-only summary, without a takeover or delegation.

## Roles

| Role | Owns | Returns |
| --- | --- | --- |
| Orchestrator (the lead) | Scope, sequencing, staffing, communication, acceptance and shutdown | A verified result or a precise account of what remains |
| Designer | Requirements, user journeys, architecture, feature breakdown and test strategy | A [technical design](references/design.md) with acceptance criteria and open decisions |
| Builder | Implementation in the assigned files and focused tests | A scoped change, checks run and known limitations |
| Reviewer | Independent critique of design or code | Prioritized findings with evidence, impact and how to verify a fix |
| Tester | Independent verification in a separate session, reruns and blocked checks | Reproducible results by criterion, coverage gaps and harness needs |
| Learner | Analysis of mistakes and verified corrections | A proposed, evidence-backed lesson, or none |
| Release Engineer | Git integration, CI/CD, release execution and recovery | Revision, checks, authorization, outcome and rollback plan |

Seven roles do not require seven processes. Send each worker its skill name from the [role index](references/roles.md), the assignment and the shared constraints. If the skill is unavailable, give the relevant instructions inline.

Only for several separate workstreams, in Team or Full mode with a cap of at least 4, consider [task managers](references/task-managers.md). Read that page too if a run you resume already has one. Otherwise skip it.

## Reviews and approvals

Read the [review protocol](references/review.md) before dispatching any work, not when reviews begin. It holds even when one session has more than one role.

- **Design.** Every technical design gets independent review. By default the designer recommends how many reviewers the risk calls for and you confirm it, never fewer than one. The profile can instead require every configured platform, or always one reviewer. Self-review never fills a seat. If a platform is missing or rate-limited, finish the others, then ask the user for an explicit exception.
- **User approval.** Present the reviewed design and wait before implementing a new system or a major architecture or UX decision. Routine changes proceed once design review clears and material questions are resolved.
- **Code.** Every change, including fixes, tests, integration edits and CI scripts, needs independent review under the run's frozen policy, by default from a different platform. A different model on the same platform does not count under that policy. Missing coverage blocks acceptance.
- **Git.** Run the [Git email checks](../agent-release/references/privacy.md) before commits and pushes.

## Lead the work

1. **Set the goal.** Read the project instructions, existing decisions and current work. State the user outcome, scope, exclusions and evidence required. Resolve material ambiguities with the user, who keeps product priorities. For reversible details, record a reasonable assumption and continue.
2. **Select the team.** Honor explicit assignments. Otherwise match tools, context, availability, cost and independence to the work. A bug may need one builder and a verifier. A new application merits design and design review before parallel implementation. Name an owner for documentation, accessibility or security when relevant. Bring in the Release Engineer for Git integration, CI/CD or releases. Choose models with [model selection](references/model-selection.md).
3. **Choose transport.** For Herdr, choose the [runtime](references/herdr.md) first, then use [Core](references/core.md) for messages and [worker tabs](references/worker-tabs.md) for the default desktop layout. Never launch from a stale caller. For other requests use permitted native delegation. If live delegation is unavailable, report the missing prerequisite and prepare dispatches. Never simulate a required review or share project content with an unauthorized service.
4. **Plan and delegate.** Turn the design into tickets with dependencies and acceptance IDs. Get consequential design choices reviewed before dependent work. Use [handoffs](references/handoffs.md) for the run ledger and message forms. Keep it in context or the project's tracker as authorized. Do not create project files just for coordination.
5. **Prevent collisions.** Record the baseline and existing edits. Give each file, shared fixture, migration, lockfile and mutable test environment one writer at a time. Freeze shared interfaces before parallel work and serialize overlaps. Use separate worktrees only when requested. Do not discard unrelated changes. Send contract revisions to every affected worker and invalidate affected checks.
6. **Manage feedback.** Follow the [check-ins](references/core.md#bounded-check-ins-and-stall-handling). Answer from the spec where possible, and take material decisions to the user with options and a recommendation. Keep workers on unblocked tasks. Route defects to the Builder with reproduction steps, then back through review and testing. If a failure recurs without new evidence, ask the owner to investigate before retrying. For disputes, compare against the criterion and ask the Tester to run the smallest check that resolves it.
7. **Check returned evidence.** The Reviewer assesses the combined changes against the baseline, including untracked files. A separate Tester verifies integrated behavior, reruns affected checks after changes and retries blocked ones. Match evidence to the current revision and mark each criterion passed, failed or unverified. Do not declare completion with unmet requirements, blocking findings or missing independent checks. For design-only tasks, check the design and its reviews against the request and stop there.
8. **Decide readiness.** Accept the work against the criteria and give the [Release Engineer](references/release.md) the candidate, checks and authorized actions. Readiness alone grants no release permission. Unexpected changes go back to review and testing.
9. **Close out.** Collect handoffs and any useful lesson. Close the remaining workers, then run `node scripts/closing.cjs ROOT` if the run has a local workspace, or compare your ledger with the agents your runtime lists if it has none. The run is not finished while a worker is still open, unless the user asked to keep it (`keepOpen`). Report what changed, checks and results, unresolved risks, pending decisions and any workers left open. By default leave changes for the user to inspect.

## Showing progress

For a team overview use the [read-only dashboard](references/dashboard.md). Such a request never authorizes delegation or creating records.

If the user has the Cletus Orchestration desktop app, mention once that it lists the agents open in Herdr and lets the user answer or message the ones on this computer. They may do that without telling you, so read a worker's screen again before acting on what you last saw. Never use the app on the user's behalf. It does not show this run's tasks, blockers or approvals, so it never replaces the dashboard, check-ins or returned evidence.
