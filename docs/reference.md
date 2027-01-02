# Reference

Details behind the [README](../README.md). Most of this page is about the Heavy flow, unless it says otherwise. The AI tools are also called clients or platforms here, and the lead agent is also called the orchestrator.

## The skills

This repository contains 12 portable Agent Skills. You usually need only the first two rows of this map, because the flows use the others for you.

```mermaid
flowchart TD
    Setup["<b>Set up</b><br/>agent-setup"] --> Eff["<b>Efficient</b>, for clear tasks<br/>cletus-orchestration-efficient"]
    Setup --> Heavy["<b>Heavy</b>, for work that needs a design<br/>cletus-orchestration-heavy"]
    Heavy -->|"gives out work"| Team["<b>The team</b>, which you can also call one at a time<br/>agent-designer<br/>agent-builder<br/>agent-reviewer<br/>agent-tester<br/>agent-release<br/>agent-learner"]
    Heavy -->|"runs agents through"| Herdr["<b>Herdr</b><br/>herdr-core<br/>herdr-app<br/>herdr"]
```

| Skill | Purpose |
| --- | --- |
| [herdr-core](../.agents/skills/herdr-core/SKILL.md) | Starts and messages agents through `hc`, the command line of Herdr Core, which runs with or without the desktop window. |
| [herdr-app](../.agents/skills/herdr-app/SKILL.md) | Visible spaces, tabs, panes and focus when requested. |
| [herdr](../.agents/skills/herdr/SKILL.md) | Herdr's official instructions for working with panes, agents, prompts, and agent state. |
| [cletus-orchestration-efficient](../.agents/skills/cletus-orchestration-efficient/SKILL.md) | The **Efficient** flow. A script runs a queue of tasks unattended. |
| [cletus-orchestration-heavy](../.agents/skills/cletus-orchestration-heavy/SKILL.md) | The **Heavy** flow. A lead agent runs a team, with roles, approval rules, handoffs and checks. |
| [agent-setup](../.agents/skills/agent-setup/SKILL.md) | Checks a computer without changing it, or guides a fresh install or repair. |
| [agent-designer](../.agents/skills/agent-designer/SKILL.md) | Write a technical design and testing plan. |
| [agent-builder](../.agents/skills/agent-builder/SKILL.md) | Implement a ticket. |
| [agent-reviewer](../.agents/skills/agent-reviewer/SKILL.md) | Review design or code independently. |
| [agent-tester](../.agents/skills/agent-tester/SKILL.md) | Check acceptance criteria. |
| [agent-learner](../.agents/skills/agent-learner/SKILL.md) | Propose a lesson for approval. |
| [agent-release](../.agents/skills/agent-release/SKILL.md) | Prepare release and recovery steps. |

## Instructions for AI clients

[AGENTS.md](../AGENTS.md), [CLAUDE.md](../CLAUDE.md) and [GEMINI.md](../GEMINI.md) point to the [shared guide](agent-guide.md). Each reusable skill has its own SKILL.md. A fresh client can read the guide directly before setup.

The orchestrator offers [portable instructions](../.agents/skills/cletus-orchestration-heavy/references/project-instructions.md) when starting a new project. Choose all, some or none. The helper preserves existing files. Ask "Where did we leave off?" for a read-only summary using available checkpoints and Git history. Local handoffs require separate setup.

## Team dashboard

Try a sample team in any terminal. For a project with local checkpoints, open a Herdr tab and run the second command with its path.

```sh
node .agents/skills/cletus-orchestration-heavy/scripts/dashboard.cjs --demo
node .agents/skills/cletus-orchestration-heavy/scripts/dashboard.cjs "/path/to/project" --watch
```

The [dashboard](../.agents/skills/cletus-orchestration-heavy/references/dashboard.md) shows recorded tasks, agents, blockers, reviews, handoffs and remaining subscription usage when known. Watch refreshes the local view every three seconds. It uses no model calls. Press Ctrl+C to exit.

## Choose how much help to use

> Use agent-reviewer to check the current diff for duplicate saves. Return findings only.

> Use heavy orchestration in Pair mode. Keep one worker active at a time and use fresh reviewers in sequence.

The first install asks which AI tools to use, how to treat your email, and whether to use the recommended settings for the rest. Rerun **node configure.cjs** whenever your tools change. Choose one, two or three clients. The default asks before recruiting workers. These team sizes apply to Heavy. Adaptive mode picks Solo for quick questions, Pair for small changes, Team for features and Full for projects. See [settings, review options, usage and project resume](../.agents/skills/cletus-orchestration-heavy/references/profile.md). Use **node configure.cjs --show** to inspect effective settings.

