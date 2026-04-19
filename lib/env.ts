import { z } from "zod";

const Env = z.object({
  ANTHROPIC_API_KEY: z.string().min(1),
  E2B_API_KEY: z.string().min(1),
  BROWSERBASE_API_KEY: z.string().min(1),
  BROWSERBASE_PROJECT_ID: z.string().min(1),
  GITHUB_TOKEN: z.string().optional(),
  DATABASE_PATH: z.string().default("./loop.db"),
  MAX_ITERATIONS: z.coerce.number().int().positive().default(20),
  AGENT_MODEL: z.string().default("claude-opus-4-7"),
});

export type Env = z.infer<typeof Env>;

// Lazy-parse on first property access so Next.js module evaluation at build
// time doesn't throw when env vars aren't set.
let _parsed: Env | undefined;

function parsed(): Env {
  _parsed ??= Env.parse(process.env);
  return _parsed;
}

export const env: Env = new Proxy({} as Env, {
  get(_t, prop: string) {
    return parsed()[prop as keyof Env];
  },
});
