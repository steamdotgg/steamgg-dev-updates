// Already announce builds in Discord with your own bot? Filter once, then send the same embed to
// both places. Copy this module next to your bot, or install the package:
//   npm install github:steamdotgg/steamgg-dev-updates#v1.0.0
//
// The steam.gg step never throws, so a failure there cannot stop your Discord announcement.

const { createUpdateEmbed, filterPublicChanges, loadPublicFilter, postToSteamGg } = require("steamgg-dev-updates");

const publicFilter = loadPublicFilter();

/**
 * @param {string[]} changes          Change titles your bot already extracted from the CI message.
 * @param {import("discord.js").TextBasedChannel} channel  Your public announcement channel.
 * @param {string} buildTime          When the build happened (ISO 8601), not "now".
 */
async function announceBuild(changes, channel, buildTime) {
  const { published, withheld } = filterPublicChanges(changes, publicFilter);
  for (const item of withheld) console.log(`Withheld (${item.reason}): ${item.change}`);
  if (published.length === 0) return;

  const embed = createUpdateEmbed(published, { timestamp: buildTime });
  await channel.send({ embeds: [embed] });
  await postToSteamGg(embed); // uses STEAMGG_WEBHOOK_URL; does nothing when it is not set
}

module.exports = { announceBuild };
