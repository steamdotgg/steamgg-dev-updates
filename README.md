# steamgg-dev-updates

[正體中文](README.zh-TW.md)

Post your build updates to your game page on [steam.gg](https://steam.gg), under **Announcements → Dev updates**, without leaking internal details to players.

- **Any engine, any build system**: Unreal, Unity, Godot or your own. One file to download; nothing to install, no Node.js needed.
- **Reads git, Perforce or Plastic SCM / Unity Version Control** on its own, or a list of changes you write yourself.
- **Only titles**: the first line of each commit, changelist or changeset. Authors, hashes, descriptions and file lists never leave your build machine.
- **Publishes only what you allow**, and drops whole lines that look like branch names, URLs, paths, emails, keys or ticket numbers.
- **Never fails your build.**

The same update in Discord and on the game page (example: Endless Alice's build bot):

| Discord | steam.gg |
| --- | --- |
| ![The update as a Discord message](docs/images/discord-dev-update.png) | ![The same update under Announcements → Dev updates on steam.gg](docs/images/steamgg-dev-update.en.png) |

Filtering, line by line:

```
Feat: Add Dark Pursuit                          → published
Fix: Prevent a crash after losing a target      → published
Chore: rotate the partner key sk_live_51Hx…     → withheld (secret)
Fix: crash loading D:\Workspace\Game\save.sav   → withheld (path)
[internal] Turn off anti-cheat for QA           → withheld (marker)
Merge pull request (#1144) from master into dev → withheld (merge)
```

## Quick start (about 10 minutes)

**1. Get a webhook URL.** A representative of the game's team opens `https://steam.gg/s/game-team/<game page id>`, enters a name under **Development update webhooks** (it is shown on every update) and selects **Create webhook**. Copy the URL right away: it is shown only once.

The URL is the credential: anyone who has it can post to your game page. Keep it in your build system's secret store or in a settings file outside version control. If it leaks, select **Regenerate URL** on the game team page; the old URL stops working at once.

**2. Download the tool** for your build machine from the [releases page](https://github.com/steamdotgg/steamgg-dev-updates/releases):

| Build machine | File |
| --- | --- |
| Windows | `steamgg-dev-updates-windows-x64.exe` |
| Linux | `steamgg-dev-updates-linux-x64` |
| macOS (Apple silicon) | `steamgg-dev-updates-macos-arm64` |

Check it against `SHA256SUMS.txt` from the same release if your studio requires it.

**3. Try it** in the folder of your project's workspace. Nothing is sent:

```
steamgg-dev-updates-windows-x64.exe --dry-run
```

It prints the update it would send, and every withheld line with the reason. If the list is empty, see [Decide what players see](#decide-what-players-see).

**4. Run it after each successful build** with the URL in `STEAMGG_WEBHOOK_URL`. The simplest way, for any build system, is the two files in [examples/any-build](examples/any-build): a script that runs the tool, and a settings file you fill in once. Ready-made setups for common build systems are [below](#build-systems).

## Where the changes come from

Without options, the tool looks at the current folder: a `.git` folder means git, a `.plastic` folder means Plastic, and Perforce settings (`P4PORT`, `P4CLIENT`, `P4CONFIG`, or Jenkins' `P4_CHANGELIST`) mean Perforce. Choose one yourself with `--source git|perforce|plastic`.

| Source | What is read | Range of this build |
| --- | --- | --- |
| git | Commit titles, merges skipped | `DEV_UPDATE_FROM`..`DEV_UPDATE_TO`, or your CI's own variables (see below). Without a start, the newest commit. |
| Perforce | First line of each submitted changelist's description | Changelists after `DEV_UPDATE_FROM` up to `DEV_UPDATE_TO` (default `P4_CHANGELIST`). Without a start, one changelist. Path: `DEV_UPDATE_P4_PATH`, default your client's view. |
| Plastic SCM / Unity Version Control | First line of each changeset comment on one branch | Changesets after `DEV_UPDATE_FROM` up to `DEV_UPDATE_TO`. Without a start, the newest one. Branch: `DEV_UPDATE_PLASTIC_BRANCH`, default `main`. |
| A list you write | Each line of a file (`--changes notes.txt`) or of standard input (`--changes -`) | Whatever you put in it. Leading `-`, `*`, `•`, `1.` are removed; lines starting with `#` are skipped. |

The list works with anything: SVN, your own tools, or release notes written by a producer. Filtering applies to it too.

Perforce and Plastic use the `p4` or `cm` command and the login already on the build machine.

> The Perforce and Plastic readers are tested against the commands' documented output, not yet against a live server. Please [open an issue](https://github.com/steamdotgg/steamgg-dev-updates/issues) if yours behaves differently.

## Build systems

Each example runs the tool after a successful build with the URL from the build system's secret store.

| Build system | Example | Notes |
| --- | --- | --- |
| Any (TeamCity, Unreal Horde, Unity Build Automation, a batch file…) | [examples/any-build](examples/any-build) | Run the script at the end of the build. |
| Jenkins with git | [examples/jenkins/Jenkinsfile](examples/jenkins/Jenkinsfile) | `GIT_PREVIOUS_SUCCESSFUL_COMMIT` and `GIT_COMMIT` are read automatically. |
| Jenkins with Perforce (P4 plugin) | [examples/perforce/Jenkinsfile](examples/perforce/Jenkinsfile) | Each build remembers its changelist for the next one. |
| Plastic SCM / Unity Version Control | [examples/plastic](examples/plastic) | Keeps the last published changeset in a file. |
| GitHub Actions | [examples/github-actions/dev-update.yml](examples/github-actions/dev-update.yml) | Pass `github.event.before` as `DEV_UPDATE_FROM`. |
| Gitea Actions | [examples/gitea-actions/dev-update.yml](examples/gitea-actions/dev-update.yml) | In `.gitea/workflows/`. Secret and variable names may not start with `GITHUB_`, `GITEA_` or `CI`. |
| Woodpecker CI | [examples/woodpecker/.woodpecker.yml](examples/woodpecker/.woodpecker.yml) | `CI_PREV_COMMIT_SHA` and `CI_COMMIT_SHA` are read automatically. |
| Drone CI | [examples/drone/.drone.yml](examples/drone/.drone.yml) | `DRONE_COMMIT_BEFORE` and `DRONE_COMMIT_SHA` are read automatically. |
| GitLab CI | | `CI_COMMIT_BEFORE_SHA` and `CI_COMMIT_SHA` are read automatically; add the URL as a masked variable. |
| Your own Discord bot | [examples/discord-bot/post-to-both.js](examples/discord-bot/post-to-both.js) | Filter once, send the same embed to Discord and steam.gg. |

The GitHub, Gitea, Woodpecker and Drone examples run the tool with `npx`, which needs Node.js 20 on the runner; they can call the downloaded executable instead.

**Shallow clones**: many CI systems fetch only the newest commits. Use `fetch-depth: 0` with `actions/checkout`, or run `git fetch --unshallow || true` first. A push that creates a branch has no previous commit; then only the newest commit is used.

## Decide what players see

steam.gg shows updates exactly as sent. It does not filter them for you. Filtering happens here, before anything leaves your build machine.

The rule is an **allowlist**: only changes whose title starts with an allowed type are published, and a line that might reveal internal details is dropped whole, never partly masked.

Always dropped:

| Reason | Examples |
| --- | --- |
| merge, revert, wip | `Merge branch 'side' into dev`, `Merge pull request 'x' (#12) from a into b`, `Revert "…"`, `WIP`, `fixup!` |
| url, email, ip | `https://tracker.internal/…`, `bob@studio.example`, `10.0.0.12` |
| path | `D:\Workspace\…`, `\\server\share`, `/var/log/…` |
| secret, long-token | `sk_live_…`, `ghp_…`, `AKIA…`, `token=`, `password=`, 32+ mixed letters and digits |
| pull-request | `(#1144)`, `!42` |

Your settings (all optional):

| Variable | Default | Purpose |
| --- | --- | --- |
| `PUBLIC_CHANGE_TYPES` | `Feat,Fix,Chore,Test,Docs,Perf` | Allowed leading types (`fix(ui):` works too). `*` turns the check off; then only the "always dropped" rules protect you. |
| `PUBLIC_SKIP_MARKERS` | `[internal],[private],[skip-public],#internal` | A title with one of these stays private. |
| `PUBLIC_BLOCK_WORDS` | | Unannounced characters, levels, partners, code names. Case-insensitive. |
| `PUBLIC_ISSUE_KEYS` | | Your ticket prefixes, e.g. `GAME`: lines with `GAME-512` stay private. |

If your team does not start titles with a type yet, the first dry run will publish nothing. Either agree on the habit below, or send a list you write with `--changes`.

Habits that work better than any filter:

- Write public titles for players: `Fix: Prevent a crash after losing a target`, not `fix null in AimComp::Tick`.
- Mark everything else: `[internal] Turn off anti-cheat for QA`.
- Put unannounced content in `PUBLIC_BLOCK_WORDS` before the first change that mentions it.

If something private was published anyway, a representative or editor selects **Remove** on that update on the game page. The text is cleared at once.

## Settings

Set them as environment variables, or put them in a file and pass `--env-file dev-update.env` (variables already set in the environment win). See [examples/any-build/dev-update.env.example](examples/any-build/dev-update.env.example).

| Variable | Purpose |
| --- | --- |
| `STEAMGG_WEBHOOK_URL` | The URL from the game team page. |
| `DEV_UPDATE_FROM`, `DEV_UPDATE_TO` | The range of this build: commits, changelists or changesets. |
| `DEV_UPDATE_TIME` | With `--changes`: the time of the build. Otherwise steam.gg uses the time it received the update. |
| `DEV_UPDATE_TITLE` | Title. Default `Build Update`. |
| `DEV_UPDATE_INTRO`, `DEV_UPDATE_STATUS`, `DEV_UPDATE_NOTE` | A first line, `**Status:** …`, and a last line. |
| `DEV_UPDATE_P4_PATH`, `DEV_UPDATE_PLASTIC_BRANCH` | See [Where the changes come from](#where-the-changes-come-from). |

Options: `--dry-run`, `--source git|perforce|plastic`, `--changes <file>|-`, `--env-file <file>`, `--help`, `--version`.

For git and Perforce, the time of the update is the newest change's time, so a rerun of the same build sends identical content; steam.gg keeps one copy of anything sent twice within 10 minutes.

## What steam.gg accepts

`POST` JSON in the shape of a Discord webhook: `content`, and per embed `title`, `description`, `url`, `timestamp`, `fields`. Other fields are ignored.

| Response | Meaning |
| --- | --- |
| 204, or 200 with `?wait=true` | Received. |
| 400 | No text, over 6,000 characters, over 10 embeds or 25 fields in an embed. |
| 404 | The URL is wrong, regenerated, turned off or deleted, or the page cannot receive updates. |
| 413 / 415 | Larger than 64 KB / not JSON. |
| 429 | Over 30 updates an hour or 200 a day; `Retry-After` says when to try again. |

The game team page shows the time and reason of the last refused request.

## Other ways to run it

- **With Node.js 20 or later**: `npx --yes github:steamdotgg/steamgg-dev-updates#v1.1.0`. Pin a release tag so a change here never surprises your build.
- **Without access to github.com**: copy this repository to your own Git server and run `node bin/publish-dev-update.js`, or copy the downloaded executable to your build machines.
- **As a library** in your own Node.js tool: `require("steamgg-dev-updates")` gives `readChanges`, `filterPublicChanges`, `createUpdateEmbed` and `postToSteamGg`.

## Development

```sh
npm ci
npm test
npm run build:binary   # an executable for this machine, in dist/
```

Pushing a tag `v*` builds the executables for Windows, Linux and macOS and publishes them as a release.

## License

[MIT](LICENSE)
