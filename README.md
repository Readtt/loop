# Loop

> *Give it a repo. Give it a goal. Watch it work.*

Loop is an autonomous agent that clones your GitHub repository into a cloud sandbox, runs the code, drives a real browser, and iterates until your goal is met — or it tells you why it can't be.

No test scripts to write. No CI config to maintain. Just a goal in plain English.

---

## What it does

```
┌─ You ─────────────────────────────────────────────────────┐
│  repo: github.com/you/app                                  │
│  goal: "make the test suite pass"                          │
└───────────────────────────┬───────────────────────────────┘
                            │
                  ┌─────────▼──────────┐
                  │   E2B sandbox VM   │
                  │  clone → install   │
                  └─────────┬──────────┘
                            │
              ┌─────────────▼──────────────┐
              │       Claude (agent)        │
              │                            │
              │  read files                │
              │  edit code                 │
              │  run shell commands        │
              │  navigate & click browser  │
              │  extract page content      │
              └──────┬────────────┬────────┘
                     │            │
               pass? │            │ fail?
                     │            │
              ┌──────▼──┐   ┌────▼──────────┐
              │ done ✓  │   │ patch + retry  │
              └─────────┘   └───────────────┘
```

Every tool call, fix, and token is shown live in the UI.

---

## Setup

### Keys you need

| Service | Env var | Get it at |
|---|---|---|
| Anthropic | `ANTHROPIC_API_KEY` | [console.anthropic.com](https://console.anthropic.com) |
| E2B | `E2B_API_KEY` | [e2b.dev/dashboard](https://e2b.dev/dashboard) |
| Browserbase | `BROWSERBASE_API_KEY` + `BROWSERBASE_PROJECT_ID` | [browserbase.com](https://browserbase.com/settings) |
| GitHub | `GITHUB_TOKEN` | [github.com/settings/tokens](https://github.com/settings/tokens) *(private repos only)* |

### Steps

```bash
# 1. Copy env template and fill in keys
cp .env.example .env.local

# 2. Create the database
pnpm init-db

# 3. Start
pnpm dev
```

Open [localhost:3000](http://localhost:3000). Paste a repo, write a goal, hit **Run Loop**.

---

## Goals that work

| Type | Example goal |
|---|---|
| Fix tests | *"Make the test suite pass without weakening any assertions"* |
| E2E flow | *"Verify a user can sign up and reach /dashboard"* |
| API smoke | *"Ensure `client.listItems()` returns real data from the live API"* |
| Bug hunt | *"Find and fix any runtime errors when starting the app"* |

---

## Config

| Var | Default | What it does |
|---|---|---|
| `DATABASE_PATH` | `./loop.db` | SQLite file location |
| `MAX_ITERATIONS` | `20` | How many agent turns before giving up |
| `AGENT_MODEL` | `claude-opus-4-7` | Claude model powering the loop |

---

## Under the hood

- **Sandbox**: [E2B](https://e2b.dev) — isolated cloud VMs, spun up per job, torn down when done
- **Browser**: [Browserbase](https://browserbase.com) + [Stagehand](https://github.com/browserbasehq/stagehand) — real Chrome, driven with natural language
- **Agent**: [Claude](https://anthropic.com) with tool use — reads, edits, runs, then decides what to do next
- **Storage**: SQLite (local) — no infra required, just `pnpm init-db`

---

## Troubleshooting

**Clone fails** — Make sure `E2B_API_KEY` is valid. For private repos, set `GITHUB_TOKEN`. The sandbox needs outbound HTTPS to reach GitHub.

**Job stuck on "running"** — Check the iteration log. A long-running shell command may have hit the default 120s timeout. The agent can pass a higher `timeout_ms` on the next attempt.

**Browser tools never fire** — Verify `BROWSERBASE_API_KEY` and `BROWSERBASE_PROJECT_ID`. The agent only starts a browser session when the goal requires it.
