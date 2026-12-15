// A list of changes you prepare yourself, one per line: from a file, or from standard input ("-").
// Use it with any version control or build system, or for release notes written by hand.
// Leading list markers (-, *, •, 1.) are removed. Empty lines and lines starting with # are skipped.
//
//   DEV_UPDATE_TIME   Optional ISO 8601 time of the build. Without it steam.gg uses the time it
//                     received the update.

function parseChangeList(text) {
  return String(text)
    .split(/\r?\n/)
    .map((line) => line.trim())
    .filter((line) => line && !line.startsWith("#"))
    .map((line) => line.replace(/^(?:[-*•]|\d+[.)])\s+/, "").trim())
    .filter(Boolean);
}

function readList({ env, readText, path }) {
  const changes = parseChangeList(readText(path));
  const time = env.DEV_UPDATE_TIME?.trim();
  if (time && Number.isNaN(new Date(time).getTime())) throw new Error(`DEV_UPDATE_TIME is not a date: ${time}`);
  return { changes, timestamp: time ? new Date(time).toISOString() : null };
}

module.exports = { parseChangeList, readList };
