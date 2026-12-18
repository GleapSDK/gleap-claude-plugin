#!/usr/bin/env node
// Rewrites skills/ from a Gleap Server checkout, the one source of Gleap's
// skills: every folder in the Server's skills/ whose SKILL.md says
// `owner: coding-app` becomes skills/<name>/ here, its SKILL.md with the
// frontmatter Claude Code and Codex read (name and description) and the same
// body, its other files (workflows/) as they are. The Server serves the same
// folders to Gleap's agents and through the Gleap MCP (list_skills, get_skill).
//
//   node dev/sync-skills.mjs [--server=/path/to/Server]          rewrite skills/
//   node dev/sync-skills.mjs [--server=/path/to/Server] --check  exit 1 when skills/ is stale
//
// Without --server, the sibling checkout ../Server of this repository is read.
// Then run node dev/sync-us-plugin.mjs for the US copy. Edit the Server's
// skills/, never skills/ here by hand.
import { cpSync, existsSync, mkdirSync, mkdtempSync, readFileSync, readdirSync, rmSync, statSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join, relative, resolve } from "node:path";
import { fileURLToPath } from "node:url";

const root = join(dirname(fileURLToPath(import.meta.url)), "..");
const target = join(root, "skills");
const serverArg = process.argv.find((arg) => arg.startsWith("--server="));
const server = resolve(serverArg ? serverArg.slice("--server=".length) : join(root, "..", "Server"));
const source = join(server, "skills");
const CODING_APP = "coding-app";

// The frontmatter's top-level scalars (name, description, owner): plain, or
// quoted as YAML writes them. Nested fields are skipped; they are the Server's.
const scalarOf = (raw, where) => {
  if (raw.startsWith('"')) return JSON.parse(raw);
  if (raw.startsWith("'")) {
    if (!raw.endsWith("'")) throw new Error(`${where}: unterminated quoted value`);
    return raw.slice(1, -1).replaceAll("''", "'");
  }
  return raw;
};

const parseSkill = (text, where) => {
  const match = /^---\n([\s\S]*?\n)---\n\n([\s\S]*)\n$/.exec(text);
  if (!match) throw new Error(`${where}: expected frontmatter, a blank line, the body and a final line break`);
  const fields = {};
  for (const line of match[1].split("\n")) {
    const field = /^([A-Za-z][A-Za-z0-9]*):(?: (.*))?$/.exec(line);
    if (field && field[2] !== undefined) fields[field[1]] = scalarOf(field[2], where);
  }
  return { fields, body: match[2] };
};

const listFiles = (dir) => {
  const out = [];
  const walk = (d) => {
    for (const name of readdirSync(d)) {
      const p = join(d, name);
      if (statSync(p).isDirectory()) walk(p);
      else out.push(relative(dir, p));
    }
  };
  if (existsSync(dir)) walk(dir);
  return out.sort();
};

const build = (out) => {
  const names = [];
  for (const name of readdirSync(source).sort()) {
    const dir = join(source, name);
    if (!statSync(dir).isDirectory()) continue;
    const where = `Server skills/${name}/SKILL.md`;
    const { fields, body } = parseSkill(readFileSync(join(dir, "SKILL.md"), "utf8"), where);
    if (fields.owner !== CODING_APP) continue;
    if (fields.name !== name || typeof fields.description !== "string" || !fields.description) {
      throw new Error(`${where}: needs name (the folder) and description`);
    }
    // Claude Code and Codex read the description as written, so it goes out unquoted.
    mkdirSync(join(out, name), { recursive: true });
    writeFileSync(join(out, name, "SKILL.md"), `---\nname: ${name}\ndescription: ${fields.description}\n---\n\n${body}\n`);
    for (const file of listFiles(dir).filter((file) => file !== "SKILL.md")) {
      mkdirSync(dirname(join(out, name, file)), { recursive: true });
      cpSync(join(dir, file), join(out, name, file));
    }
    names.push(name);
  }
  if (!names.length) throw new Error(`No coding-app skill in ${source}`);
  return names;
};

const sameTree = (a, b) => {
  const fa = listFiles(a);
  const fb = listFiles(b);
  if (fa.join("\n") !== fb.join("\n")) return false;
  return fa.every((f) => readFileSync(join(a, f)).equals(readFileSync(join(b, f))));
};

if (!existsSync(source)) {
  console.error(`No skills/ folder in ${server}: pass --server=/path/to/Server`);
  process.exit(2);
}
const fresh = mkdtempSync(join(tmpdir(), "gleap-skills-"));
try {
  const names = build(fresh);
  if (process.argv.includes("--check")) {
    if (!sameTree(fresh, target)) {
      console.error(`skills/ is out of date with ${source}. Run: node dev/sync-skills.mjs --server=${server}`);
      process.exit(1);
    }
    console.log(`skills/ is up to date with ${source}`);
  } else {
    rmSync(target, { recursive: true, force: true });
    cpSync(fresh, target, { recursive: true });
    console.log(`wrote skills/ from ${source}: ${names.join(", ")}. Now run node dev/sync-us-plugin.mjs`);
  }
} finally {
  rmSync(fresh, { recursive: true, force: true });
}
