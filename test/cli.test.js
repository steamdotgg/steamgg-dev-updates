const test = require("node:test");
const assert = require("node:assert/strict");
const { execFileSync } = require("node:child_process");
const fs = require("node:fs");
const os = require("node:os");
const path = require("node:path");

const CLI = path.join(__dirname, "..", "bin", "publish-dev-update.js");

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
    cwd: dir, encoding: "utf8", env: { ...process.env, DEV_UPDATE_FROM: base, STEAMGG_WEBHOOK_URL: "" },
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
  const out = execFileSync(process.execPath, [CLI], { cwd: dir, encoding: "utf8", env: { ...process.env, STEAMGG_WEBHOOK_URL: "" } });
  assert.match(out, /Nothing to send/);
});
