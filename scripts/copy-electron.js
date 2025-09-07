// scripts/copy-electron.js
const fs = require("fs");
const path = require("path");

const from = path.resolve("electron");
const to = path.resolve("build", "electron");

fs.mkdirSync(to, { recursive: true });
["main.js", "preload.js"].forEach((f) => {
  fs.copyFileSync(path.join(from, f), path.join(to, f));
  console.log(`[copy-electron] ${f} -> build/electron/${f}`);
});
