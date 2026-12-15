const test = require("node:test");
const assert = require("node:assert/strict");
const { execFileSync } = require("node:child_process");
const fs = require("node:fs");
const os = require("node:os");
const path = require("node:path");

const CLI = path.join(__dirname, "..", "bin", "publish-dev-update.js");

// The environment without anything a CI system sets (GITHUB_SHA, CI_COMMIT_SHA…), which the tool reads.
const CLEAN = Object.fromEntries(Object.entries(process.env).filter(([key]) =>
  !/^(DEV_UPDATE_|GIT_|GITHUB_|CI_|DRONE_|GITEA_|P4|STEAMGG_|PUBLIC_)/.test(key)));

function repo() {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), "dev-update-"));
  const git = (...args) => execFileSync("git", args, { cwd: dir, encoding: "utf8" });
  git("init", "-q");
  git("config", "user.email", "ci@example.invalid");
  git("config", "user.name", "Someone Private");
  const commit = (message) => git("commit", "-q", "--allow-empty", "-m", message);
  return { dir, git, commit };
}

test("--dry-run prints only public changes, never authors or hashes", () => {
  const { dir, git, commit } = repo();
  commit("Initial");
  const base = git("rev-parse", "HEAD").trim();
  commit("Feat: Add Dark Pursuit");
  commit("Chore: rotate the key sk_live_51HxAbCdEf");
  commit("[internal] Turn off anti-cheat");
  git("checkout", "-q", "-b", "side");
  commit("Fix: Side branch fix");
  git("checkout", "-q", "-");
  git("merge", "-q", "--no-ff", "side", "-m", "Merge branch 'side' into dev");

  const out = execFileSync(process.execPath, [CLI, "--dry-run"], {
    cwd: dir, encoding: "utf8", env: { ...CLEAN, DEV_UPDATE_FROM: base },
  });
  const sent = JSON.parse(out.slice(out.indexOf("{")));
  const description = sent.embeds[0].description;
  assert.match(description, /• Feat: Add Dark Pursuit/);
  assert.match(description, /• Fix: Side branch fix/);
  assert.doesNotMatch(description, /sk_live|anti-cheat|Merge|Someone Private/);
  assert.doesNotMatch(out.slice(out.indexOf("{")), new RegExp(base.slice(0, 7)));
  assert.match(out, /Withheld \(secret\)/);
  assert.match(out, /Withheld \(marker\)/);
  assert.equal(sent.embeds[0].timestamp, git("log", "-1", "--format=%cI").trim());
});

test("exits 0 without a URL or with nothing public", () => {
  const { dir, commit } = repo();
  commit("Refactor: internal cleanup");
  const out = execFileSync(process.execPath, [CLI], { cwd: dir, encoding: "utf8", env: CLEAN });
  assert.match(out, /Nothing to send/);
});

test("reads the range from Gitea Actions, Woodpecker and Drone, and ignores an all-zero start", () => {
  const { dir, git, commit } = repo();
  commit("Feat: Before the range");
  const base = git("rev-parse", "HEAD").trim();
  commit("Fix: Inside the range");
  const head = git("rev-parse", "HEAD").trim();
  const run = (vars) => {
    const out = execFileSync(process.execPath, [CLI, "--dry-run"], { cwd: dir, encoding: "utf8", env: { ...CLEAN, ...vars } });
    return JSON.parse(out.slice(out.indexOf("{"))).embeds[0].description;
  };
  for (const vars of [
    { DEV_UPDATE_FROM: base, GITHUB_SHA: head, GITEA_ACTIONS: "true" },
    { CI_PREV_COMMIT_SHA: base, CI_COMMIT_SHA: head },
    { DRONE_COMMIT_BEFORE: base, DRONE_COMMIT_SHA: head },
  ]) {
    const description = run(vars);
    assert.match(description, /Inside the range/);
    assert.doesNotMatch(description, /Before the range/);
  }
  // A new branch is pushed with an all-zero "before": only the newest commit is used.
  const fresh = run({ DEV_UPDATE_FROM: "0".repeat(40), GITHUB_SHA: head });
  assert.match(fresh, /Inside the range/);
  assert.doesNotMatch(fresh, /Before the range/);
});

test("Gitea's merge message format is withheld", () => {
  const { filterPublicChanges, loadPublicFilter } = require("../src/public-filter");
  const result = filterPublicChanges(["Merge pull request 'master' (#1144) from master into dev"], loadPublicFilter({}));
  assert.deepEqual(result.withheld.map((item) => item.reason), ["merge"]);
});

test("--changes - reads standard input, and --env-file supplies settings", () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), "dev-update-list-"));
  const envFile = path.join(dir, "dev-update.env");
  fs.writeFileSync(envFile, "# settings\nDEV_UPDATE_TITLE=\"Nightly Build\"\nPUBLIC_BLOCK_WORDS=Project Nyx\n");
  const out = execFileSync(process.execPath, [CLI, "--dry-run", "--changes", "-", "--env-file", envFile], {
    cwd: dir, encoding: "utf8", input: "- Feat: Add Dark Pursuit\n- Feat: Project Nyx teaser\n# internal note\n",
    env: { PATH: process.env.PATH, SystemRoot: process.env.SystemRoot },
  });
  const sent = JSON.parse(out.slice(out.indexOf("{")));
  assert.equal(sent.embeds[0].title, "Nightly Build");
  assert.match(sent.embeds[0].description, /Add Dark Pursuit/);
  assert.doesNotMatch(sent.embeds[0].description, /Nyx/);
  assert.equal(sent.embeds[0].timestamp, undefined);
  assert.match(out, /--dry-run \(list\)/);
});

test("--help, --version, and a wrong option still exits 0", () => {
  const run = (...args) => {
    const result = require("node:child_process").spawnSync(process.execPath, [CLI, ...args], { encoding: "utf8", env: CLEAN });
    return { status: result.status, out: result.stdout + result.stderr };
  };
  assert.match(run("--help").out, /--changes <file>/);
  assert.match(run("--version").out, /^\d+\.\d+\.\d+/);
  const wrong = run("--nope");
  assert.equal(wrong.status, 0);
  assert.match(wrong.out, /Unknown option --nope/);
  const outside = run("--dry-run", "--source", "svn");
  assert.equal(outside.status, 0);
  assert.match(outside.out, /Unknown source "svn"/);
});
