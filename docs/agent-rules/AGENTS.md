# AGENTS.md

This file is the same content as [`CLAUDE.md`](./CLAUDE.md) in this folder,
under the filename that Codex, Cursor, Copilot and several other tools look
for.

**Keep one canonical copy.** Two divergent rule files is worse than none — an
agent will read whichever it finds and you will not know which one it followed.
Pick a home and symlink or copy on release:

```bash
# from your repo root
cp docs/agent-rules/CLAUDE.md ./CLAUDE.md
cp docs/agent-rules/CLAUDE.md ./AGENTS.md
```

Which filename each tool reads (as of August 2026 — verify against current
docs, this changes):

| Tool | Reads |
|---|---|
| Claude Code | `CLAUDE.md` (root, and nested per-directory) |
| Codex / Codex CLI | `AGENTS.md` |
| Cursor | `.cursor/rules/*.md`, and `AGENTS.md` |
| GitHub Copilot | `.github/copilot-instructions.md` |
| Windsurf | `.windsurfrules` |
| Gemini CLI | `GEMINI.md` |

## A note on scoping

Most of these tools support **nested** rule files that apply only to a
subtree. That is worth using in a large Angular repo:

```
CLAUDE.md                      # the dialect, the whole repo
src/app/features/CLAUDE.md     # "features never import from other features"
src/app/shared/ui/CLAUDE.md    # "components here inject nothing"
```

The nested files are short and specific, and they fire exactly where the
constraint applies. A single 400-line root file gets skimmed; a 5-line file
next to the code gets followed.
