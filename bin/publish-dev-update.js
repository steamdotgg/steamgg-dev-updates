#!/usr/bin/env node
// Run after a successful build. Reads the titles of the commits this build covers, drops what
// players should not see, and posts the rest to your steam.gg game page.
//
//   node bin/publish-dev-update.js --dry-run   print what would be sent and what was withheld
//   node bin/publish-dev-update.js             send it (needs STEAMGG_WEBHOOK_URL)
//
// Range, first one set wins:
//   DEV_UPDATE_FROM / DEV_UPDATE_TO                  set it yourself
//   GIT_PREVIOUS_SUCCESSFUL_COMMIT / GIT_COMMIT      Jenkins Git plugin
//   GITHUB_EVENT_BEFORE / GITHUB_SHA                 GitHub Actions, Gitea Actions (pass the start as DEV_UPDATE_FROM)
//   CI_COMMIT_BEFORE_SHA / CI_COMMIT_SHA             GitLab CI
//   CI_PREV_COMMIT_SHA / CI_COMMIT_SHA               Woodpecker CI
//   DRONE_COMMIT_BEFORE / DRONE_COMMIT_SHA           Drone CI
// Without a start, only the newest commit is used.
//
// The script never fails your build: it exits 0 whether or not the update was sent.
// Only commit titles are read. Authors, hashes, bodies and file lists never leave the build machine.

const { execFileSync } = require("node:child_process");
const { createUpdateEmbed } = require("../src/format");
const { filterPublicChanges, loadPublicFilter } = require("../src/public-filter");
const { postToSteamGg } = require("../src/steamgg");

const dryRun = process.argv.includes("--dry-run");
const env = process.env;
const pick = (...names) => names.map((name) => env[name]?.trim()).find((value) => value && !/^0+$/.test(value));
const git = (...args) => execFileSync("git", args, { encoding: "utf8" });

async function main() {
  const to = pick("DEV_UPDATE_TO", "GIT_COMMIT", "GITHUB_SHA", "CI_COMMIT_SHA", "DRONE_COMMIT_SHA") || "HEAD";
  const from = pick("DEV_UPDATE_FROM", "GIT_PREVIOUS_SUCCESSFUL_COMMIT", "GITHUB_EVENT_BEFORE", "CI_COMMIT_BEFORE_SHA",
    "CI_PREV_COMMIT_SHA", "DRONE_COMMIT_BEFORE");
  const range = from ? [`${from}..${to}`] : ["-1", to];

  const subjects = git("log", "--no-merges", "--format=%s", ...range)
    .split("\n").map((line) => line.trim()).filter(Boolean).reverse();
  const { published, withheld } = filterPublicChanges(subjects, loadPublicFilter(env));
  for (const item of withheld) console.log(`Withheld (${item.reason}): ${item.change}`);

  if (published.length === 0) {
    console.log(`None of the ${subjects.length} commit(s) in this build is public. Nothing to send.`);
    return;
  }

  // The newest commit's time, so a rerun of the same build sends identical content.
  const timestamp = git("log", "-1", "--format=%cI", to).trim();
  const embed = createUpdateEmbed(published, { timestamp, env });

  if (dryRun) {
    console.log("--dry-run: this would be sent (nothing was sent):");
    console.log(JSON.stringify({ embeds: [embed] }, null, 2));
    return;
  }
  if (!env.STEAMGG_WEBHOOK_URL) {
    console.warn("STEAMGG_WEBHOOK_URL is not set. Nothing was sent.");
    return;
  }
  await postToSteamGg(embed);
}

// Always exit 0; process.exit() is avoided because it can cut off output written to a pipe.
main().catch((error) => {
  console.error(`Could not prepare the dev update: ${error.message}`);
}).finally(() => {
  process.exitCode = 0;
});
