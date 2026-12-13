# steamgg-dev-updates

[English](README.md)

把 CI 的建置更新發到 [steam.gg](https://steam.gg) 遊戲頁的「公告 → 開發進度」，同時不把內部資訊洩漏給玩家。

- 只讀這次建置涵蓋的 commit **標題**。作者、hash、commit 內文與檔案清單都不會離開建置機器。
- 只發布你允許的修改；看起來像分支名稱、網址、路徑、Email、金鑰或工單編號的行，整行不發。
- 送出的是 Discord 格式的 embed，同一則也能發到你的 Discord。
- 不需要安裝任何套件，Node.js 20 以上即可。
- 不會讓建置失敗。
- 支援 Jenkins、GitHub Actions、Gitea Actions、Woodpecker、Drone 與 GitLab CI。

同一則更新在 Discord 與遊戲頁的樣子（範例：Endless Alice 的建置機器人）：

| Discord | steam.gg |
| --- | --- |
| ![Discord 上的更新訊息](docs/images/discord-dev-update.png) | ![steam.gg 遊戲頁「公告 → 開發進度」上的同一則更新](docs/images/steamgg-dev-update.zh-TW.png) |

逐行過濾的結果：

```
Feat: Add Dark Pursuit                         → 公開
Fix: Prevent a crash after losing a target     → 公開
Chore: rotate the partner key sk_live_51Hx…    → 不公開（secret）
Fix: crash loading D:\Workspace\Game\save.sav  → 不公開（path）
[internal] Turn off anti-cheat for QA          → 不公開（marker）
Merge pull request (#1144) from master into dev → 不公開（合併一律略過）
```

## 1. 取得 webhook 網址

遊戲團隊代表打開 `https://steam.gg/s/game-team/<遊戲頁 id>`，在「開發進度 webhook」輸入名稱（會顯示在每則更新上），按「建立 webhook」。網址只顯示這一次，請立即複製。

網址本身就是發文權限，任何拿到的人都能在你的遊戲頁發布。請放在 CI 的密鑰設定，不要寫進 repository 的任何檔案。外洩時到遊戲團隊頁按「重新產生網址」，舊網址會立即失效。

## 2. 先在本機試跑

在遊戲的 repository 裡：

```sh
DEV_UPDATE_FROM=<上次建置的 commit> npx --yes github:steamdotgg/steamgg-dev-updates#v1.0.0 --dry-run
```

`--dry-run` 會印出要發的內容，以及每一行被擋下的原因，不會送出。正式啟用前請先確認。

Windows PowerShell：

```powershell
$env:DEV_UPDATE_FROM = "<上次建置的 commit>"
npx --yes github:steamdotgg/steamgg-dev-updates#v1.0.0 --dry-run
```

## 3. 加進 CI

在建置成功後執行，`STEAMGG_WEBHOOK_URL` 從 CI 的密鑰設定讀取。

**Jenkins**：Git plugin 會提供 `GIT_PREVIOUS_SUCCESSFUL_COMMIT`，更新會涵蓋上次成功建置之後的所有 commit。新增一個 Secret text 憑證 `steamgg-dev-updates-webhook`，然後：

```groovy
post {
  success {
    withCredentials([string(credentialsId: 'steamgg-dev-updates-webhook', variable: 'STEAMGG_WEBHOOK_URL')]) {
      sh 'npx --yes github:steamdotgg/steamgg-dev-updates#v1.0.0'   // Windows agent 改用 bat
    }
  }
}
```

**GitHub Actions**：新增 repository secret `STEAMGG_WEBHOOK_URL`，checkout 時抓完整歷史（`fetch-depth: 0`），然後：

```yaml
- name: Publish dev update to steam.gg
  if: success()
  env:
    STEAMGG_WEBHOOK_URL: ${{ secrets.STEAMGG_WEBHOOK_URL }}
    DEV_UPDATE_FROM: ${{ github.event.before }}
  run: npx --yes github:steamdotgg/steamgg-dev-updates#v1.0.0
```

**Gitea**：依你的 Gitea 搭配的 CI 選擇：

- **Gitea Actions**：workflow 放在 `.gitea/workflows/`。寫法與 GitHub Actions 相同，起點用 `gitea.event.before`（`github.event.before` 也可以）。密鑰在 Repository → Settings → Actions → Secrets 新增。Gitea 不允許密鑰或變數名稱以 `GITHUB_`、`GITEA_`、`CI` 開頭。[examples/gitea-actions/dev-update.yml](examples/gitea-actions/dev-update.yml)
- **由 Gitea webhook 觸發的 Jenkins**：直接用上面的 Jenkins 範例。
- **Woodpecker CI**：會自動讀 `CI_PREV_COMMIT_SHA` 與 `CI_COMMIT_SHA`；密鑰用 `from_secret` 帶入。[examples/woodpecker/.woodpecker.yml](examples/woodpecker/.woodpecker.yml)
- **Drone CI**：會自動讀 `DRONE_COMMIT_BEFORE` 與 `DRONE_COMMIT_SHA`；密鑰用 `from_secret` 帶入。[examples/drone/.drone.yml](examples/drone/.drone.yml)

Gitea 的合併 commit（`Merge pull request 'x' (#12) from a into b`）和其他合併一樣會略過。

**GitLab CI**：會自動讀 `CI_COMMIT_BEFORE_SHA` 與 `CI_COMMIT_SHA`；把 `STEAMGG_WEBHOOK_URL` 設成 masked variable。

完整檔案：[examples/jenkins/Jenkinsfile](examples/jenkins/Jenkinsfile)、[examples/github-actions/dev-update.yml](examples/github-actions/dev-update.yml)，以及上面的 Gitea 範例。

### Shallow clone

多數 CI 只會抓最近的 commit，但腳本需要上次建置之後的所有 commit：`actions/checkout` 設 `fetch-depth: 0`，或在執行前加上 `git fetch --unshallow || true`。建立新分支的 push 沒有「上一個 commit」，這時只取最新一個 commit。

### Runner 無法連到外網

`npx github:…` 會從 github.com 下載這個套件。如果 runner 連不到 github.com，請把這個 repository 複製到你們自己的 Git 伺服器（或放進遊戲 repository 當資料夾或 submodule），改用 `node <路徑>/bin/publish-dev-update.js` 執行。不需要安裝任何套件。

請固定版本標籤（`#v1.0.0`），這裡的更新才不會突然改變你的建置。其他 CI 請自行設定 `DEV_UPDATE_FROM` 與 `DEV_UPDATE_TO`。

### 已經有自己的 Discord 公告機器人？

過濾一次，同一個 embed 發到兩邊：[examples/discord-bot/post-to-both.js](examples/discord-bot/post-to-both.js)。

## 4. 決定玩家看得到什麼

steam.gg 會照原文顯示送來的內容，不會替你過濾。過濾在這裡、在內容離開建置機器之前完成。

規則是**白名單**：只發布標題以允許類型開頭的修改；可能洩漏內部資訊的行整行丟掉，不做部分遮蔽。

一律丟掉：

| 原因 | 例子 |
| --- | --- |
| merge、revert、wip | `Merge branch 'side' into dev`、`Revert "…"`、`WIP`、`fixup!` |
| url、email、ip | `https://tracker.internal/…`、`bob@studio.example`、`10.0.0.12` |
| path | `D:\Workspace\…`、`\\server\share`、`/var/log/…` |
| secret、long-token | `sk_live_…`、`ghp_…`、`AKIA…`、`token=`、`password=`、32 字以上英數混合 |
| pull-request | `(#1144)`、`!42` |

團隊自訂（環境變數，都可省略）：

| 變數 | 預設 | 用途 |
| --- | --- | --- |
| `PUBLIC_CHANGE_TYPES` | `Feat,Fix,Chore,Test,Docs,Perf` | 允許的開頭類型（也接受 `fix(ui):`）。設成 `*` 會關掉類型檢查，不建議。 |
| `PUBLIC_SKIP_MARKERS` | `[internal],[private],[skip-public],#internal` | commit 標題含這些標記就不公開。 |
| `PUBLIC_BLOCK_WORDS` | | 尚未公布的角色、關卡、合作廠商、專案代號。不分大小寫。 |
| `PUBLIC_ISSUE_KEYS` | | 內部工單前綴，例如 `GAME`：含 `GAME-512` 的行不公開。 |

比任何過濾都有效的習慣：

- 想公開的 commit 標題寫成玩家看得懂的句子：`Fix: Prevent a crash after losing a target`，而不是 `fix null in AimComp::Tick`。
- 其他的加上標記：`[internal] Turn off anti-cheat for QA`。
- 尚未公布的內容，在第一個提到它的 commit 之前就加進 `PUBLIC_BLOCK_WORDS`。

萬一還是發出了不該公開的內容：遊戲團隊代表或受邀編輯在遊戲頁該則按「移除」，文字會立即清除。

## 更新的樣子

| 變數 | 預設 | 顯示為 |
| --- | --- | --- |
| `DEV_UPDATE_TITLE` | `Build Update` | 標題 |
| `DEV_UPDATE_INTRO` | | 第一行 |
| `DEV_UPDATE_STATUS` | | `**Status:** …` |
| `DEV_UPDATE_NOTE` | | 最後一行，例如「此版本僅供內部測試，不是正式版本。」 |

更新的時間是這次建置最新 commit 的時間，所以同一個建置重跑時內容完全相同；steam.gg 會把 10 分鐘內重複送出的內容當成同一則。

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

## 開發

```sh
npm test
```

## 授權

[MIT](LICENSE)