## Keep your Git email private

The first install asks whether to use GitHub noreply (recommended), retain the existing email or ask for each repository. Run **node configure.cjs --privacy** to revisit that decision. Existing installations without a choice ask per repository. Setup leaves Git settings and history untouched. With noreply, Efficient stops before it commits if Git would use another address.

> Use agent-release to check whether this repository is ready to make public. Report findings without changing anything.

Run these checks from the target repository using the installed [privacy helper](../.agents/skills/agent-release/scripts/privacy.cjs). In this checkout use the following paths.

```sh
node .agents/skills/agent-release/scripts/privacy.cjs commit
node .agents/skills/agent-release/scripts/privacy.cjs push BASE TIP
node .agents/skills/agent-release/scripts/privacy.cjs public
```

Replace BASE and TIP with the actual remote and outgoing object IDs. Use new for a confirmed new branch. See the [Release Engineer checklist](../.agents/skills/agent-release/references/privacy.md) for what is checked and what requires manual review. These offline checks guide agents. They do not install Git hooks or change repository visibility.

## Resume a project from another client

> Use heavy orchestration to resume this project. Read .orchestration/CURRENT.md, check handoff status, reconcile the plan, design, open reviews and live agents, then tell me the next safe step.

For coordinated projects with local records enabled, the lead keeps a short brief at meaningful milestones. Workers can checkpoint their own tickets. Use **node configure.cjs --handoffs** to change the subscription thresholds. Defaults favor another platform at 30% remaining, prepare a handoff at 20%, transfer below 10% and recover at exhaustion. The lead asks before transferring leadership. Workers can switch within approved scope.

Agents use fresh reported subscription data when available. There is no background polling or context-window trigger. The local [handoff guide](../.agents/skills/cletus-orchestration-heavy/references/continuity.md) covers manual transfers, recovery, ownership checks and limits. The project folder stays on this machine unless you separately transfer it.

## Set up a new computer

The same Node commands run in PowerShell, Bash and Zsh. CI runs the test suite and dashboard demo on Windows, macOS and Ubuntu using Node 24. On macOS and Linux, extract the archive under your own home directory, preserving the hidden .agents folder. Use a normal user account, with the skill directories and ~/.cache on the same filesystem. The installer rejects symbolic links in managed directory paths and uses same-filesystem moves for rollback.

