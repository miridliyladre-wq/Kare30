import { spawnSync } from "node:child_process";

const [mode, target] = process.argv.slice(2);
if (!["test", "live"].includes(mode) || !["android", "ios", "all"].includes(target)) {
  throw Error("Kullanım: npm run mobile:sync -- test|live android|ios|all");
}

const env = { ...process.env, VITE_ADMOB_MODE: mode };
const run = (file, args) => {
  const result = spawnSync(process.execPath, [file, ...args], { env, stdio: "inherit" });
  if (result.error) throw result.error;
  if (result.status !== 0) process.exit(result.status ?? 1);
};
run("scripts/configure-mobile-admob.mjs", [mode, target]);
run("node_modules/vite/bin/vite.js", ["build"]);
run("node_modules/@capacitor/cli/bin/capacitor", ["sync", ...(target === "all" ? [] : [target])]);
