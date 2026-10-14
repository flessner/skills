# Skills

My personal agent skills for Claude Code and Codex.

## Install

```bash
npx skills add flessner/skills -g -a claude-code -a codex
```

Update with `npx skills update`. Re-run `add` to pick up new skills.

## Layout

```
skills/
└── <name>/
    ├── SKILL.md
    └── ...           supporting files the skill reads
```

A skill that isn't ready yet sets `metadata.internal: true` in its frontmatter, which hides it from `npx skills` until the flag is removed.
