# Model selection

Use the [versioned preferences](../config/models.json) bundled with this skill. The lead applies them when staffing a ticket. Do not silently change an active session, a user's saved settings or the models required by the project. The planner recommends candidates and argument arrays. It never contacts a provider or starts an agent.

## Choose a team

1. Honor explicit user assignments and provider restrictions first. Use the smallest team that satisfies [review requirements](review.md). Reserve an eligible independent reviewer before assigning writers. Under platform policy, if all configured hosts contributed to one indivisible patch, block and separate contributions for independent review. A design waiver cannot waive code review.
2. Start with Balanced role order and explicit effort. Routine builder and tester use Helium Medium. Complex builder uses Astra High. Designer uses Opus High. Balanced and Adaptive lead defaults to `gpt-6.3-astra` Low (`astra`). Optional explicit Low aliases `astra62` (`gpt-6.2-astra`), `sol62` (`gpt-6.2-sol`) and `terra61` (`gpt-6.1-terra`) apply only to `orchestrator` under Adaptive (`--prefer <alias>`); Balanced ignores `--prefer`. They have no effect on other roles, including fallback. Release uses Astra Medium. Learner uses Opus Medium. Code review uses High and the configured independence rule. For design review launch a fresh independent reader for each seat. The designer's own host takes part under **all**, or when other hosts cannot fill the confirmed number. Under **independent** the planner does not know the designer, so the reviewer may be on the same host, in a separate session.
3. Use Low for simple coordination or mechanical work, Medium for normal implementation, and High for consequential decisions, integration risks, design and review. If a concrete failure persists after a new diagnostic, raise one step only when additional reasoning could resolve it. Reserve XHigh for a difficult, bounded case. Reduce effort again after that ticket. Never increase effort to fix an expired login or unavailable tool. Never start Persistent automatically. An explicit user choice of Persistent stays outside this planner.
4. Follow [usage management](usage-management.md) before dispatch. Reuse a suitable existing worker when it owns the same task. Preserve fresh reviewer independence. For each new desktop worker under the tabs setting follow [visible tabs](worker-tabs.md).
5. Record the requested host, model, effort and reason. Confirm the actual launch model and effort from the worker or client when possible; report unknowns and substitutions. Keep your own context small: compact checkpoints, bounded waits and minimal terminal tails. At a milestone you may propose a fresh lead session, with user approval. If the effective settings violate a user constraint, pause that assignment. Supply the smallest context needed for the ticket.

## Offline planning

Run these from the cletus-orchestration-heavy skill folder. If Node is unavailable, read the JSON and apply the same rules manually.

```sh
node scripts/plan.cjs orchestrator
node scripts/plan.cjs builder
node scripts/plan.cjs builder --level high
node scripts/plan.cjs design-review --reviewers 2 --authors claude   # recommended setting, two or more platforms
node scripts/plan.cjs design-review --reviewers 1 --authors codex    # recommended setting, one platform
node scripts/plan.cjs design-review                                  # all or independent setting
node scripts/plan.cjs reviewer --authors codex,claude
node scripts/plan.cjs tester --host agy
node scripts/plan.cjs release --signals observations.json
```

Role names are orchestrator, task-manager, designer, builder, reviewer, tester, learner, release and design-review. Use --host only for a required platform, --authors for every contributor to a code patch or for the designer's platform, --reviewers for the confirmed number of design reviewers, --panel for the platforms already chosen for that design, --level for a justified override, --max-workers for a narrower run budget or user-authorized run cap, and --cap-approved separately when raising above the profile cap (team approval alone never authorizes a cap raise). --prefer takes one configured alias for a verified lesson, never a provider constraint. If exact model selection is required, verify the result or stop. Exit 0 means candidates, 1 means blocked slots (complete the available independent design reviews), 2 means invalid input. No output proves readiness or approval.

## Preflight before launching

- Check current CLI help and availability in the worker's actual environment. Codex exposes `codex debug models` on supported versions. Claude Code supports `--model` and `--effort`. Use its model picker to verify access. Check `agy models` for exact combinations.
- Use the returned arguments as separate literal values. Codex Core workers need `--no-daemon`. The installed CLI accepts `-c model_reasoning_effort=medium` as a per-session override. If a later build removes this option, check the supported equivalent before starting. AGY uses a combined model-effort ID. For direct Core launches use the initial prompt form required by each CLI. For desktop tabs pass the initial assignment through the app's task field only.
- If a requested combination is unavailable, exclude it and replan. Never silently let a more expensive saved effort take over. A model switch inside the same platform cannot satisfy cross-platform review. Do not replace a missing design seat with an extra session on another host.
