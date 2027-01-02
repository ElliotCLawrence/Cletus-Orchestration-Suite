# Cletus Orchestration Suite

[![CI](https://github.com/ElliotCLawrence/Cletus-Orchestration-Suite/actions/workflows/ci.yml/badge.svg?branch=main)](https://github.com/ElliotCLawrence/Cletus-Orchestration-Suite/actions/workflows/ci.yml)

An orchestration layer for AI coding agents that is easy to set up, with a companion app that tracks what is getting done. **Codex, Claude Code and Google Antigravity (Gemini)** work on one software project together. One AI builds, another reviews, and you make the decisions. Use any one, two or all three.

> [!WARNING]
> **This is a work in progress.** It is a personal project that changes often, and commands and settings may change without notice. See [what works and what doesn't yet](#project-status) before you rely on it.

## Why not just use one chat?

**In short:** in one chat, the same AI writes the code and tells you it's good. Here, one AI builds, your tests run, and a different AI reviews the work before it counts as done. You approve the plan, then step in only when something needs you.

<picture>
  <source media="(prefers-color-scheme: dark)" srcset="docs/why-dark.svg">
  <img src="docs/why-light.svg" width="888" alt="Two ways of working. In one chat, you ask for a change, one AI writes the code, the same AI says it looks good, and you check all of it. With Cletus, you approve a plan, one AI builds it, your tests run, a different AI reviews it, and you look it over. Problems found by the tests or the review go back to the builder.">
</picture>

| | One chat | With Cletus |
| --- | --- | --- |
| **Who checks the work** | You, or the AI that wrote it | Your tests, then a different AI* |
| **Several tasks** | You prompt them one at a time | You approve one list, and it works through it |
| **Hitting a usage limit** | You stop, or move the work yourself | Another AI takes over when it can. Otherwise the work waits, and you can resume it later |
| **Your main branch** | Often edited directly | Efficient works on a separate branch, and the agents are told to ask before they merge, push or publish |
| **Best for** | Quick edits and questions | Work that is too big for one chat |
| **The catch** | Mistakes are easier to miss | More to set up, and more tokens for each task |

*\*With only one AI tool, a fresh session of it reviews. That is weaker, because both can miss the same thing.*

It doesn't replace your own review or your repository's protections.

## Two flows, one app

Depending on the work, either **a script** or **an agent** runs the show:

- **Cletus Orchestration Efficient** uses a script. It keeps to the basics: a builder, tests and a reviewer. Best for everyday tasks you can describe clearly.
- **Cletus Orchestration Heavy** uses a lead agent, with more roles and explicit checkpoints. Best for work that still needs figuring out. It uses a lot more tokens, so save it for that.
- **The companion app** works with both. It shows what the agents are doing and lets you answer the ones that need you.

<img src="docs/app-map.png" width="760" alt="The app's map with sample data. An Efficient run branches into five tasks, and the task in progress branches into its tester, builder, tests and reviewer. Below it are three Herdr agents. A task and an agent that need an answer are yellow, and an idle agent has a dashed outline.">

*The companion app's map, with sample data. Yellow means something is waiting for you.*

| | Efficient: a script runs it | Heavy: a lead agent runs it |
| --- | --- | --- |
| **Best for** | Everyday, repeatable work: bug fixes, small features, tests, cleanup | Unknown or changing work: a bug nobody understands yet, new projects, big features, anything that needs a deep design first |
| **Who coordinates** | A script. Only the builders, testers and reviewers use tokens | A lead agent, which uses tokens the whole time, on top of its team |
| **Roles** | Builder and reviewer, plus a separate tester for risky tasks | Designer, builder, reviewer, tester, release engineer and learner |
| **Your part** | Approve one plan, then answer only what gets stuck | Discuss the design and steer as it goes |
| **Cost** | Lower | A lot more tokens, especially on long projects |
| **What you say** | "Use efficient orchestration to fix these four bugs." | "Use heavy orchestration to start a recipe app." |
| **Skill** | [`cletus-orchestration-efficient`](.agents/skills/cletus-orchestration-efficient/SKILL.md) | [`cletus-orchestration-heavy`](.agents/skills/cletus-orchestration-heavy/SKILL.md) |

**Heavy is not the better version of Efficient.** Both have a different AI review the work if you use more than one. Heavy adds design and coordination, and uses a lot more tokens to do it. On clear tasks, that is mostly wasted.

**Not sure? Start with Efficient** if you can write down what "done" looks like for each task. If you can't yet, use Heavy to work that out. Once the work is a list of clear tasks, ask to continue with Efficient.

```mermaid
flowchart TD
    You([You]) -->|"clear, everyday tasks"| Eff["Efficient<br/>a script runs a queue of tasks"]
    You -->|"unknowns, deep design"| Heavy["Heavy<br/>a lead agent runs a team in Herdr"]
    Eff --> Work["One AI builds, tests run,<br/>another reviews"]
    Heavy --> Work
    Work --> Local["Finished work stays on your computer<br/>until you approve merging or pushing"]
    App["Companion app"] -.->|"shows runs, sends your answers"| Eff
    App -.->|"shows agents, sends your answers"| Heavy
```

For a single job, you can also call one role directly, such as "Use agent-reviewer to check the current diff."

## The companion app

The [Cletus Orchestration app](app/README.md) is a window and tray icon that shows what is going on in both flows. It uses no tokens itself.

- **See the work.** The map draws each run, its tasks and the agents on them, with the model each one is using.
- **See your agents.** [Herdr](https://herdr.dev/) is a separate program that runs several coding agents side by side in terminals. Agents open in it show as working, idle or stuck.
- **Answer from one place.** You get a notification when something needs you. Reply there, or jump to the agent's terminal.
- **Watch your limits.** It shows how much of each subscription you have used.

<img src="docs/app-answer.png" width="620" alt="The app with sample data. Under Needs you, a Codex agent asks to run a command, with buttons for the keys that answer it, and an Efficient task asks a question with a box for the answer. Below them, an idle agent has a message box.">

*Answering a stuck agent and a stuck task, and messaging an idle agent, with sample data.*

The app is optional. Without it, Efficient runs open the same page in your browser. For Heavy, the app shows the agents but not the plan or tickets yet. For those, ask the lead or use the [team dashboard](docs/reference.md#team-dashboard).

## Get started

Install these first. Setup does not install them for you.

- **At least one AI tool, signed in:** [Codex](https://developers.openai.com/codex/cli/), [Claude Code](https://code.claude.com/docs/en/setup) or [Antigravity](https://antigravity.google/docs/getting-started/?tab=cli). With two or more, a different AI reviews the work. On Windows, use their own installers, because Efficient cannot start the versions npm installs.
- **For Efficient:** Git and [Node.js 24](https://nodejs.org/). Your tests run inside the sandbox that comes with Codex, so install the Codex CLI even if you don't want Codex to do any work. Without it, you have to agree to run tests with no sandbox.
- **For Heavy:** Git, Node.js 18 or later and the [Herdr desktop app](https://herdr.dev/), a separate program that the AI agents run in.
- **Optional:** GitHub CLI for pull requests.

```sh
git clone https://github.com/ElliotCLawrence/Cletus-Orchestration-Suite.git
cd Cletus-Orchestration-Suite
node setup.cjs           # Shows what each flow still needs. Changes nothing.
node setup.cjs --install # Asks three questions and to save, then installs the skills.
```

The questions are which AI tools may read your projects, how to treat your email in commits, and whether to use the recommended settings. Run it in your own terminal so that you can answer.

Then open your project in a new chat and ask in your own words:

- **Efficient:** in Codex, Claude Code or Antigravity, say "Use efficient orchestration to ...". The agent writes a list of tasks for you to approve, then starts the script.
- **Heavy:** start your AI tool from a terminal inside Herdr (for Codex, type `codex --no-daemon`), then say "Use heavy orchestration to ...".

For Efficient, your project must be a Git repository with at least one commit, a Git name and email, and tests that already pass. If you don't have those yet, ask the agent to help you set them up first.

You don't need to build the app first. To see its view with sample data in your browser:

```sh
node .agents/skills/cletus-orchestration-efficient/scripts/view.mjs --demo
```

[More on setup](docs/reference.md#set-up-a-new-computer) · [Building the companion app](app/README.md#build)

## Cletus Orchestration Efficient: a script runs it

Your agent reads the code and proposes a list of small tasks, each with what must be true when it is done and how risky it is. You approve the list once. For each task, a script then:

1. Has one AI build it in a separate copy of the project.
2. Runs your tests in a sandbox and saves a local commit.
3. Runs the new tests on the old code. At least one should fail there, or the tests don't show that the change works. This is skipped for tasks that don't change behavior.
4. Has a different AI review it (or a fresh session, if you use only one), and sends any problems back to be fixed.

Riskier tasks get more care. For sign-in, privacy, money or data changes, a separate session first writes the tests from the requirements alone, and the builder cannot change them. This and step 3 need a command that runs single test files, which the agent adds to the plan if your project has one. Easier work starts on a cheaper model and moves to a stronger one if the review finds problems.

### Which AI does what?

Efficient picks from the tools you allowed in setup and have installed:

| You have | Builds | Reviews | Near a usage limit |
| --- | --- | --- | --- |
| **Codex, Claude and Antigravity** | Codex | Claude | Codex and Claude can swap, and Antigravity can review |
| **Codex and Claude** | Codex | Claude | They can swap |
| **Codex and Antigravity** | Codex | Antigravity | Waits or pauses |
| **Claude and Antigravity** | Claude | Antigravity | Waits or pauses |
| **Only one** | That one | A fresh session of it | Waits or pauses |

- **High-risk tasks:** if you have both Codex and Claude, Codex always builds and Claude always reviews. They wait instead of swapping.
- **Usage limits:** by default, a tool gets no new work once it reaches 80% of a limit. A run that pauses can be resumed later.
- **Your own choice:** ask your agent for other builders or reviewers when it plans the run.

### While it runs

A task that needs a decision is set aside for you while the others carry on, unless they depend on it. Finished work waits on a local branch. Look it over, then ask your agent to merge it.

Builders and tests run in a sandbox that limits where they can write. They can still read other files on your computer.

<img src="docs/app-tasks.png" width="760" alt="The task list with sample data. One task has passed, one needs you, one is being fixed, one has not started and one is held back. Beside it are the Codex and Claude usage limits, with the point where each one pauses.">

*Tasks and usage limits, with sample data.*

Each run opens this view in the app if you have it, or in your browser. There you can answer a stuck task, pause, stop, resume or skip a task. To open it yourself:

```sh
node .agents/skills/cletus-orchestration-efficient/scripts/view.mjs "/path/to/project"
```

See [the skill](.agents/skills/cletus-orchestration-efficient/SKILL.md) for its settings and limits.

## Cletus Orchestration Heavy: a lead agent runs it

A lead agent runs a team in Herdr, which suits work where the plan will change as you learn more. By default, the designer recommends how many AIs should review the technical design, based on the risk. The team also has each patch reviewed by a different AI and brings release decisions back to you.

<img src="docs/how-my-ai-team-works.png" width="460" alt="A person asks for a recipe app. One AI coordinates design, building and testing. A shared notebook lets another AI pick up the work when the first reaches its usage limit.">

The shared notebook in the comic is a set of local project files. If you turn on checkpoints for a project, the team records the plan, completed work and next steps. If the lead reaches its usage limit, you can approve a new lead to pick up where it left off.

The lead keeps reading and coordinating for as long as the project runs, so this flow can get expensive. To keep that down, use it for the design and the unclear parts, then hand clear tasks to Efficient. Making this flow cheaper is a next step.

## Project status

| Part | Status |
| --- | --- |
| Skills and setup | In use on Windows. Automated tests also run on macOS and Linux. |
| Efficient | Used on a real project, up to six tasks in a row over about an hour. Not yet proven on large codebases. The separate tester is new and has only been tried on a tiny project. |
| Heavy | Used on a real project. Its cost depends a lot on the length of the project and has not been measured. |
| Gemini in Efficient | Can start a run, build and review. It gets no permission to write files: it returns its edits, and the script makes them only inside the project. With other tools available it builds only if you ask for it. |
| Using only one AI tool | New. Tried on a tiny project with Claude alone and with Antigravity alone. |
| Companion app | Tried by hand on Windows only. It builds on macOS and Linux. There are no downloads yet, so you build it yourself, and the installers are not signed. |
| Answering agents from the app | New. Tried with a stand-in agent, not yet with a real Codex or Claude question. Agents on other computers are view only. |

Found a problem? [Open an issue](https://github.com/ElliotCLawrence/Cletus-Orchestration-Suite/issues).

## More

- [Reference](docs/reference.md): every skill and role, settings, Git email privacy, moving work between tools, updates and troubleshooting.
- [Companion app](app/README.md): building it, what it can do and its limits.

To uninstall, delete this project's 12 skill folders from `~/.agents/skills`, `~/.claude/skills` and `~/.gemini/config/skills`. Their names are in the [reference](docs/reference.md#the-skills). Settings and backups are in `~/.config/herdr-orchestration` and `~/.cache/herdr-orchestration`. Uninstall the app like any other. Projects can keep an `.orchestration` folder and `autopilot/` branches, so check them for work you want before deleting them.

## License and attribution

Cletus Orchestration is licensed under the [Apache License 2.0](LICENSE). This independent project includes the Herdr TUI skill and the Core and desktop manuals under the same license. See [third-party notices](THIRD_PARTY_NOTICES.md) for the exact releases, original sources and attribution.
