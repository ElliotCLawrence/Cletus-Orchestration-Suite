# Technical design

For a small change, provide the problem and acceptance example, proposed change with affected files, and verification plan in the ticket. For a larger change, use the project's design convention or the outline below. Put the design in the handoff unless a project artifact is requested or customary. Identify the version so review and tickets refer to the same decisions.

1. **Outcome and scope.** Who is affected, current behavior, desired behavior, constraints and exclusions.
2. **Requirements.** Give each criterion an ID and a concrete observable result. Include performance, reliability, accessibility or privacy requirements where relevant. Mark unknown targets as open questions.
3. **Experience.** Map the user journey, navigation, key screens, content, feedback, empty and failure states. Include a sketch or flow when layout or interaction is consequential.
4. **Architecture.** Show components and data flow, storage, ownership and trust boundaries. Explain the stack choice and rejected alternatives. Specify interfaces with example inputs, outputs, errors and compatibility expectations.
5. **Delivery.** List tickets with dependencies, file boundaries, shared contracts, acceptance IDs and test owners. Identify migrations, rollout, observability and recovery where relevant.
6. **Verification.** Map each criterion to a check, owner, fixture and expected evidence. Flag missing harnesses before assigning implementation.
7. **Decisions.** List assumptions, risks, unresolved choices, recommendation, recommended number of reviewers with the reason, and reviewer findings. Ask the user about consequential open decisions before committing to them.

Example trace

| Criterion | Change | Proof |
| --- | --- | --- |
| A1. A failed save preserves the draft and permits retry | B1 returns a retryable error. B2 keeps local edits and announces failure. | T1 simulates a failed save, checks the draft and retries successfully without a duplicate. |
