const test = require("node:test");
const assert = require("node:assert/strict");
const { filterPublicChanges, loadPublicFilter } = require("../src/public-filter");

const reasons = (result) => result.withheld.map((item) => item.reason);

test("drops anything that may reveal internal details, keeps ordinary changes", () => {
  const result = filterPublicChanges([
    "Merge pull request 'master' (#1144) from master into dev",
    "Revert \"Fix: crash on boss\"",
    "Fix: crash when loading D:\\Workspace\\Game\\Saved\\save.sav",
    "Chore: rotate the partner key sk_live_51HxAbCdEf",
    "Feat: Add the hidden quest (see https://tracker.example/browse/GAME-512)",
    "Fix: reply to bob@studio.example about the GPU bug",
    "[internal] Turn off anti-cheat for the QA build",
    "Fix: Upload logs to /var/log/game/crash",
    "Fix: Point the test server at 10.0.0.12",
    "Feat: Add the bounty quest",
    "Fix: Prevent a crash after losing an aim target",
    "Feat: Add a DLSS-3 frame generation option",
  ], loadPublicFilter({}));
  assert.deepEqual(result.published, [
    "Feat: Add the bounty quest",
    "Fix: Prevent a crash after losing an aim target",
    "Feat: Add a DLSS-3 frame generation option",
  ]);
  assert.deepEqual(reasons(result), ["merge", "revert", "path", "secret", "url", "email", "marker", "path", "ip"]);
});

test("changes without an allowed type stay private unless the check is off", () => {
  const changes = ["Wire video settings to the new modes", "Refactor: split the save system", "fix(ui): Correct the pause menu"];
  assert.deepEqual(filterPublicChanges(changes, loadPublicFilter({})).published, ["fix(ui): Correct the pause menu"]);
  assert.deepEqual(filterPublicChanges(changes, loadPublicFilter({ PUBLIC_CHANGE_TYPES: "Feat,Fix,Refactor" })).published,
    ["Refactor: split the save system", "fix(ui): Correct the pause menu"]);
  assert.equal(filterPublicChanges(changes, loadPublicFilter({ PUBLIC_CHANGE_TYPES: "*" })).published.length, 3);
});

test("your own block words, markers and ticket prefixes", () => {
  const filter = loadPublicFilter({
    PUBLIC_BLOCK_WORDS: "Project Nyx, Acme Publishing",
    PUBLIC_ISSUE_KEYS: "GAME",
    PUBLIC_SKIP_MARKERS: "(no-public)",
  });
  const result = filterPublicChanges([
    "Feat: Add the Project Nyx teaser",
    "Chore: Move the ACME PUBLISHING logo",
    "Fix: Close GAME-77 audio pop",
    "Fix: Quieter menus (no-public)",
    "Fix: Correct the FSR-4 toggle",
  ], filter);
  assert.deepEqual(result.published, ["Fix: Correct the FSR-4 toggle"]);
  assert.deepEqual(reasons(result), ["block-word", "block-word", "issue-key", "marker"]);
});

test("key and hash shapes", () => {
  const result = filterPublicChanges([
    "Chore: token=abc",
    "Fix: use ghp_0123456789abcdefghijABCDEFGHIJ",
    "Chore: bump cache 5f2b9c0e8d7a6b5c4d3e2f1a0b9c8d7e6f5a4b3c",
    "Chore: AKIAABCDEFGHIJKLMNOP",
  ], loadPublicFilter({}));
  assert.equal(result.withheld.length, 4);
});
