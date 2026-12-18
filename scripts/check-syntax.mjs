#!/usr/bin/env node
// Verificación de sintaxis de todos los archivos JavaScript del proyecto (sin dependencias).
import fs from "node:fs";
import path from "node:path";
import { spawnSync } from "node:child_process";
import { fileURLToPath } from "node:url";

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const SKIP = new Set([".git", "node_modules", ".vercel", "artifacts", "backups"]);
const TARGETS = ["src", "api", "scripts", "public/js", "tests"];

function walk(dir, out = []) {
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    if (entry.isDirectory()) {
      if (SKIP.has(entry.name)) continue;
      walk(path.join(dir, entry.name), out);
    } else if (entry.isFile() && entry.name.endsWith(".js")) {
      out.push(path.join(dir, entry.name));
    }
  }
  return out;
}

const files = [];
for (const target of TARGETS) {
  const full = path.join(ROOT, target);
  if (fs.existsSync(full)) walk(full, files);
}
let failed = 0;
for (const file of files) {
  const res = spawnSync(process.execPath, ["--check", file], { encoding: "utf8" });
  if (res.status !== 0) {
    failed++;
    console.error(`FALLO sintaxis: ${path.relative(ROOT, file)}`);
    console.error((res.stderr || "").split(/\r?\n/).slice(0, 3).join("\n"));
  }
}
if (failed) {
  console.error(`${failed} archivo(s) con errores de sintaxis.`);
  process.exit(1);
}
console.log(`OK sintaxis: ${files.length} archivos JavaScript revisados.`);
