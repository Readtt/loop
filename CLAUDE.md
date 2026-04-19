# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

## Commands

```bash
pnpm dev          # start dev server (Next.js + Turbopack)
pnpm build        # production build
pnpm lint         # ESLint
pnpm typecheck    # tsc --noEmit
pnpm format       # Prettier over **/*.{ts,tsx}
```

Add shadcn components:
```bash
pnpm dlx shadcn@latest add <component>
# components land in components/ui/
```

No test runner is configured yet.

## Architecture

Loop is an **autonomous debugging and testing agent**. A user submits a GitHub repo URL + a plain-English goal; the system clones the repo into an E2B sandbox, runs an agent loop (Claude with tool use), and repeats until the goal is satisfied or a max-iteration cap is hit.

The Next.js app is both the **UI and the backend** — API routes fire a background async `runJob()` and return `202` immediately. SQLite (`better-sqlite3`) persists jobs, iterations, and logs. There is no job queue for the MVP; `runJob` is a detached promise.

### Key directories (planned)

```
app/
  page.tsx                  # dashboard: new-job form + job list
  jobs/[id]/page.tsx        # job detail: goal, status, live log, diff
  api/jobs/…                # REST: create, list, get, SSE stream
lib/
  env.ts                    # zod-validated env vars
  db/                       # better-sqlite3 CRUD (no ORM)
  github/clone.ts           # build clone URL (token-aware for private repos)
  sandbox/e2b.ts            # thin wrapper: exec, read/write files
  browser/stagehand.ts      # Browserbase + Stagehand (natural-language browser actions)
  loop/
    orchestrator.ts         # runJob(jobId) — the main loop
    tools.ts                # Anthropic tool schemas + dispatch table
    prompts.ts              # system prompt + goal templater
    detect.ts               # detect package manager, start command
components/
  ui/                       # shadcn primitives
scripts/
  init-db.ts                # apply schema.sql once
```

### Agent loop (orchestrator.ts)

1. Create E2B sandbox → `git clone` → detect PM → `pnpm/npm install`.
2. Enter a `for` loop (max `MAX_ITERATIONS`, default 20).
3. Each iteration: call `anthropic.messages.create` with the full tool list.
4. Dispatch tool calls (`run_shell`, `read_file`, `edit_file`, `browser_act`, etc.) and feed results back as `tool_result` blocks.
5. Write an `iterations` row after each round (assistant content + tool results as JSON blobs).
6. Exit when agent calls `mark_goal_satisfied` / `mark_goal_failed`, or when iterations are exhausted.
7. Persist `git diff HEAD` as the final diff; tear down sandbox.

### Context-window budgeting

Per-tool output is capped before it reaches Claude:
- `read_file`: 20 KB / 200 lines (supports `offset`/`limit` params)
- `run_shell`: stdout and stderr each tail-truncated to 2 KB
- `list_files`: depth 3, `node_modules`/`.git` excluded

The orchestrator compacts the `messages` array to the last 6 iteration pairs when the running token count exceeds ~120K.

### Data model (SQLite, 3 tables)

| Table | Key columns |
|---|---|
| `jobs` | `id`, `repo_url`, `goal`, `status`, `summary`, `diff`, timestamps |
| `iterations` | `job_id`, `idx`, `assistant` (JSON), `tool_results` (JSON), token counts |
| `logs` | `job_id`, `level`, `message` |

### Environment variables

See `.env.example` (to be created). Required:
- `ANTHROPIC_API_KEY`
- `E2B_API_KEY`
- `BROWSERBASE_API_KEY` + `BROWSERBASE_PROJECT_ID`
- Optional: `GITHUB_TOKEN` (private repos), `DATABASE_PATH` (default `./loop.db`), `MAX_ITERATIONS` (default 20), `AGENT_MODEL` (default `claude-opus-4-7`)

### Next.js / SQLite gotcha

`better-sqlite3` is a native module. `next.config.mjs` must include:
```js
serverExternalPackages: ['better-sqlite3']
```
API routes that touch the DB need `export const runtime = "nodejs"`.

## Conventions

- Path alias `@/*` resolves to the project root.
- `lib/utils.ts` exports `cn()` (`clsx` + `tailwind-merge`) — use it for all className composition.
- shadcn style is `radix-luma`, base color `neutral`, CSS variables enabled. Do not override Tailwind theme tokens directly; use CSS variables via `globals.css`.
- Tailwind v4 — no `tailwind.config.*` file; config is in `postcss.config.mjs` and `globals.css`.
- Prettier runs `prettier-plugin-tailwindcss` — class order is auto-sorted on format.
