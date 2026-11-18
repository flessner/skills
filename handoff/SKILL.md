---
name: handoff
description: Write a handoff document for a fresh agent. Load when the user asks for a handoff or wants to continue this work in a new session.
disable-model-invocation: true
---

A handoff is a document that lets a fresh agent continue this conversation's work without having seen it. This skill writes one to a temporary folder.

1. Take the arguments as what the next session is for. Without arguments, it continues the work in progress.
2. Write the document for that purpose. It is complete when every decision, open question and next step that lives only in this conversation is in it:
   - Whatever a spec, plan, issue, commit or diff already captures is referenced by path or URL.
   - Name the skills the next agent should load.
   - Redact secrets and personal information.
3. Save it as `handoff.md` in a new `mktemp -d` folder.
4. Give the user its path.
