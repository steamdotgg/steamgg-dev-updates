// Git: the titles of the commits this build covers. Merges are skipped; authors, hashes and bodies
// are never read.
//
// Range, first one set wins:
//   DEV_UPDATE_FROM / DEV_UPDATE_TO                  set it yourself
//   GIT_PREVIOUS_SUCCESSFUL_COMMIT / GIT_COMMIT      Jenkins Git plugin
//   GITHUB_EVENT_BEFORE / GITHUB_SHA                 GitHub Actions, Gitea Actions
//   CI_COMMIT_BEFORE_SHA / CI_COMMIT_SHA             GitLab CI
//   CI_PREV_COMMIT_SHA / CI_COMMIT_SHA               Woodpecker CI
//   DRONE_COMMIT_BEFORE / DRONE_COMMIT_SHA           Drone CI
// Without a start (or with an all-zero one, as for a new branch), only the newest commit is used.

const { pick } = require("./util");

function readGit({ env, exec }) {
  const to = pick(env, "DEV_UPDATE_TO", "GIT_COMMIT", "GITHUB_SHA", "CI_COMMIT_SHA", "DRONE_COMMIT_SHA") || "HEAD";
  const from = pick(env, "DEV_UPDATE_FROM", "GIT_PREVIOUS_SUCCESSFUL_COMMIT", "GITHUB_EVENT_BEFORE",
    "CI_COMMIT_BEFORE_SHA", "CI_PREV_COMMIT_SHA", "DRONE_COMMIT_BEFORE");
  const range = from ? [`${from}..${to}`] : ["-1", to];
  const changes = exec("git", ["log", "--no-merges", "--format=%s", ...range])
    .split("\n").map((line) => line.trim()).filter(Boolean).reverse();
  // The newest commit's time, so a rerun of the same build sends identical content.
  const timestamp = exec("git", ["log", "-1", "--format=%cI", to]).trim() || null;
  return { changes, timestamp };
}

module.exports = { readGit };
