import crypto from "node:crypto";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { spawnSync } from "node:child_process";
import { createRequire } from "node:module";
import { pathToFileURL } from "node:url";

export const PINNED_DEPS = {
  docx: "^9.5.1",
  marked: "^15.0.0",
  "js-yaml": "^4.1.0",
  jszip: "^3.10.1",
  mermaid: "10.9.3",
};

function getDepsHash() {
  return crypto
    .createHash("sha256")
    .update(JSON.stringify(PINNED_DEPS))
    .digest("hex")
    .slice(0, 12);
}

export function getCacheDir() {
  if (process.env.BORING_DOCS_CACHE_DIR) {
    return path.resolve(process.env.BORING_DOCS_CACHE_DIR);
  }
  const hash = getDepsHash();
  if (process.platform === "win32") {
    const base =
      process.env.LOCALAPPDATA || path.join(os.homedir(), "AppData", "Local");
    return path.join(base, "boring-docs-exporter", hash);
  }
  const base = process.env.XDG_CACHE_HOME || path.join(os.homedir(), ".cache");
  return path.join(base, "boring-docs-exporter", hash);
}

function getMissingDeps(cacheDir) {
  return Object.keys(PINNED_DEPS).filter((pkg) => {
    const pkgJsonPath = path.join(cacheDir, "node_modules", pkg, "package.json");
    return !fs.existsSync(pkgJsonPath);
  });
}

export function ensureDeps({ quiet = false } = {}) {
  const cacheDir = getCacheDir();
  const missing = getMissingDeps(cacheDir);
  if (missing.length === 0) {
    return cacheDir;
  }

  fs.mkdirSync(cacheDir, { recursive: true });
  const pkgPath = path.join(cacheDir, "package.json");
  const pkgContent = {
    name: "boring-docs-exporter-runtime",
    version: "1.0.0",
    private: true,
    dependencies: PINNED_DEPS,
  };
  fs.writeFileSync(pkgPath, JSON.stringify(pkgContent, null, 2) + "\n", "utf8");

  if (!quiet) {
    console.error(
      `[deps] Installing exporter dependencies (${missing.join(", ")}) to ${cacheDir} ...`
    );
  }

  const result =
    process.platform === "win32"
      ? spawnSync(
          process.env.ComSpec || "cmd.exe",
          ["/d", "/s", "/c", "npm.cmd", "install", "--no-audit", "--no-fund", "--loglevel=error"],
          {
            cwd: cacheDir,
            stdio: quiet ? "pipe" : "inherit",
            encoding: "utf8",
          }
        )
      : spawnSync(
          "npm",
          ["install", "--no-audit", "--no-fund", "--loglevel=error"],
          {
            cwd: cacheDir,
            stdio: quiet ? "pipe" : "inherit",
            encoding: "utf8",
          }
        );

  if (result.error) {
    throw new Error(
      `Failed to invoke npm to install dependencies in ${cacheDir}: ${result.error.message}`
    );
  }
  if (result.status !== 0) {
    const detail = result.stderr || result.stdout || "";
    throw new Error(
      `npm install failed (exit ${result.status}) in ${cacheDir}.${detail ? "\n" + detail : ""}`
    );
  }

  const stillMissing = getMissingDeps(cacheDir);
  if (stillMissing.length > 0) {
    throw new Error(
      `Dependencies still missing after npm install: ${stillMissing.join(", ")}`
    );
  }

  return cacheDir;
}

function resolveEsmEntry(cacheDir, pkgName) {
  const pkgDir = path.join(cacheDir, "node_modules", pkgName);
  const pkgJson = JSON.parse(
    fs.readFileSync(path.join(pkgDir, "package.json"), "utf8")
  );
  let relEntry = null;
  const dotExport = pkgJson.exports?.["."];
  if (typeof dotExport === "string") {
    relEntry = dotExport;
  } else if (dotExport && typeof dotExport === "object") {
    if (typeof dotExport.import === "string") {
      relEntry = dotExport.import;
    } else if (dotExport.import && typeof dotExport.import === "object") {
      relEntry = dotExport.import.default || dotExport.import.node || null;
    } else if (typeof dotExport.default === "string") {
      relEntry = dotExport.default;
    } else if (typeof dotExport.node === "string") {
      relEntry = dotExport.node;
    }
  }
  if (!relEntry) {
    relEntry = pkgJson.module || pkgJson.main || "index.js";
  }
  return path.resolve(pkgDir, relEntry);
}

async function importPackage(cacheDir, req, pkgName) {
  try {
    const mod = req(pkgName);
    return mod;
  } catch (err) {
    if (
      err &&
      (err.code === "ERR_REQUIRE_ESM" ||
        err.code === "ERR_REQUIRE_ASYNC_MODULE" ||
        String(err.message).includes("ES Module"))
    ) {
      const entryPath = resolveEsmEntry(cacheDir, pkgName);
      return await import(pathToFileURL(entryPath).href);
    }
    // Try dynamic ESM import as a secondary fallback
    const entryPath = resolveEsmEntry(cacheDir, pkgName);
    return await import(pathToFileURL(entryPath).href);
  }
}

let cachedDeps = null;

export async function loadDeps({ quiet = false } = {}) {
  if (cachedDeps) return cachedDeps;
  const cacheDir = ensureDeps({ quiet });
  const req = createRequire(path.join(cacheDir, "package.json"));

  const docxMod = await importPackage(cacheDir, req, "docx");
  const markedMod = await importPackage(cacheDir, req, "marked");
  const yamlMod = await importPackage(cacheDir, req, "js-yaml");
  const jszipMod = await importPackage(cacheDir, req, "jszip");

  const docx = docxMod.Document ? docxMod : docxMod.default || docxMod;
  const marked =
    markedMod.marked || (typeof markedMod.lexer === "function" ? markedMod : markedMod.default);
  const yaml = yamlMod.load ? yamlMod : yamlMod.default || yamlMod;
  const JSZip = typeof jszipMod === "function" ? jszipMod : jszipMod.default || jszipMod;

  if (!docx || !docx.Document) {
    throw new Error("Failed to resolve 'docx' package exports.");
  }
  if (!marked || typeof marked.lexer !== "function") {
    throw new Error("Failed to resolve 'marked' lexer export.");
  }
  if (!yaml || typeof yaml.load !== "function") {
    throw new Error("Failed to resolve 'js-yaml' load export.");
  }
  if (typeof JSZip !== "function") {
    throw new Error("Failed to resolve 'jszip' constructor export.");
  }

  const mermaidBundlePath = path.join(
    cacheDir,
    "node_modules",
    "mermaid",
    "dist",
    "mermaid.min.js"
  );

  cachedDeps = { docx, marked, yaml, JSZip, cacheDir, mermaidBundlePath };
  return cachedDeps;
}
