# steamgg-dev-updates

[English](README.md)

把建置更新發到 [steam.gg](https://steam.gg) 遊戲頁的「公告 → 開發進度」，同時不把內部資訊洩漏給玩家。

- **任何引擎、任何建置方式**：Unreal、Unity、Godot 或自製引擎都可以。只要下載一個檔案，不用安裝任何東西，也不需要 Node.js。
- **自己會讀 git、Perforce、Plastic SCM／Unity Version Control**，也可以直接給它一份你寫好的修改清單。
- **只讀標題**：每個 commit、changelist、changeset 的第一行。作者、hash、完整說明與檔案清單都不會離開建置機器。
- **只發布你允許的內容**；看起來像分支名稱、網址、路徑、Email、金鑰或工單編號的行，整行不發。
- **不會讓建置失敗。**

同一則更新在 Discord 與遊戲頁的樣子（範例：Endless Alice 的建置機器人）：

| Discord | steam.gg |
| --- | --- |
| ![Discord 上的更新訊息](docs/images/discord-dev-update.png) | ![steam.gg 遊戲頁「公告 → 開發進度」上的同一則更新](docs/images/steamgg-dev-update.zh-TW.png) |

逐行過濾的結果：

```
Feat: Add Dark Pursuit                          → 公開
Fix: Prevent a crash after losing a target      → 公開
Chore: rotate the partner key sk_live_51Hx…     → 不公開（secret）
Fix: crash loading D:\Workspace\Game\save.sav   → 不公開（path）
[internal] Turn off anti-cheat for QA           → 不公開（marker）
Merge pull request (#1144) from master into dev → 不公開（merge）
```

## 快速開始（約 10 分鐘）

**1. 取得 webhook 網址。** 遊戲團隊代表打開 `https://steam.gg/s/game-team/<遊戲頁 id>`，在「開發進度 webhook」輸入名稱（會顯示在每則更新上），按「建立 webhook」。網址只顯示這一次，請立即複製。

網址本身就是發文權限，任何拿到的人都能在你的遊戲頁發布。請放在建置系統的密鑰設定，或放在不進版本控制的設定檔裡。外洩時到遊戲團隊頁按「重新產生網址」，舊網址會立即失效。

**2. 下載工具。** 從 [Releases 頁面](https://github.com/steamdotgg/steamgg-dev-updates/releases)下載建置機器對應的檔案：

| 建置機器 | 檔案 |
| --- | --- |
| Windows | `steamgg-dev-updates-windows-x64.exe` |
| Linux | `steamgg-dev-updates-linux-x64` |
| macOS（Apple 晶片） | `steamgg-dev-updates-macos-arm64` |

如果工作室有規定，可以用同一個 release 裡的 `SHA256SUMS.txt` 核對檔案。

**3. 試跑。** 在專案工作區的資料夾裡執行，不會送出任何東西：

```
steamgg-dev-updates-windows-x64.exe --dry-run
```

它會印出要發的更新，以及每一行被擋下的原因。如果什麼都沒有，請看[決定玩家看得到什麼](#決定玩家看得到什麼)。

**4. 每次建置成功後執行。** 把網址放在 `STEAMGG_WEBHOOK_URL`。適用任何建置系統、最簡單的做法是 [examples/any-build](examples/any-build) 裡的兩個檔案：一個執行工具的腳本，加上一個填一次就好的設定檔。常見建置系統的現成設定在[下面](#建置系統)。

## 修改從哪裡來

不加任何選項時，工具會看目前的資料夾：有 `.git` 就用 git，有 `.plastic` 就用 Plastic，有 Perforce 設定（`P4PORT`、`P4CLIENT`、`P4CONFIG`，或 Jenkins 的 `P4_CHANGELIST`）就用 Perforce。也可以用 `--source git|perforce|plastic` 自己指定。

| 來源 | 讀什麼 | 這次建置的範圍 |
| --- | --- | --- |
| git | commit 標題，略過合併 | `DEV_UPDATE_FROM`..`DEV_UPDATE_TO`，或 CI 自己提供的變數（見下方）。沒有起點時取最新一個 commit。 |
| Perforce | 每個已提交 changelist 說明的第一行 | `DEV_UPDATE_FROM` 之後到 `DEV_UPDATE_TO`（預設 `P4_CHANGELIST`）。沒有起點時只取一個。路徑：`DEV_UPDATE_P4_PATH`，預設為 client 的整個 view。 |
| Plastic SCM／Unity Version Control | 一個分支上每個 changeset 註解的第一行 | `DEV_UPDATE_FROM` 之後到 `DEV_UPDATE_TO`。沒有起點時取最新一個。分支：`DEV_UPDATE_PLASTIC_BRANCH`，預設 `main`。 |
| 自己寫的清單 | 檔案（`--changes notes.txt`）或標準輸入（`--changes -`）的每一行 | 你放什麼就是什麼。開頭的 `-`、`*`、`•`、`1.` 會被移除；`#` 開頭的行會略過。 |

清單模式什麼都能接：SVN、自製工具，或製作人手寫的更新說明。一樣會經過過濾。

Perforce 與 Plastic 會使用建置機器上的 `p4`、`cm` 指令與既有登入。

> Perforce 與 Plastic 的讀取是依照指令的官方文件輸出格式測試的，還沒有在實際伺服器上驗證。如果結果和你的環境不同，請[開 issue](https://github.com/steamdotgg/steamgg-dev-updates/issues)。

## 建置系統

每個範例都在建置成功後執行工具，網址從建置系統的密鑰設定讀取。

| 建置系統 | 範例 | 說明 |
| --- | --- | --- |
| 任何系統（TeamCity、Unreal Horde、Unity Build Automation、批次檔…） | [examples/any-build](examples/any-build) | 在建置最後執行腳本。 |
| Jenkins＋git | [examples/jenkins/Jenkinsfile](examples/jenkins/Jenkinsfile) | 自動讀 `GIT_PREVIOUS_SUCCESSFUL_COMMIT` 與 `GIT_COMMIT`。 |
| Jenkins＋Perforce（P4 plugin） | [examples/perforce/Jenkinsfile](examples/perforce/Jenkinsfile) | 每次建置記住自己的 changelist，下一次接著用。 |
| Plastic SCM／Unity Version Control | [examples/plastic](examples/plastic) | 把上次發布的 changeset 記在檔案裡。 |
| GitHub Actions | [examples/github-actions/dev-update.yml](examples/github-actions/dev-update.yml) | 把 `github.event.before` 傳成 `DEV_UPDATE_FROM`。 |
| Gitea Actions | [examples/gitea-actions/dev-update.yml](examples/gitea-actions/dev-update.yml) | 放在 `.gitea/workflows/`。密鑰與變數名稱不能以 `GITHUB_`、`GITEA_`、`CI` 開頭。 |
| Woodpecker CI | [examples/woodpecker/.woodpecker.yml](examples/woodpecker/.woodpecker.yml) | 自動讀 `CI_PREV_COMMIT_SHA` 與 `CI_COMMIT_SHA`。 |
| Drone CI | [examples/drone/.drone.yml](examples/drone/.drone.yml) | 自動讀 `DRONE_COMMIT_BEFORE` 與 `DRONE_COMMIT_SHA`。 |
| GitLab CI | | 自動讀 `CI_COMMIT_BEFORE_SHA` 與 `CI_COMMIT_SHA`；網址設成 masked variable。 |
| 自己的 Discord 機器人 | [examples/discord-bot/post-to-both.js](examples/discord-bot/post-to-both.js) | 過濾一次，同一個 embed 發到 Discord 與 steam.gg。 |

GitHub、Gitea、Woodpecker、Drone 的範例用 `npx` 執行，runner 需要 Node.js 20；也可以改成呼叫下載的執行檔。

**Shallow clone**：很多 CI 只會抓最近的 commit。`actions/checkout` 請設 `fetch-depth: 0`，或先執行 `git fetch --unshallow || true`。建立新分支的 push 沒有「上一個 commit」，這時只取最新一個。

## 決定玩家看得到什麼

steam.gg 會照原文顯示送來的內容，不會替你過濾。過濾在這裡、在內容離開建置機器之前完成。

規則是**白名單**：只發布標題以允許類型開頭的修改；可能洩漏內部資訊的行整行丟掉，不做部分遮蔽。

一律丟掉：

| 原因 | 例子 |
| --- | --- |
| merge、revert、wip | `Merge branch 'side' into dev`、`Merge pull request 'x' (#12) from a into b`、`Revert "…"`、`WIP`、`fixup!` |
| url、email、ip | `https://tracker.internal/…`、`bob@studio.example`、`10.0.0.12` |
| path | `D:\Workspace\…`、`\\server\share`、`/var/log/…` |
| secret、long-token | `sk_live_…`、`ghp_…`、`AKIA…`、`token=`、`password=`、32 字以上英數混合 |
| pull-request | `(#1144)`、`!42` |

團隊自訂（都可省略）：

| 變數 | 預設 | 用途 |
| --- | --- | --- |
| `PUBLIC_CHANGE_TYPES` | `Feat,Fix,Chore,Test,Docs,Perf` | 允許的開頭類型（也接受 `fix(ui):`）。設成 `*` 會關掉類型檢查，只剩「一律丟掉」的保護。 |
| `PUBLIC_SKIP_MARKERS` | `[internal],[private],[skip-public],#internal` | 標題含這些標記就不公開。 |
| `PUBLIC_BLOCK_WORDS` | | 尚未公布的角色、關卡、合作廠商、專案代號。不分大小寫。 |
| `PUBLIC_ISSUE_KEYS` | | 內部工單前綴，例如 `GAME`：含 `GAME-512` 的行不公開。 |

如果團隊的標題還沒有以類型開頭的習慣，第一次試跑會什麼都不發。可以約定下面的習慣，或改用 `--changes` 送自己寫的清單。

比任何過濾都有效的習慣：

- 想公開的標題寫成玩家看得懂的句子：`Fix: Prevent a crash after losing a target`，而不是 `fix null in AimComp::Tick`。
- 其他的加上標記：`[internal] Turn off anti-cheat for QA`。
- 尚未公布的內容，在第一個提到它的修改之前就加進 `PUBLIC_BLOCK_WORDS`。

萬一還是發出了不該公開的內容：遊戲團隊代表或受邀編輯在遊戲頁該則按「移除」，文字會立即清除。

## 設定

用環境變數設定，或寫在檔案裡再用 `--env-file dev-update.env` 帶入（環境裡已經有的變數優先）。範本見 [examples/any-build/dev-update.env.example](examples/any-build/dev-update.env.example)。

| 變數 | 用途 |
| --- | --- |
| `STEAMGG_WEBHOOK_URL` | 遊戲團隊頁給的網址。 |
| `DEV_UPDATE_FROM`、`DEV_UPDATE_TO` | 這次建置的範圍：commit、changelist 或 changeset。 |
| `DEV_UPDATE_TIME` | 搭配 `--changes`：建置的時間。沒有時 steam.gg 用收到的時間。 |
| `DEV_UPDATE_TITLE` | 標題，預設 `Build Update`。 |
| `DEV_UPDATE_INTRO`、`DEV_UPDATE_STATUS`、`DEV_UPDATE_NOTE` | 第一行、`**Status:** …`、最後一行。 |
| `DEV_UPDATE_P4_PATH`、`DEV_UPDATE_PLASTIC_BRANCH` | 見[修改從哪裡來](#修改從哪裡來)。 |

選項：`--dry-run`、`--source git|perforce|plastic`、`--changes <檔案>|-`、`--env-file <檔案>`、`--help`、`--version`。

git 與 Perforce 的更新時間是最新一個修改的時間，所以同一個建置重跑時內容完全相同；steam.gg 會把 10 分鐘內重複送出的內容當成同一則。

## steam.gg 接受的內容

以 `POST` 送出 Discord webhook 格式的 JSON：`content`，以及每個 embed 的 `title`、`description`、`url`、`timestamp`、`fields`。其他欄位會被忽略。

| 回應 | 意思 |
| --- | --- |
| 204，或 `?wait=true` 時 200 | 已收到。 |
| 400 | 沒有文字、超過 6,000 字、超過 10 個 embed 或單一 embed 超過 25 個欄位。 |
| 404 | 網址錯誤、已重新產生、已停用或已刪除，或遊戲頁目前無法接收。 |
| 413／415 | 超過 64 KB／不是 JSON。 |
| 429 | 超過每小時 30 則或每天 200 則；`Retry-After` 是幾秒後可再送。 |

遊戲團隊頁會顯示最近一次拒收的時間與原因。

## 其他執行方式

- **有 Node.js 20 以上**：`npx --yes github:steamdotgg/steamgg-dev-updates#v1.1.0`。請固定版本標籤，這裡的更新才不會突然改變你的建置。
- **連不到 github.com**：把這個 repository 複製到自己的 Git 伺服器，用 `node bin/publish-dev-update.js` 執行；或把下載好的執行檔複製到建置機器。
- **當成函式庫**：在自己的 Node.js 工具裡 `require("steamgg-dev-updates")`，可用 `readChanges`、`filterPublicChanges`、`createUpdateEmbed`、`postToSteamGg`。

## 開發

```sh
npm ci
npm test
npm run build:binary   # 產生這台機器用的執行檔，在 dist/
```

推送 `v*` 標籤會建置 Windows、Linux、macOS 的執行檔，並發布成 release。

## 授權

[MIT](LICENSE)
