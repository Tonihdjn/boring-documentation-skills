#!/usr/bin/env node
import crypto from "node:crypto";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { loadDeps } from "../engine/deps.mjs";
import { createSampleTemplateBuffer } from "../engine/create-sample-template.mjs";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(__dirname, "..");
const ENGINE_DIR = path.join(ROOT, "engine");
const SKILLS_DIR = path.join(ROOT, "skills");

const checkOnly = process.argv.includes("--check");

function sha256(filePath) {
  return crypto.createHash("sha256").update(fs.readFileSync(filePath)).digest("hex");
}

function getSkills() {
  return fs
    .readdirSync(SKILLS_DIR, { withFileTypes: true })
    .filter((d) => d.isDirectory())
    .map((d) => d.name)
    .sort();
}

function getEngineFiles() {
  return fs
    .readdirSync(ENGINE_DIR, { withFileTypes: true })
    .filter((d) => d.isFile() && d.name.endsWith(".mjs"))
    .map((d) => d.name)
    .sort();
}

async function main() {
  const skills = getSkills();
  const engineFiles = getEngineFiles();

  if (skills.length === 0) {
    throw new Error("No skills found under skills/");
  }

  if (checkOnly) {
    const drifts = [];
    for (const skill of skills) {
      const scriptsDir = path.join(SKILLS_DIR, skill, "scripts");
      const tplPath = path.join(SKILLS_DIR, skill, "assets", "corporate-template.docx");

      if (!fs.existsSync(scriptsDir)) {
        drifts.push(`${skill}: missing scripts/ directory`);
        continue;
      }

      const skillFiles = fs
        .readdirSync(scriptsDir, { withFileTypes: true })
        .filter((d) => d.isFile() && d.name.endsWith(".mjs"))
        .map((d) => d.name)
        .sort();

      for (const ef of engineFiles) {
        const src = path.join(ENGINE_DIR, ef);
        const dst = path.join(scriptsDir, ef);
        if (!fs.existsSync(dst)) {
          drifts.push(`${skill}/scripts/${ef}: missing`);
        } else if (sha256(src) !== sha256(dst)) {
          drifts.push(`${skill}/scripts/${ef}: out of sync with engine/${ef}`);
        }
      }

      for (const sf of skillFiles) {
        if (!engineFiles.includes(sf)) {
          drifts.push(`${skill}/scripts/${sf}: stale file not present in engine/`);
        }
      }

      if (!fs.existsSync(tplPath) || fs.statSync(tplPath).size === 0) {
        drifts.push(`${skill}/assets/corporate-template.docx: missing or empty`);
      }
    }

    if (drifts.length > 0) {
      console.error("Sync check FAILED:");
      for (const d of drifts) console.error(`  - ${d}`);
      console.error("Run 'npm run sync' to fix.");
      process.exit(1);
    }
    console.log(
      `Sync check OK: ${engineFiles.length} engine files and corporate-template.docx verified across ${skills.length} skills.`
    );
    return;
  }

  // Write mode: generate canonical corporate-template.docx and copy engine/*.mjs into each skill
  const { docx } = await loadDeps();
  const templateBuf = await createSampleTemplateBuffer({ docx });

  for (const skill of skills) {
    const scriptsDir = path.join(SKILLS_DIR, skill, "scripts");
    const assetsDir = path.join(SKILLS_DIR, skill, "assets");
    fs.mkdirSync(scriptsDir, { recursive: true });
    fs.mkdirSync(assetsDir, { recursive: true });

    // Remove stale .mjs files in scripts/
    for (const entry of fs.readdirSync(scriptsDir, { withFileTypes: true })) {
      if (entry.isFile() && entry.name.endsWith(".mjs") && !engineFiles.includes(entry.name)) {
        fs.unlinkSync(path.join(scriptsDir, entry.name));
      }
    }

    // Copy engine files
    for (const ef of engineFiles) {
      fs.copyFileSync(path.join(ENGINE_DIR, ef), path.join(scriptsDir, ef));
    }

    // Write canonical starter corporate-template.docx
    fs.writeFileSync(path.join(assetsDir, "corporate-template.docx"), templateBuf);
    console.log(`Synced ${skill}: ${engineFiles.length} scripts + assets/corporate-template.docx`);
  }
}

main().catch((err) => {
  console.error(`sync-skills error: ${err?.message || err}`);
  process.exit(1);
});
