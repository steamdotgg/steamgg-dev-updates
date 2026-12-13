const test = require("node:test");
const assert = require("node:assert/strict");
const { createUpdateEmbed } = require("../src/format");
const { postToSteamGg } = require("../src/steamgg");

const URL_WITH_SECRET = "https://api.steam.gg/hooks/dev-updates/00000000-0000-4000-8000-000000000000/secretsecretsecretsecretsecret12";
const capture = () => {
  const lines = [];
  const add = (...args) => lines.push(args.join(" "));
  return { lines, log: { log: add, warn: add, error: add } };
};
const reply = (status, body = {}, headers = {}) => ({
  ok: status < 300, status, json: async () => body, headers: { get: (name) => headers[name.toLowerCase()] ?? null },
});

test("the embed has a title, optional lines and the changes", () => {
  const embed = createUpdateEmbed(["Feat: A", "Fix: B"], {
    timestamp: "2026-12-13T12:00:00Z",
    env: { DEV_UPDATE_TITLE: "Demo Build Update", DEV_UPDATE_INTRO: "A new build is ready.", DEV_UPDATE_STATUS: "Internal testing", DEV_UPDATE_NOTE: "Not a release." },
  });
  assert.deepEqual(embed, {
    title: "Demo Build Update",
    description: "A new build is ready.\n\n**Status:** Internal testing\n\n**Changes:**\n• Feat: A\n• Fix: B\n\nNot a release.",
    timestamp: "2026-12-13T12:00:00Z",
  });
  assert.deepEqual(createUpdateEmbed(["Fix: B"], { env: {} }), { title: "Build Update", description: "**Changes:**\n• Fix: B" });
});

test("a long list is cut with a count, within steam.gg's and Discord's limits", () => {
  const changes = Array.from({ length: 200 }, (_, i) => `Fix: Change number ${i} with a reasonably long description`);
  const embed = createUpdateEmbed(changes, { env: {} });
  assert.ok(embed.description.length <= 4096);
  assert.match(embed.description, /• \d+ more change\(s\)$/);
});

test("nothing is sent without a URL", async () => {
  assert.deepEqual(await postToSteamGg({ title: "x" }, { url: "", fetchImpl: () => assert.fail() }), { sent: false, reason: "not-configured" });
});

test("sends the embed as a Discord-style body and never logs the URL", async () => {
  const { log, lines } = capture();
  let request;
  const result = await postToSteamGg({ title: "Build Update" }, {
    url: URL_WITH_SECRET, log,
    fetchImpl: async (url, init) => { request = { url, init }; return reply(200, { id: "u1" }); },
  });
  assert.deepEqual(result, { sent: true, id: "u1" });
  assert.equal(request.url, URL_WITH_SECRET + "?wait=true");
  assert.deepEqual(JSON.parse(request.init.body), { embeds: [{ title: "Build Update" }] });
  assert.ok(lines.every((line) => !line.includes("secretsecret")));
});

test("retries server errors, not refusals", async () => {
  let calls = 0;
  const flaky = await postToSteamGg({ title: "x" }, {
    url: URL_WITH_SECRET, log: capture().log, retryDelayMs: 1,
    fetchImpl: async () => (++calls < 2 ? reply(503) : reply(200, { id: "u2" })),
  });
  assert.deepEqual([flaky.sent, calls], [true, 2]);

  for (const [status, reason] of [[404, "unknown-webhook"], [429, "rate-limited"], [400, "too_long"]]) {
    let tries = 0;
    const { log, lines } = capture();
    const result = await postToSteamGg({ title: "x" }, {
      url: URL_WITH_SECRET, log, retryDelayMs: 1,
      fetchImpl: async () => { tries += 1; return reply(status, { code: "too_long", message: "Too long" }, { "retry-after": "1200" }); },
    });
    assert.deepEqual([result.reason, tries], [reason, 1]);
    assert.ok(lines.every((line) => !line.includes("secretsecret")));
  }
});

test("a network failure is retried and then reported, not thrown", async () => {
  let calls = 0;
  const result = await postToSteamGg({ title: "x" }, {
    url: URL_WITH_SECRET, log: capture().log, retryDelayMs: 1,
    fetchImpl: async () => { calls += 1; throw Object.assign(new Error("down"), { name: "TypeError" }); },
  });
  assert.deepEqual([result.reason, calls], ["unavailable", 3]);
});
