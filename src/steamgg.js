// Sends an update to a steam.gg game page (Announcements → Dev updates).
//
//   STEAMGG_WEBHOOK_URL  The URL shown once when a representative created the webhook on the
//                        game team page. Anyone who has it can post to your game page: keep it in
//                        your CI's secret store, and never print it.

const MAX_ATTEMPTS = 3;
const TIMEOUT_MS = 10_000;

const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

/**
 * Posts one embed. Never throws: a failure is logged and returned, so it cannot fail a build or
 * stop your Discord announcement. Server errors and network failures are retried; steam.gg keeps
 * one copy of identical content sent within 10 minutes, so a retry never duplicates an update.
 *
 * @returns {Promise<{ sent: boolean, id?: string, reason?: string }>}
 */
async function postToSteamGg(embed, { url = process.env.STEAMGG_WEBHOOK_URL, fetchImpl = fetch, log = console, retryDelayMs = 1000 } = {}) {
  if (!url) return { sent: false, reason: "not-configured" };
  const body = JSON.stringify({ embeds: [embed] });

  for (let attempt = 1; attempt <= MAX_ATTEMPTS; attempt += 1) {
    let response;
    try {
      response = await fetchImpl(url + (url.includes("?") ? "&" : "?") + "wait=true", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body,
        signal: AbortSignal.timeout(TIMEOUT_MS),
      });
    } catch (error) {
      log.warn(`steam.gg could not be reached (attempt ${attempt}): ${error.name}`);
      if (attempt < MAX_ATTEMPTS) await sleep(retryDelayMs * 2 ** attempt);
      continue;
    }

    if (response.ok) {
      const result = await response.json().catch(() => ({}));
      log.log(`Published to steam.gg: ${result.id ?? "(no id)"}`);
      return { sent: true, id: result.id };
    }

    const detail = await response.json().catch(() => ({}));
    if (response.status === 404) {
      log.error("steam.gg refused the update: the webhook URL is not valid. It may have been regenerated, turned off or deleted; check the game team page.");
      return { sent: false, reason: "unknown-webhook" };
    }
    if (response.status === 429) {
      log.error(`steam.gg refused the update: too many updates. Try again in ${response.headers.get("retry-after") ?? "?"} seconds.`);
      return { sent: false, reason: "rate-limited" };
    }
    if (response.status < 500) {
      const code = detail.code ?? response.status;
      log.error(`steam.gg refused the update: ${code} ${detail.message ?? ""}`.trim());
      return { sent: false, reason: String(code) };
    }
    log.warn(`steam.gg is unavailable (${response.status}, attempt ${attempt})`);
    if (attempt < MAX_ATTEMPTS) await sleep(retryDelayMs * 2 ** attempt);
  }
  return { sent: false, reason: "unavailable" };
}

module.exports = { postToSteamGg };
