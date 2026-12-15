#!/usr/bin/env node
// Run after a successful build. Reads the changes this build covers, drops what players should not
// see, and posts the rest to your steam.gg game page. Never fails your build: it always exits 0.

const fs = require("node:fs");
const { version } = require("../package.json");
const { createUpdateEmbed } = require("../src/format");
const { filterPublicChanges, loadPublicFilter } = require("../src/public-filter");
const { readChanges } = require("../src/sources");
const { postToSteamGg } = require("../src/steamgg");

const HELP = `steamgg-dev-updates ${version}
Post a build's changes to your steam.gg game page (Announcements > Dev updates).

Usage:
  steamgg-dev-updates [--dry-run] [--source git|perforce|plastic] [--changes <file>|-]

Options:
  --dry-run          Print what would be sent and what was withheld. Sends nothing.
  --source <name>    Read changes from git, perforce or plastic. Default: detected from this folder.
  --changes <file>   Read changes from a file, one per line ("-" reads standard input).
                     Works with any version control or build system.
  --env-file <file>  Read settings from a KEY=value file (values already set in the environment win).
  --help, --version

Settings (environment variables):
  STEAMGG_WEBHOOK_URL     The URL from the steam.gg game team page. Keep it secret.
  DEV_UPDATE_FROM/_TO     The range of this build (commits, changelists or changesets).
  DEV_UPDATE_TITLE, DEV_UPDATE_INTRO, DEV_UPDATE_STATUS, DEV_UPDATE_NOTE
  PUBLIC_CHANGE_TYPES, PUBLIC_SKIP_MARKERS, PUBLIC_BLOCK_WORDS, PUBLIC_ISSUE_KEYS

Full guide: https://github.com/steamdotgg/steamgg-dev-updates
`;

function parseArgs(argv) {
  const options = { dryRun: false };
  for (let i = 0; i < argv.length; i += 1) {
    const arg = argv[i];
    const value = () => {
      const next = argv[i + 1];
      if (next === undefined || (next.startsWith("--") && next !== "-")) throw new Error(`${arg} needs a value`);
      i += 1;
      return next;
    };
    if (arg === "--dry-run") options.dryRun = true;
    else if (arg === "--source") options.source = value().toLowerCase();
    else if (arg === "--changes") options.changesFile = value();
    else if (arg === "--env-file") options.envFile = value();
    else if (arg === "--help" || arg === "-h") options.help = true;
    else if (arg === "--version" || arg === "-v") options.version = true;
    else throw new Error(`Unknown option ${arg}. See --help.`);
  }
  return options;
}

/** KEY=value lines, # comments; quotes around a value are removed. Existing variables win. */
function loadEnvFile(file, env) {
  for (const line of fs.readFileSync(file, "utf8").split(/\r?\n/)) {
    const match = /^\s*(?:export\s+)?([A-Za-z_][A-Za-z0-9_]*)\s*=\s*(.*?)\s*$/.exec(line);
    if (!match || line.trim().startsWith("#")) continue;
    const value = match[2].replace(/^(['"])(.*)\1$/, "$2");
    if (env[match[1]] === undefined) env[match[1]] = value;
  }
}

async function main() {
  const options = parseArgs(process.argv.slice(2));
  if (options.help) return void process.stdout.write(HELP);
  if (options.version) return void console.log(version);
  const env = process.env;
  if (options.envFile) loadEnvFile(options.envFile, env);

  const { source, changes, timestamp } = readChanges({ source: options.source, changesFile: options.changesFile, env });
  const { published, withheld } = filterPublicChanges(changes, loadPublicFilter(env));
  for (const item of withheld) console.log(`Withheld (${item.reason}): ${item.change}`);

  if (published.length === 0) {
    console.log(`None of the ${changes.length} change(s) from ${source} is public. Nothing to send.`);
    return;
  }

  const embed = createUpdateEmbed(published, { timestamp: timestamp ?? undefined, env });
  if (options.dryRun) {
    console.log(`--dry-run (${source}): this would be sent (nothing was sent):`);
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
  console.error(`steamgg-dev-updates: ${error.message}`);
}).finally(() => {
  process.exitCode = 0;
});
