// Builds the update in the shape of a Discord embed, so the same object can go to a Discord
// webhook or bot and to steam.gg.
//
// Settings (all optional):
//   DEV_UPDATE_TITLE   Default: "Build Update"
//   DEV_UPDATE_INTRO   A first line, e.g. "A new internal test build is ready."
//   DEV_UPDATE_STATUS  Shown as **Status:** <value>, e.g. "Internal testing"
//   DEV_UPDATE_NOTE    A last line, e.g. a reminder that the build is not a release.

/** Steam.gg accepts 6,000 characters per update; Discord 4,096 in a description. */
const MAX_DESCRIPTION = 3800;

function formatChanges(changes, room) {
  const lines = [];
  let length = 0;
  for (const change of changes) {
    const line = `• ${change}`;
    if (length + line.length + 1 > room) break;
    lines.push(line);
    length += line.length + 1;
  }
  if (lines.length < changes.length) lines.push(`• ${changes.length - lines.length} more change(s)`);
  return lines.join("\n");
}

/**
 * @param {string[]} changes  Changes that already passed the public filter.
 * @param {{ timestamp?: string, env?: NodeJS.ProcessEnv }} options
 *   timestamp: when the build happened (ISO 8601). Use the newest commit's time, not "now",
 *   so a rerun of the same build sends identical content and steam.gg keeps one copy.
 */
function createUpdateEmbed(changes, { timestamp, env = process.env } = {}) {
  const head = [
    env.DEV_UPDATE_INTRO,
    env.DEV_UPDATE_STATUS && `**Status:** ${env.DEV_UPDATE_STATUS}`,
  ].filter(Boolean);
  const tail = env.DEV_UPDATE_NOTE ? [env.DEV_UPDATE_NOTE] : [];
  const fixed = [...head, "**Changes:**", ...tail].join("\n\n").length + 4;
  const description = [
    ...head,
    `**Changes:**\n${formatChanges(changes, MAX_DESCRIPTION - fixed)}`,
    ...tail,
  ].join("\n\n");
  return {
    title: env.DEV_UPDATE_TITLE || "Build Update",
    description,
    ...(timestamp ? { timestamp } : {}),
  };
}

module.exports = { createUpdateEmbed };
