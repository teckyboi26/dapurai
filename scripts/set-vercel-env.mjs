// Add env vars to Vercel via stdin pipe.
import { readFileSync } from "node:fs";
import { execSync } from "node:child_process";

const env = readFileSync(".env.local", "utf8");
const vars = {};
for (const line of env.split("\n")) {
  const m = line.match(/^([A-Z_]+)=(.+)$/);
  if (m) vars[m[1]] = m[2].trim();
}

// Skip Vercel's own OIDC token and empty values.
delete vars.VERCEL_OIDC_TOKEN;
const entries = Object.entries(vars).filter(([, v]) => v.length > 0);

for (const [key, value] of entries) {
  console.log(`Adding ${key}...`);
  try {
    execSync(`npx --yes vercel@latest env add ${key} production --force`, {
      input: `${value}\n`,
      encoding: "utf8",
      stdio: ["pipe", "pipe", "pipe"],
      timeout: 60_000,
    });
    console.log(`  ✓ ${key} added`);
  } catch (e) {
    console.log(`  ✗ ${key}: ${e.message.split("\n")[0]}`);
  }
}
console.log("DONE");
