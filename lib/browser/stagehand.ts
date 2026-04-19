import { Stagehand } from "@browserbasehq/stagehand";
import { env } from "@/lib/env";

/** Spin up a Browserbase session backed by Stagehand v3. */
export async function startBrowser(): Promise<Stagehand> {
  const sh = new Stagehand({
    env: "BROWSERBASE",
    apiKey: env.BROWSERBASE_API_KEY,
    projectId: env.BROWSERBASE_PROJECT_ID,
    model: {
      modelName: "anthropic/claude-sonnet-4-6",
      apiKey: env.ANTHROPIC_API_KEY,
    },
    verbose: 0,
  });
  await sh.init();
  return sh;
}

export async function browserGoto(sh: Stagehand, url: string): Promise<void> {
  const page = sh.context.activePage();
  if (page) {
    await page.goto(url);
  } else {
    await sh.context.newPage(url);
  }
}

export async function browserAct(sh: Stagehand, instruction: string): Promise<string> {
  const result = await sh.act(instruction);
  return JSON.stringify(result);
}

export async function browserExtract(sh: Stagehand, instruction: string): Promise<string> {
  const result = await sh.extract(instruction);
  return JSON.stringify(result).slice(0, 4096);
}

export async function browserSnapshot(sh: Stagehand): Promise<Buffer | null> {
  const page = sh.context.activePage();
  if (!page) return null;
  return page.screenshot();
}
