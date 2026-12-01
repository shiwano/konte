---
name: template-skills-guide
description: Conventions for authoring the skills konte ships into user projects and the shipped workspace AGENTS.md. Read before adding, editing, or restructuring a template skill or that AGENTS.md.
user-invocable: false
---

Conventions for the skills `konte workspace new` writes into every user project (`src/cli/templates/workspace/dot.agents/skills/<skill>/`) and its `AGENTS.md` (`src/cli/templates/workspace/AGENTS.md`), not this repo's dev skills. Done = single-purpose, terse-first, and passing `skills:check`.

Audience: the agent in a user's konte project, mid-task — never the konte maintainer or the human.

- Ship as managed files (`.agents/skills/` and `.claude/skills/` in `MANAGED_PREFIXES`) — re-synced on `konte` upgrade, overwriting a user's local edits. Author here, never in a user project.

## Single source, claude mirror

- Author only under `dot.agents/skills/` — embed (`scripts/embed-templates.ts`) mirrors each skill's `SKILL.md` and `references/` verbatim to a `.claude/skills/` twin; sidecars aren't mirrored. Codex reads `dot.agents/skills/` directly; Claude Code reads the mirror.
- Never touch `dot.claude/skills/` — embed throws on a hand-written `SKILL.md` there; only its `README.md` (ignored by embed) belongs there.
- Plugin skills live in `integrations/plugin/plugins/konte/skills/` — shipped by the marketplace, not `workspace new`; no `konte-` prefix (the namespace supplies it).
- The plugin ships only `setup`, which installs the binary into a workspace; `konte-upgrade` updates it from inside one.
- Muse skills live in `integrations/muse/` — copied by the user into `~/workspace/custom-skills/` from `main`; `konte-setup` mirrors the plugin's `setup`.
- `.github/workflows/publish-plugin.yml` publishes `integrations/plugin/` to the orphan `plugin` branch users add (`shiwano/konte@plugin`).

## Subagents

- Single source: `src/cli/templates/agents/<name>.md` — client-neutral frontmatter (`name`, `description`) over the instructions body. Embed generates `.claude/agents/<name>.md` and `.codex/agents/<name>.toml` (body → `developer_instructions`); a hand-written file under either path fails the build.
- Critics are fresh-spawned, read-only, findings-only — `konte-direction-critic` reads the direction, `konte-prompt-critic` the prompts, `konte-staging-critic` pending panel compositions, `konte-animatic-critic` the board or plates, and `konte-video-critic` motion takes.
- The calling skill owns when to spawn and how to handle findings.

## Naming

The directory name is the `name:`:

- User-invocable (`user-invocable: true`, a human slash-command) — `konte-<verb/noun>` (`konte-checkin`, `konte-comfy-workflow`).
- Agent-only (`user-invocable: false`), by who routes to it:
  - `<step>-playbook` — `konte status` names it from the video's state (`Playbook:`); it carries the video from one state to the next (`drafting-playbook`, `export-playbook`). It names no other playbook — `konte status` names the next.
  - `<topic>-guide` — a playbook, a skill or a task routes to it by topic (`composition-guide`, `production-guide`).

## Frontmatter

```yaml
---
name: <matches the directory name>
description: <what it covers — when to read/use it>
user-invocable: true | false
argument-hint: <args> # optional, user-invocable skills that take an argument only
---
```

- `description` is all the agent sees when choosing whether to open the skill, and it loads every turn — state the coverage and the trigger once; a topic list followed by a "Read when…" list repeating it is the usual waste:
  - agent-only: `Read when adding, editing, or wiring shots and assets in a definition file.`
  - user-invocable: `Use when the user wants to "complete the animatic", generate or refine panels, or run the animatic stage.`
  - playbook: coverage only — `konte status` is its trigger; add a `Read…` clause only for what state cannot show (a request to restructure the shots).
- It is an unquoted YAML scalar — ` #` starts a comment and silently truncates the rest; `: ` breaks the parse. Use an em dash, and never a space before a `#`.

## Body

- Open every skill with one prose sentence fixing its scope and definition of done — the one prose exemption.
- Voice: terse-first — one rule per line, why as an inline clause (`rule — why`). Fewer tokens at the same effect — never drop a why or a judgment to save space.
- Branches are routing lists — an if-X-then-Y fork is a `- symptom/state → destination` bullet list.
- No markdown tables — the formatter pads every cell, so a table costs more tokens than bullets. A row with N columns is one bullet: `- key (dimension; dimension) — the rest`.
- Show the smallest correct DSL/CLI snippet, don't narrate it.
- No bold, except on the one or two rules in a skill an agent is most likely to break.

## Where new knowledge goes

First match:

- konte can derive it, or report it as a finding → the CLI, no skill.
- True of one model only → that adapter's craft guide.
- A new state of the video to carry forward → a new playbook, its name added to `PLAYBOOKS` (`src/core/playbook.ts`), a rule to `playbooksForStatus`.
- A step of an existing playbook → that playbook.
- A topic an existing guide owns → that guide, or its `references/` when only some pieces need it.
- A topic two skills would both state → a new guide.

Playbooks — ordered steps:

- State the entry conditions — check state or backend health when the task depends on it; route failures to the guide that resolves them.
- State the completion condition and what to report or hand off — a verification command when one can check it; a chat report can itself be the result.
- State approval boundaries and exclusions where needed — `## Confirm before` / `## Don't` when they need a separate section.
- Surface costly/destructive choices to the human rather than guessing.

Guides — organized by topic (`composition-guide`, `authoring-guide`); a guide may carry ordered steps (`review-guide`):

- Lead with `## Routing` (a `- X → destination` list, see authoring-guide's) when the skill exists to make a choice.
- Catalog patterns/recipes under their own subheadings (composition-guide's `references/staging-patterns.md`), each with the smallest correct snippet.
- Close with `## Pitfalls` (each mistake + its fix) and `## Verify` (the cheap command that confirms the work) where they apply.

Across both:

- A "before every X" rule lives in the skill that owns X — a skill is read once per session, so a directive parked upstream is silent at the X.
- One owner per rule — a sibling that needs it routes there by name (`read the staging-guide skill`), never restates it. Carve a guide out when two skills would repeat the same material.
- Keep the shipped `AGENTS.md` minimal — it loads every turn. Push first-time/conditional knowledge into a `*-guide` behind a one-line pointer; only always-on rules (security) stay.
- Link a sibling skill once per file, where the agent acts on it — the `## Routing` list (or the skill's designated routing bullet) is the router; a later step needing the same destination just states its rule. Cut the attribution (`(per staging-guide)` on a rule already stated in place), the re-route from a `references/` doc back to what its parent SKILL routes, and the back-link to the caller ("this feeds drafting-playbook"). A `## Don't` / preflight-bail / Done-step pointer is a guardrail — keep it.

## Check before you ship

- Budget — `bun run skills:check` (`.waza.yaml`): each `SKILL.md` and `src/cli/templates/agents/*.md` ≤ 3000, each `references/*.md` ≤ 1500. Over budget = inlined detail to route into `references/`, don't pad.
- Journey budget — the same command runs `scripts/check-journeys.ts`, which defines each journey's files and budget. Renaming or splitting a journey file means updating its entry; a new shipped subagent with no journey fails the check.
- Prose — run `konte-prose-trim` on what changed.
