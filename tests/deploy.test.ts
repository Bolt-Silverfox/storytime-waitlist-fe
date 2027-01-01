import { test } from "node:test";
import assert from "node:assert/strict";
import { readdirSync, readFileSync } from "node:fs";

const read = (path: string) => readFileSync(new URL(`../${path}`, import.meta.url), "utf8");

const sourceFiles = (dir: string): string[] =>
  readdirSync(new URL(`../${dir}`, import.meta.url), { recursive: true, withFileTypes: true })
    .filter((entry) => entry.isFile() && /\.(ts|tsx)$/.test(entry.name))
    .map((entry) => `${entry.parentPath}/${entry.name}`);

test("no pnpm/action-setup step pins a version that differs from packageManager", () => {
  const packageManager = JSON.parse(read("package.json")).packageManager as string;
  const declared = packageManager.replace(/^pnpm@/, "").split("+")[0];
  const workflows = readdirSync(new URL("../.github/workflows", import.meta.url));
  const step = /uses: pnpm\/action-setup@\S+\n(\s+)with:\n((?:\1\s+.*\n)+)/g;
  for (const file of workflows) {
    const text = read(`.github/workflows/${file}`);
    for (const match of text.matchAll(step)) {
      const version = /^\s+version:\s*["']?([^"'\s]+)/m.exec(match[2])?.[1];
      if (version !== undefined) assert.equal(version, declared, file);
    }
  }
});

test("every NEXT_PUBLIC_ value the code reads is a Docker build arg and is passed by the production deploy", () => {
  const files = [
    ...["app", "components", "lib", "contexts"].flatMap(sourceFiles),
    new URL("../constants.ts", import.meta.url).pathname,
    new URL("../instrumentation-client.ts", import.meta.url).pathname,
  ];
  const names = new Set(
    files.flatMap((file) =>
      [...readFileSync(file, "utf8").matchAll(/process\.env\.(NEXT_PUBLIC_[A-Z_]+)/g)].map(
        (m) => m[1],
      ),
    ),
  );
  assert.ok(names.has("NEXT_PUBLIC_SITE_URL") && names.has("NEXT_PUBLIC_NOINDEX"));

  const dockerfile = read("Dockerfile");
  const builder = dockerfile.slice(
    dockerfile.indexOf("AS builder"),
    dockerfile.indexOf("RUN pnpm build"),
  );
  const buildArgs = /build_args: \|\n((?:\s+.*\n)+)/.exec(
    read(".github/workflows/deploy-production.yml"),
  )?.[1];
  for (const name of names) {
    assert.match(builder, new RegExp(`^ARG ${name}$`, "m"), `Dockerfile builder ARG ${name}`);
    assert.match(buildArgs ?? "", new RegExp(`^\\s+${name}=`, "m"), `deploy-production build_args ${name}`);
  }
});
