
// Playwright web server. npm run dev regenerates every art asset first
// (portraits, share previews), which takes longer than Playwright's default
// 60s webServer timeout. npm ci/postinstall already generates those assets,
// so when they exist start Vite directly and only fall back to the full dev
// pipeline on a fresh checkout.
import {existsSync} from "node:fs";
import {spawn} from "node:child_process";
import {fileURLToPath} from "node:url";
import path from "node:path";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "../..");
const ready = existsSync(path.join(root, "private/src/game/web/portraitManifest.json"))
  && existsSync(path.join(root, "public/assets/portraits"));
const args = process.argv.slice(2);
const [cmd, cmdArgs] = ready
  ? ["npx", ["vite", ...args]]
  : ["npm", ["run", "dev", "--", ...args]];
const child = spawn(cmd, cmdArgs, {cwd: root, stdio: "inherit", env: process.env});
child.on("exit", code => process.exit(code ?? 1));
for (const sig of ["SIGINT", "SIGTERM"]) process.on(sig, () => child.kill(sig));
