import type { Sandbox } from "e2b";
import { WORKSPACE } from "@/lib/constants";

/** Returns the package manager to use based on lock files found in WORKSPACE. */
export async function detectPackageManager(
  sbx: Sandbox,
): Promise<"pnpm" | "yarn" | "npm"> {
  try {
    const files = await sbx.files.list(WORKSPACE);
    const names = files.map((f: { name: string }) => f.name);
    if (names.includes("pnpm-lock.yaml")) return "pnpm";
    if (names.includes("yarn.lock")) return "yarn";
    return "npm";
  } catch {
    return "npm";
  }
}

/** Tries to infer the command to start the app (for testing). */
export async function detectStartCommand(sbx: Sandbox): Promise<string | null> {
  try {
    const text = await sbx.files.read(`${WORKSPACE}/package.json`);
    const pkg = JSON.parse(text) as { scripts?: Record<string, string> };
    if (pkg.scripts?.dev) return "npm run dev";
    if (pkg.scripts?.start) return "npm start";
    return null;
  } catch {
    return null;
  }
}
