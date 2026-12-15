// Perforce (Helix Core): the first line of each submitted changelist's description in this build.
// Authors, clients and file lists are never read.
//
//   DEV_UPDATE_TO       The newest changelist in the build. Default: P4_CHANGELIST (Jenkins P4 plugin).
//   DEV_UPDATE_FROM     The newest changelist of the previous published build (not included).
//                       Without it, only DEV_UPDATE_TO (or the newest changelist) is used.
//   DEV_UPDATE_P4_PATH  Depot or client path to look at. Default: //<P4_CLIENT or P4CLIENT>/... , else //...
//
// The p4 command uses your usual P4PORT, P4USER, P4CLIENT and ticket.

const { firstLine, pick } = require("./util");

const changelist = (name, value) => {
  if (!/^\d+$/.test(value)) throw new Error(`${name} must be a changelist number, got "${value}"`);
  return Number(value);
};

function p4Path(env) {
  if (env.DEV_UPDATE_P4_PATH?.trim()) return env.DEV_UPDATE_P4_PATH.trim();
  const client = pick(env, "P4_CLIENT", "P4CLIENT");
  return client ? `//${client}/...` : "//...";
}

function readPerforce({ env, exec }) {
  const toRaw = pick(env, "DEV_UPDATE_TO", "P4_CHANGELIST");
  const fromRaw = pick(env, "DEV_UPDATE_FROM");
  const to = toRaw ? changelist("DEV_UPDATE_TO", toRaw) : null;
  const from = fromRaw ? changelist("DEV_UPDATE_FROM", fromRaw) : null;
  const path = p4Path(env);

  // Revision ranges @a,@b include both ends, so the previous build's changelist is skipped with +1.
  let spec = path;
  let limit = [];
  if (from !== null) spec += `@${from + 1},@${to ?? "now"}`;
  else if (to !== null) spec += `@${to},@${to}`;
  else limit = ["-m", "1"];
  if (from !== null && to !== null && from >= to) return { changes: [], timestamp: null };

  const output = exec("p4", ["-ztag", "-Mj", "changes", "-s", "submitted", "-l", ...limit, spec]);
  const rows = output.split(/\r?\n/).filter((line) => line.trim().startsWith("{")).map((line) => JSON.parse(line))
    .filter((row) => row.change !== undefined)
    .sort((a, b) => Number(a.change) - Number(b.change));
  const changes = rows.map((row) => firstLine(row.desc)).filter(Boolean);
  const newest = rows.reduce((max, row) => Math.max(max, Number(row.time) || 0), 0);
  return { changes, timestamp: newest ? new Date(newest * 1000).toISOString() : null };
}

module.exports = { readPerforce };
