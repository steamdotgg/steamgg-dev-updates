// Builds a single executable for the platform it runs on, with Node.js inside, so build machines
// need nothing installed:
//   dist/steamgg-dev-updates-<os>-<arch>[.exe]
//
// Uses Node's single executable applications (https://nodejs.org/api/single-executable-applications.html):
// bundle with esbuild, generate the blob, copy the node binary and inject the blob with postject.
// Run with the Node.js version you want inside the executable (the release workflow uses Node 22).

import { execFileSync } from "node:child_process";
import { copyFileSync, mkdirSync, rmSync, writeFileSync, chmodSync } from "node:fs";
import { createRequire } from "node:module";
import path from "node:path";
import { fileURLToPath } from "node:url";

const require = createRequire(import.meta.url);
const root = path.dirname(path.dirname(fileURLToPath(import.meta.url)));
const dist = path.join(root, "dist");
const { platform, arch } = process;
const os = { win32: "windows", darwin: "macos", linux: "linux" }[platform] ?? platform;
const exe = path.join(dist, `steamgg-dev-updates-${os}-${arch}${platform === "win32" ? ".exe" : ""}`);
const run = (command, args) => execFileSync(command, args, { stdio: "inherit", cwd: root });

rmSync(dist, { recursive: true, force: true });
mkdirSync(dist);

// 1. One CommonJS file with everything, including package.json's version.
await (await import("esbuild")).build({
  entryPoints: [path.join(root, "bin", "publish-dev-update.js")],
  bundle: true,
  platform: "node",
  target: "node20",
  format: "cjs",
  outfile: path.join(dist, "bundle.cjs"),
  legalComments: "none",
});

// 2. The blob Node embeds.
const config = path.join(dist, "sea-config.json");
writeFileSync(config, JSON.stringify({
  main: path.join(dist, "bundle.cjs"),
  output: path.join(dist, "sea-prep.blob"),
  disableExperimentalSEAWarning: true,
  useCodeCache: false,
  useSnapshot: false,
}));
run(process.execPath, ["--experimental-sea-config", config]);

// 3. A copy of this node binary with the blob injected.
copyFileSync(process.execPath, exe);
chmodSync(exe, 0o755);
if (platform === "darwin") run("codesign", ["--remove-signature", exe]);
const postject = path.join(path.dirname(require.resolve("postject/package.json")), "dist", "cli.js");
run(process.execPath, [postject, exe, "NODE_SEA_BLOB", path.join(dist, "sea-prep.blob"),
  "--sentinel-fuse", "NODE_SEA_FUSE_fce680ab2cc467b6e072b8b5df1996b2",
  ...(platform === "darwin" ? ["--macho-segment-name", "NODE_SEA"] : [])]);
if (platform === "darwin") run("codesign", ["--sign", "-", exe]);

for (const file of ["bundle.cjs", "sea-prep.blob", "sea-config.json"]) rmSync(path.join(dist, file));
console.log(`Built ${path.relative(root, exe)}`);
