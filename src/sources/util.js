/** The first variable that is set and is not an all-zero placeholder (a new branch's "before"). */
function pick(env, ...names) {
  return names.map((name) => env[name]?.trim()).find((value) => value && !/^0+$/.test(value));
}

/** The first line with text, trimmed: the title of a commit, changelist or changeset. */
function firstLine(text) {
  return String(text ?? "").split(/\r?\n/).map((line) => line.trim()).find(Boolean) ?? "";
}

module.exports = { firstLine, pick };
