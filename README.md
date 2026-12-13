# steamgg-dev-updates

[正體中文](README.zh-TW.md)

Post your CI build updates to your game page on [steam.gg](https://steam.gg), under **Announcements → Dev updates**, without leaking internal details to players.

- Reads only the **titles** of the commits a build covers. Authors, hashes, commit bodies and file lists never leave your build machine.
- Publishes only the changes you allow, and drops whole lines that look like branch names, URLs, paths, emails, keys or ticket numbers.
- Sends a Discord-style embed, so the same update can go to your Discord too.
- No dependencies. Node.js 20 or later.
- Never fails your build.
- Works with Jenkins, GitHub Actions, Gitea Actions, Woodpecker, Drone and GitLab CI.

The same update in Discord and on the game page (example: Endless Alice's build bot):

| Discord | steam.gg |
| --- | --- |
| ![The update as a Discord message](docs/images/discord-dev-update.png) | ![The same update under Announcements → Dev updates on steam.gg](docs/images/steamgg-dev-update.en.png) |

Filtering, line by line:

```
Feat: Add Dark Pursuit                         → published
Fix: Prevent a crash after losing a target     → published
Chore: rotate the partner key sk_live_51Hx…    → withheld (secret)
Fix: crash loading D:\Workspace\Game\save.sav  → withheld (path)
[internal] Turn off anti-cheat for QA          → withheld (marker)
Merge pull request (#1144) from master into dev → withheld (merges are skipped)
```

## 1. Get a webhook URL

A representative of the game's team opens `https://steam.gg/s/game-team/<game page id>`, enters a name under **Development update webhooks** (it is shown on every update) and selects **Create webhook**. Copy the URL right away: it is shown only once.

The URL is the credential. Anyone who has it can post to your game page. Store it in your CI's secret store, never in a file in your repository. If it leaks, select **Regenerate URL** on the game team page; the old URL stops working at once.

## 2. Try it locally

In your game's repository:

```sh
DEV_UPDATE_FROM=<commit of your last build> npx --yes github:steamdotgg/steamgg-dev-updates#v1.0.0 --dry-run
```

`--dry-run` prints the update and every withheld line with the reason, and sends nothing. Check it before you turn it on.

## 3. Add it to your CI

Run it after a successful build, with `STEAMGG_WEBHOOK_URL` from your secret store.

**Jenkins** — the Git plugin provides `GIT_PREVIOUS_SUCCESSFUL_COMMIT`, so the update covers every commit since the last successful build. Add a Secret text credential `steamgg-dev-updates-webhook`, then:

```groovy
post {
  success {
    withCredentials([string(credentialsId: 'steamgg-dev-updates-webhook', variable: 'STEAMGG_WEBHOOK_URL')]) {
      sh 'npx --yes github:steamdotgg/steamgg-dev-updates#v1.0.0'
    }
  }
}
```

**GitHub Actions** — add a repository secret `STEAMGG_WEBHOOK_URL`, check out the full history, then:

```yaml
- name: Publish dev update to steam.gg
  if: success()
  env:
    STEAMGG_WEBHOOK_URL: ${{ secrets.STEAMGG_WEBHOOK_URL }}
    DEV_UPDATE_FROM: ${{ github.event.before }}
  run: npx --yes github:steamdotgg/steamgg-dev-updates#v1.0.0
```

**Gitea** — pick the CI your Gitea runs:

- **Gitea Actions**: put the workflow in `.gitea/workflows/`. It is the GitHub Actions example with `gitea.event.before` (`github.event.before` works too). Add the secret under Repository → Settings → Actions → Secrets. Gitea does not allow secret or variable names that start with `GITHUB_`, `GITEA_` or `CI`. [examples/gitea-actions/dev-update.yml](examples/gitea-actions/dev-update.yml)
- **Jenkins triggered by a Gitea webhook**: use the Jenkins example as is.
- **Woodpecker CI**: `CI_PREV_COMMIT_SHA` and `CI_COMMIT_SHA` are read automatically; expose the secret with `from_secret`. [examples/woodpecker/.woodpecker.yml](examples/woodpecker/.woodpecker.yml)
- **Drone CI**: `DRONE_COMMIT_BEFORE` and `DRONE_COMMIT_SHA` are read automatically; expose the secret with `from_secret`. [examples/drone/.drone.yml](examples/drone/.drone.yml)

Gitea's merge commits (`Merge pull request 'x' (#12) from a into b`) are skipped like any other merge.

**GitLab CI** — `CI_COMMIT_BEFORE_SHA` and `CI_COMMIT_SHA` are read automatically; add `STEAMGG_WEBHOOK_URL` as a masked variable.

Full files: [examples/jenkins/Jenkinsfile](examples/jenkins/Jenkinsfile), [examples/github-actions/dev-update.yml](examples/github-actions/dev-update.yml), and the Gitea examples above.

### Shallow clones

Most CI systems clone only the latest commits. The script needs every commit since the previous build: use `fetch-depth: 0` with `actions/checkout`, or run `git fetch --unshallow || true` before it. A push that creates a branch has no previous commit; then only the newest commit is used.

### Runners without internet access

`npx github:…` downloads this package from github.com. If your runners cannot reach it, copy this repository into your own Git server (or into your game's repository as a folder or submodule) and run `node <path>/bin/publish-dev-update.js` instead. There is nothing to install.

Pin a release tag (`#v1.0.0`) so a change here never surprises your build. Elsewhere, set `DEV_UPDATE_FROM` and `DEV_UPDATE_TO` yourself.

### Already announcing builds in Discord with your own bot?

Filter once and send the same embed to both: [examples/discord-bot/post-to-both.js](examples/discord-bot/post-to-both.js).

## 4. Decide what players see

steam.gg shows updates exactly as sent. It does not filter them for you. Filtering happens here, before anything leaves your build machine.

The rule is an **allowlist**: only changes whose title starts with an allowed type are published, and a line that might reveal internal details is dropped whole, never partly masked.

Always dropped:

| Reason | Examples |
| --- | --- |
| merge, revert, wip | `Merge branch 'side' into dev`, `Revert "…"`, `WIP`, `fixup!` |
| url, email, ip | `https://tracker.internal/…`, `bob@studio.example`, `10.0.0.12` |
| path | `D:\Workspace\…`, `\\server\share`, `/var/log/…` |
| secret, long-token | `sk_live_…`, `ghp_…`, `AKIA…`, `token=`, `password=`, 32+ mixed letters and digits |
| pull-request | `(#1144)`, `!42` |

Your settings (environment variables, all optional):

| Variable | Default | Purpose |
| --- | --- | --- |
| `PUBLIC_CHANGE_TYPES` | `Feat,Fix,Chore,Test,Docs,Perf` | Allowed leading types (`fix(ui):` works too). `*` turns the check off; not recommended. |
| `PUBLIC_SKIP_MARKERS` | `[internal],[private],[skip-public],#internal` | A commit title with one of these stays private. |
| `PUBLIC_BLOCK_WORDS` | | Unannounced characters, levels, partners, code names. Case-insensitive. |
| `PUBLIC_ISSUE_KEYS` | | Your ticket prefixes, e.g. `GAME`: lines with `GAME-512` stay private. |

Habits that work better than any filter:

- Write public commit titles for players: `Fix: Prevent a crash after losing a target`, not `fix null in AimComp::Tick`.
- Mark everything else: `[internal] Turn off anti-cheat for QA`.
- Put unannounced content in `PUBLIC_BLOCK_WORDS` before the first commit that mentions it.

If something private was published anyway, a representative or editor selects **Remove** on that update on the game page. The text is cleared at once.

## Shape of the update

| Variable | Default | Shown as |
| --- | --- | --- |
| `DEV_UPDATE_TITLE` | `Build Update` | Title |
| `DEV_UPDATE_INTRO` | | First line |
| `DEV_UPDATE_STATUS` | | `**Status:** …` |
| `DEV_UPDATE_NOTE` | | Last line, e.g. "This build is for internal testing and is not a release." |

The time of the update is the newest commit's time, so a rerun of the same build sends identical content, and steam.gg keeps one copy of anything sent twice within 10 minutes.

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

## Development

```sh
npm test
```

## License

[MIT](LICENSE)
