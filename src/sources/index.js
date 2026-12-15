// Where the list of changes comes from. Every source returns { changes: string[], timestamp: string|null }:
// only titles, never authors, hashes, bodies or file lists.

const fs = require("node:fs");
const path = require("node:path");
const { execFileSync } = require("node:child_process");
const { readGit } = require("./git");
const { readList } = require("./list");
const { readPerforce } = require("./perforce");
const { readPlastic } = require("./plastic");

const SOURCES = { git: readGit, perforce: readPerforce, plastic: readPlastic };
const ALIASES = { p4: "perforce", helix: "perforce", "unity-vcs": "plastic", uvcs: "plastic", cm: "plastic" };

const defaultExec = (command, args) =>
  execFileSync(command, args, { encoding: "utf8", stdio: ["ignore", "pipe", "pipe"], windowsHide: true });

const defaultReadText = (file) => (file === "-" ? fs.readFileSync(0, "utf8") : fs.readFileSync(file, "utf8"));

/** The folder or one of its parents contains `name`. */
function findUp(start, name) {
  let dir = path.resolve(start);
  for (;;) {
    if (fs.existsSync(path.join(dir, name))) return true;
    const parent = path.dirname(dir);
    if (parent === dir) return false;
    dir = parent;
  }
}

/** Guesses the version control from the current folder and the environment, or null. */
function detectSource({ cwd = process.cwd(), env = process.env, exists = findUp } = {}) {
  if (exists(cwd, ".git")) return "git";
  if (exists(cwd, ".plastic")) return "plastic";
  if (env.P4PORT || env.P4CLIENT || env.P4CONFIG || env.P4_CLIENT || env.P4_CHANGELIST) return "perforce";
  return null;
}

/**
 * Reads the changes of this build.
 * @param {{ source?: string, changesFile?: string, env?: NodeJS.ProcessEnv, exec?: Function, readText?: Function, cwd?: string }} options
 */
function readChanges({ source, changesFile, env = process.env, exec = defaultExec, readText = defaultReadText, cwd } = {}) {
  if (changesFile) return { source: "list", ...readList({ env, readText, path: changesFile }) };
  const wanted = source && source !== "auto" ? ALIASES[source] ?? source : detectSource({ cwd, env });
  if (!wanted) {
    throw new Error("Could not tell which version control this folder uses. Pass --source git|perforce|plastic, or --changes <file>.");
  }
  const read = SOURCES[wanted];
  if (!read) throw new Error(`Unknown source "${source}". Use git, perforce or plastic, or --changes <file>.`);
  return { source: wanted, ...read({ env, exec }) };
}

module.exports = { detectSource, readChanges };
