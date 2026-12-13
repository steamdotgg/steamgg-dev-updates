// Decides which changes players may see.
//
// The rule is an allowlist: only changes whose title starts with an allowed type are published,
// and any line that might reveal internal details is dropped whole. Nothing is masked or rewritten,
// because a half-masked line can still give something away.
//
// Settings (all optional, read from the environment):
//   PUBLIC_CHANGE_TYPES  Allowed leading types, comma-separated. Default: Feat,Fix,Chore,Test,Docs,Perf
//                        "*" turns the type check off (not recommended).
//   PUBLIC_SKIP_MARKERS  Markers that keep a commit private. Default: [internal],[private],[skip-public],#internal
//   PUBLIC_BLOCK_WORDS   Words that keep a line private, e.g. unannounced characters, code names, partners.
//                        Case-insensitive.
//   PUBLIC_ISSUE_KEYS    Prefixes of your internal tickets, e.g. GAME,OPS: lines with GAME-512 stay private.

const DEFAULT_TYPES = ["Feat", "Fix", "Chore", "Test", "Docs", "Perf"];
const DEFAULT_MARKERS = ["[internal]", "[private]", "[skip-public]", "#internal"];

const list = (value, fallback) =>
  value === undefined || value.trim() === ""
    ? fallback
    : value.split(",").map((item) => item.trim()).filter(Boolean);

function loadPublicFilter(env = process.env) {
  const types = list(env.PUBLIC_CHANGE_TYPES, DEFAULT_TYPES);
  return {
    types: types.includes("*") ? null : types.map((type) => type.toLowerCase()),
    markers: list(env.PUBLIC_SKIP_MARKERS, DEFAULT_MARKERS).map((marker) => marker.toLowerCase()),
    blockWords: list(env.PUBLIC_BLOCK_WORDS, []).map((word) => word.toLowerCase()),
    issueKeys: list(env.PUBLIC_ISSUE_KEYS, [])
      .map((key) => key.replace(/[^A-Za-z0-9]/g, ""))
      .filter(Boolean)
      .map((key) => new RegExp(`\\b${key}-\\d+\\b`, "i")),
  };
}

// Lines dropped whatever their type: version control housekeeping, addresses, paths and secrets.
const LEAKS = [
  ["merge", /^merge\b|\bmerge (?:pull request|branch|remote-tracking)\b/i],
  ["revert", /^revert\b/i],
  ["wip", /^(?:wip|fixup!|squash!)\b/i],
  ["url", /\b(?:https?|ftp|file|ssh|git):\/\/|\bwww\.\S+\.\w{2,}/i],
  ["email", /[\w.+-]+@[\w-]+\.[\w.-]+/],
  ["path", /\b[A-Za-z]:[\\/]|\\\\[\w.-]+\\|(?:^|\s)(?:~|\.{1,2})?\/(?:[\w.-]+\/)+[\w.-]*/],
  ["ip", /\b\d{1,3}(?:\.\d{1,3}){3}\b/],
  ["secret", /\b(?:sk|pk|rk)_(?:live|test)_\w+|\bgh[pousr]_\w{20,}|\bAKIA[0-9A-Z]{16}\b|\bxox[abpr]-[\w-]+|\b(?:api[_-]?key|token|secret|password|passwd)\s*[:=]/i],
  // 32 or more letters and digits together: keys, hashes, tokens.
  ["long-token", /(?=[A-Za-z0-9+/_-]*\d)(?=[A-Za-z0-9+/_-]*[A-Za-z])[A-Za-z0-9+/_-]{32,}/],
  // Pull and merge request numbers such as (#1144) or !42.
  ["pull-request", /\(#\d+\)|(?:^|\s)!\d+\b/],
];

/** Null when the change may be published, otherwise why not (for your own logs only). */
function whyPrivate(change, filter) {
  const text = change.trim();
  const lower = text.toLowerCase();
  if (!text) return "empty";
  if (filter.markers.some((marker) => lower.includes(marker))) return "marker";
  for (const [reason, pattern] of LEAKS) if (pattern.test(text)) return reason;
  if (filter.blockWords.some((word) => lower.includes(word))) return "block-word";
  if (filter.issueKeys.some((key) => key.test(text))) return "issue-key";
  if (filter.types) {
    const type = /^([A-Za-z]+)(?:\([^)]*\))?!?:\s/.exec(text)?.[1]?.toLowerCase();
    if (!type || !filter.types.includes(type)) return "type";
  }
  return null;
}

/** Splits changes into those that may be published and those withheld, with the reason. */
function filterPublicChanges(changes, filter = loadPublicFilter()) {
  const published = [];
  const withheld = [];
  for (const change of changes) {
    const reason = whyPrivate(change, filter);
    if (reason) withheld.push({ change, reason });
    else published.push(change.trim());
  }
  return { published, withheld };
}

module.exports = { filterPublicChanges, loadPublicFilter, whyPrivate };
