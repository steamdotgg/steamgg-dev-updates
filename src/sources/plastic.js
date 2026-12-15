// Plastic SCM / Unity Version Control: the first line of each changeset comment on one branch in
// this build. Owners and file lists are never read.
//
//   DEV_UPDATE_TO              The newest changeset in the build. Without it, the newest on the branch.
//   DEV_UPDATE_FROM            The newest changeset of the previous published build (not included).
//                              Without it, only one changeset is used.
//   DEV_UPDATE_PLASTIC_BRANCH  Branch to read, as cm writes it (e.g. main, main/release). Default: main
//
// The cm command uses your usual Unity Version Control login and the workspace in the current folder.
// The update has no time of its own: steam.gg uses the time it received it.

const { firstLine, pick } = require("./util");

const END = "<<steamgg-end>>";
const SEP = "<<steamgg-sep>>";

const changeset = (name, value) => {
  if (!/^\d+$/.test(value)) throw new Error(`${name} must be a changeset number, got "${value}"`);
  return Number(value);
};

function readPlastic({ env, exec }) {
  const branch = (env.DEV_UPDATE_PLASTIC_BRANCH?.trim() || "main").replace(/^br:/, "").replace(/^\//, "");
  if (!/^[\w.\-/]+$/.test(branch)) throw new Error(`DEV_UPDATE_PLASTIC_BRANCH is not a branch name: ${branch}`);
  const toRaw = pick(env, "DEV_UPDATE_TO");
  const fromRaw = pick(env, "DEV_UPDATE_FROM");
  const to = toRaw ? changeset("DEV_UPDATE_TO", toRaw) : null;
  const from = fromRaw ? changeset("DEV_UPDATE_FROM", fromRaw) : null;
  if (from !== null && to !== null && from >= to) return { changes: [], timestamp: null };

  const conditions = [`branch = '${branch}'`];
  if (from !== null) conditions.push(`changesetid > ${from}`);
  if (to !== null) conditions.push(`changesetid <= ${to}`);
  const query = `where ${conditions.join(" and ")} order by changesetid ${from !== null ? "asc" : "desc limit 1"}`;
  const output = exec("cm", ["find", "changeset", query, `--format={changesetid}${SEP}{comment}${END}`, "--nototal"]);

  const rows = output.split(END).map((chunk) => chunk.trim()).filter(Boolean).map((chunk) => {
    const at = chunk.indexOf(SEP);
    return { id: Number(chunk.slice(0, at).trim()), comment: chunk.slice(at + SEP.length) };
  }).filter((row) => Number.isFinite(row.id)).sort((a, b) => a.id - b.id);
  return { changes: rows.map((row) => firstLine(row.comment)).filter(Boolean), timestamp: null };
}

module.exports = { readPlastic };