See [the bootstrap checklist](../.agents/skills/agent-setup/references/bootstrap.md) for the archive and GitHub paths. The setup commands are in the [README](../README.md#get-started). Afterwards, `node sync.cjs --check` confirms that the installed copies match.

The first install asks questions, so run it in your own terminal. To skip them, give the two answers that are yours to make, then install. For example:

```sh
node configure.cjs --recommended codex,claude noreply
node setup.cjs --install
```

The setup script does not install applications or sign in. For guided installation, ask a client to read .agents/skills/agent-setup/SKILL.md from the package. To update an earlier installation, use node sync.cjs.

### Check each client's permissions

Run the matching command **inside each selected client** in the intended Herdr terminal. The name labels the current shell and selects troubleshooting advice. It does not start the client. To test a different project folder, run from that folder using the absolute path to this checkout's `setup.cjs`.

```sh
node setup.cjs --check-client codex
node setup.cjs --check-client claude
node setup.cjs --check-client agy
```

The report checks the saved profile, command lookup, Git execution and a temporary read/write round trip in the current directory. With only the Core marker present it also queries the inherited terminal using `hc get`. The report leaves actual worker launches untested. Verify caller identity and client sign-in separately. Exit zero means the report ran. Inspect its blockers and individual results.

Append `--network` to request an HTTPS HEAD from github.com without Git credentials. An HTTP response alone cannot establish repository access. A PATH search that encounters a denied folder can report `EPERM` or `EACCES` even if a terminal lookup returns `ENOENT`. Check the expected installation path and follow the [Herdr readiness steps](../.agents/skills/cletus-orchestration-heavy/references/herdr.md#readiness-before-dispatch).

## Install by hand and first prompts

For Heavy, install the [Herdr desktop app](https://herdr.dev/), which also installs [Core](https://herdr.dev/core/). The [older TUI](https://herdr.dev/tui/docs/install/) is an alternative. Install the agent clients you plan to use. Sign in to each client separately. The installers below copy the skill folders, including a local Node.js diagnostic helper. They require Node.js 18 or later (Efficient needs 24) and have no package dependencies.

From the repository root, install all 12 skills for the clients in your saved settings, or for all three if you have none.

```sh
node install-all.cjs
```

For Codex alone, prefer `node configure.cjs --recommended codex noreply` and then `node setup.cjs --install`, which later updates recognize. `node install-codex.cjs` only copies the files. Alternatively, copy all 12 complete folders under `.agents/skills/` into the relevant directories below. The tilde represents your home folder.

| Client | Personal skills directory | Documentation |
| --- | --- | --- |
| Codex | `~/.agents/skills/` | [Skills](https://developers.openai.com/codex/skills/) |
| Claude Code | `~/.claude/skills/` | [Skills](https://code.claude.com/docs/en/skills) |
| Antigravity | `~/.gemini/config/skills/` | [Skill discovery](https://antigravity.google/docs/customization-discovery/) |

Start a fresh conversation in a managed terminal. In Core use `codex --no-daemon` so commands run with the current terminal identity. For an older conversation use the session picker after confirming the environment. Use this read-only check in each client.

> Use agent-setup and cletus-orchestration-heavy for a readiness check. Check Herdr Core and TUI markers, then verify the selected runtime and report any stale caller. List the seven roles and explain which actions need my approval. Do not start agents or edit files.

For a new project, try this prompt.

> Use heavy orchestration with Herdr to start Field Notes, a desktop journal. Ask where to put the code, draft the technical design, and collect reviews from all three platforms. Bring the reviewed design back to me before coding.

For an existing repository, try this one.

> Use heavy orchestration with Herdr in this repository to track down saves that sometimes appear twice. Assign the builder and reviewer to different platforms. Test rapid clicks and retry after failure. Prepare a release handoff and leave the changes local.

## Model selection and visible workers

The [role preferences](../.agents/skills/cletus-orchestration-heavy/config/models.json) travel with the Heavy skill. Adaptive starts from Balanced, uses only [fresh usage signals](../.agents/skills/cletus-orchestration-heavy/references/usage-management.md) and preserves independent reviews. It never automatically selects Persistent or changes saved client settings. The [offline planner](../.agents/skills/cletus-orchestration-heavy/references/model-selection.md) recommends candidates without launching workers or querying accounts. From the repository root:

```sh
node .agents/skills/cletus-orchestration-heavy/scripts/plan.cjs builder
node .agents/skills/cletus-orchestration-heavy/scripts/plan.cjs reviewer --authors codex,claude
node .agents/skills/cletus-orchestration-heavy/scripts/plan.cjs design-review --reviewers 2 --authors claude # recommended setting, two or more platforms
```

By default on Herdr desktop, the lead opens [a named tab for each new worker](../.agents/skills/cletus-orchestration-heavy/references/worker-tabs.md) in its verified space, preserving focus. Use the wizard to select split panes or background workers. This controls launches through the skill. It does not change the app globally or move existing sessions.

## Who does what

| Role | Responsibility | Handoff |
| --- | --- | --- |
| Orchestrator | Asks where new code belongs, assigns tickets, routes questions, and retires workers | Acceptance decisions, evidence, and open risks |
| Designer | Defines requirements, UX, architecture, interfaces, and test strategy | [Technical design](../.agents/skills/cletus-orchestration-heavy/references/design.md) |
| Builder | Implements a bounded ticket and focused regression tests | Changed files, checks, and limitations |
| Reviewer | Examines the design or another platform's patch | Prioritized findings and rechecks |
| Tester | Exercises the integrated result against acceptance criteria | Reproduction steps, observed results, and gaps |
| Release Engineer | Handles Git integration, CI/CD, release preparation, and recovery planning | [Release procedure](../.agents/skills/cletus-orchestration-heavy/references/release.md) |
| Learner | Examines verified mistakes and corrections | Proposed lesson and destination for approval |

The lead can assign multiple roles to one host where independence permits. Each worker receives the project root, ticket, role, allowed edits, and required evidence. See the [worker instructions](../.agents/skills/cletus-orchestration-heavy/references/roles.md) and [handoff examples](../.agents/skills/cletus-orchestration-heavy/references/handoffs.md).

## Decisions and approvals

1. **Project location.** The lead suggests `~/git/<project-name>` and waits for your choice before creating files or starting workers. Existing projects stay in place.
2. **Design.** The designer recommends one to three reviewers depending on the risk, and the lead confirms it. Codex usually checks implementation and tests, Claude Code architecture and requirements, and Antigravity user journeys and end-to-end behavior. Each independently reviews the same design version. Set `designReview` to `all` to always use every platform. If a platform is unavailable, the lead completes available reviews and asks whether to wait or waive that review for this version.
3. **Implementation.** New systems and major architecture or UX changes require your approval before coding. Every patch, including fixes and automated tests, by default needs review by a platform that did not write it. See the [review protocol](../.agents/skills/cletus-orchestration-heavy/references/review.md).
4. **Verification.** The tester checks the integrated revision. A worker appearing idle does not prove its tests finished. The lead records missing coverage.
5. **Release and learning.** The team prepares a release and asks before merging, pushing, opening a PR, tagging, publishing, or deploying. The Learner asks before writing persistent memory.

## Development and releases

[Public main](https://github.com/ElliotCLawrence/Cletus-Orchestration-Suite/tree/main) is the canonical version. Develop on feature branches, review the exact change in a pull request and wait for all three operating systems to pass before merging. Keep local preferences, credentials and project records outside version control. GitHub Actions tests pull requests and main updates with read-only repository permissions. It does not deploy or update installed skills.

## Sync changes to selected clients

For routine updates, use a clean checkout of the public repository on main. Confirm the origin before pulling with `git pull --ff-only`. Use `node sync.cjs --check` to preview before applying changes. Never alternate sync between independent checkouts.

Edit the skill folders in this checkout. From the repository root, run:

```sh
node sync.cjs
```

This one-way sync uses the current working tree, including uncommitted files. It installs missing skills and replaces unchanged older copies with the repository versions, including new or removed reference files. It leaves other skills alone. The two flows used to be called `autopilot` and `orchestration`, and `agent-readiness` is now part of `agent-setup`. Sync moves those copies to the backups, unless you edited them or it did not install them. Open a fresh session in each client after updating.

| Command | Behavior |
| --- | --- |
| `node sync.cjs --check` | Preview selected destinations (36 with all three clients) without writing. Exit 0 means current, 1 means differences, and 2 means an error. |
| `node sync.cjs` | Check for local edits, stage changes, back up previous folders, install and verify. |
| `node sync.cjs --replace-local` | After reviewing differences, explicitly back up and replace even locally edited copies. |
| `node --test` | Test setup, diagnostics and sync in temporary directories. |

The first successful sync or selected-client install records the baseline in `~/.cache/herdr-orchestration/installed.json`. Run it before editing if you have an older installation. Missing history or unexpected local edits stop the entire update when existing copies differ. Review those changes and move anything worth keeping into the repository before replacing copies.

Previous versions are retained under `~/.cache/herdr-orchestration/backups/<run>/` with their original paths relative to home. A failed update attempts to restore changed folders. If manual recovery is needed, compare the backup with the destination before restoring it. A leftover `sync.lock` directory after an interruption should be inspected only after confirming no sync is running.

Sync never pulls, commits, pushes, or starts a background process. To receive updates on another machine, pull the reviewed changes in that checkout and run `node sync.cjs`.

## Troubleshooting

- **Core and desktop** — HC_TERMINAL_ID identifies a candidate. Confirm a matching live address and independent caller identity before launching. If both markers exist, explicitly select a runtime. Use [Core coordination](../.agents/skills/cletus-orchestration-heavy/references/core.md) for workers and herdr-app for visible layout. Never guess from focus.
- **Outside Herdr TUI** — Start the lead client inside a Herdr pane. Never set `HERDR_ENV` manually. See [Herdr coordination](../.agents/skills/cletus-orchestration-heavy/references/herdr.md).
- **Missing client** — Confirm that the client is installed, signed in, and available to the shell in the pane. Installing a skill alone cannot start a client.
- **Existing skill differs** — Use `node sync.cjs --check` to identify the affected client and skill. Install-only commands never replace differing copies.
- **Version mismatch** — The bundled official skill came from `herdr --skill` in Herdr 0.9.5 for Windows. Compare it with the output of your installed version before updating. Keep workflow customizations in the cletus-orchestration-heavy folder.

These skills guide agent behavior. Enforce required reviews and deployment restrictions through your repository and CI settings when you need independent enforcement.
