const test = require("node:test");
const assert = require("node:assert/strict");
const { detectSource, readChanges } = require("../src/sources");
const { parseChangeList } = require("../src/sources/list");

/** Records each command and answers from a table, like p4 or cm would. */
function fakeExec(outputs) {
  const calls = [];
  const exec = (command, args) => {
    calls.push([command, ...args]);
    const key = Object.keys(outputs).find((k) => k === command);
    if (key === undefined) throw new Error(`unexpected ${command}`);
    return typeof outputs[key] === "function" ? outputs[key](args) : outputs[key];
  };
  return { exec, calls };
}

test("a change list: markers, comments and blank lines removed", () => {
  assert.deepEqual(parseChangeList("# Build 512\n- Feat: A\n* Fix: B\r\n• Docs: C\n1. Perf: D\n2) Test: E\n\n  Chore: F  \n"),
    ["Feat: A", "Fix: B", "Docs: C", "Perf: D", "Test: E", "Chore: F"]);
  const result = readChanges({ changesFile: "notes.txt", env: { DEV_UPDATE_TIME: "2026-12-10T08:57:00+08:00" }, readText: () => "Fix: A\n" });
  assert.deepEqual(result, { source: "list", changes: ["Fix: A"], timestamp: "2026-12-10T00:57:00.000Z" });
  assert.equal(readChanges({ changesFile: "-", env: {}, readText: () => "Fix: A" }).timestamp, null);
  assert.throws(() => readChanges({ changesFile: "x", env: { DEV_UPDATE_TIME: "soon" }, readText: () => "Fix: A" }), /not a date/);
});

test("Perforce: changelists after the previous build, first line of each description, oldest first", () => {
  const json = [
    { change: "1042", desc: "Fix: Record victories on every difficulty\n\nLong details for the team.\n", time: "1765357020", user: "alice", client: "ws" },
    { change: "1040", desc: "Feat: Add Return Beacon item\n", time: "1765356000", user: "bob", client: "ws" },
  ].map((row) => JSON.stringify(row)).join("\n");
  const { exec, calls } = fakeExec({ p4: json });
  const result = readChanges({ source: "p4", env: { DEV_UPDATE_FROM: "1039", P4_CHANGELIST: "1042", P4_CLIENT: "build-ws" }, exec });
  assert.deepEqual(calls, [["p4", "-ztag", "-Mj", "changes", "-s", "submitted", "-l", "//build-ws/...@1040,@1042"]]);
  assert.deepEqual(result, {
    source: "perforce",
    changes: ["Feat: Add Return Beacon item", "Fix: Record victories on every difficulty"],
    timestamp: new Date(1765357020 * 1000).toISOString(),
  });
});

test("Perforce: without a start only the newest changelist; a custom path; bad numbers refused", () => {
  const one = fakeExec({ p4: JSON.stringify({ change: "7", desc: "Fix: A", time: "1765357020" }) });
  readChanges({ source: "perforce", env: { DEV_UPDATE_P4_PATH: "//depot/game/main/..." }, exec: one.exec });
  assert.deepEqual(one.calls[0].slice(-3), ["-m", "1", "//depot/game/main/..."]);
  const pinned = fakeExec({ p4: "" });
  readChanges({ source: "perforce", env: { DEV_UPDATE_TO: "88" }, exec: pinned.exec });
  assert.equal(pinned.calls[0].at(-1), "//...@88,@88");
  assert.throws(() => readChanges({ source: "perforce", env: { DEV_UPDATE_FROM: "HEAD~3" }, exec: pinned.exec }), /changelist number/);
  assert.deepEqual(readChanges({ source: "perforce", env: { DEV_UPDATE_FROM: "9", DEV_UPDATE_TO: "9" }, exec: () => assert.fail() }).changes, []);
});

test("Plastic: changesets on one branch after the previous build, first line of each comment", () => {
  const out = "41<<steamgg-sep>>Feat: Add Dark Pursuit\nmore text<<steamgg-end>>\n42<<steamgg-sep>>Fix: Prevent a crash<<steamgg-end>>\n";
  const { exec, calls } = fakeExec({ cm: out });
  const result = readChanges({ source: "plastic", env: { DEV_UPDATE_FROM: "40", DEV_UPDATE_TO: "42", DEV_UPDATE_PLASTIC_BRANCH: "/main/release" }, exec });
  assert.deepEqual(calls, [["cm", "find", "changeset",
    "where branch = 'main/release' and changesetid > 40 and changesetid <= 42 order by changesetid asc",
    "--format={changesetid}<<steamgg-sep>>{comment}<<steamgg-end>>", "--nototal"]]);
  assert.deepEqual(result, { source: "plastic", changes: ["Feat: Add Dark Pursuit", "Fix: Prevent a crash"], timestamp: null });
});

test("Plastic: newest changeset by default; branch names are checked", () => {
  const { exec, calls } = fakeExec({ cm: "" });
  readChanges({ source: "uvcs", env: {}, exec });
  assert.equal(calls[0][3], "where branch = 'main' order by changesetid desc limit 1");
  assert.throws(() => readChanges({ source: "plastic", env: { DEV_UPDATE_PLASTIC_BRANCH: "main' or '1'='1" }, exec }), /not a branch name/);
});

test("the source is detected from the folder and the environment", () => {
  const has = (names) => (_cwd, name) => names.includes(name);
  assert.equal(detectSource({ env: {}, exists: has([".git"]) }), "git");
  assert.equal(detectSource({ env: {}, exists: has([".plastic"]) }), "plastic");
  assert.equal(detectSource({ env: { P4PORT: "ssl:p4:1666" }, exists: has([]) }), "perforce");
  assert.equal(detectSource({ env: { P4_CHANGELIST: "12" }, exists: has([]) }), "perforce");
  assert.equal(detectSource({ env: {}, exists: has([]) }), null);
  assert.throws(() => readChanges({ env: {}, cwd: "/", exec: () => "" , source: "svn" }), /Unknown source/);
});
