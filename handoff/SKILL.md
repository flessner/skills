---
name: handoff
description: Compile this conversation into a handoff for a fresh agent. Load when the user asks for a handoff or wants to continue this work in a new session.
---

A handoff is prompt text that lets a fresh agent continue this conversation's work without having seen it. This skill compiles one and gives it to whatever starts the next session.

## Inputs

Inputs come from what the user said when asking for the handoff. One without a default is settled in the steps.

| Input   | Default |
| ------- | ------- |
| Request | -       |

## Steps

1. Settle the request, what the next session is to do: what the user said when asking for the handoff, else what the conversation makes plain. When neither settles it, ask the user.

2. Compile the handoff as prompt text, kept in this conversation. It is complete when a fresh agent can do that work from it alone: every decision, open question and next step that lives only in this conversation is in it.
   - Files are named by their path from the repository root, so the handoff reads the same from another checkout.
   - Whatever a spec, plan, issue, commit or diff already captures is referenced by path or URL.
   - Uncommitted changes the work needs are named, together with the checkout that holds them, so the next agent can find them.
   - It names the skills the next agent should load.
   - Secrets and personal information are redacted.

3. Give the handoff to what starts the next session. When the request names it, such as a herdr worktree, the handoff is the prompt that session starts with. Otherwise show it to the user in a code block, ready to paste.
