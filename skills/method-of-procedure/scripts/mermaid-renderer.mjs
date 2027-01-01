import fs from "node:fs";
import path from "node:path";
import { spawnSync } from "node:child_process";

let cachedMmdc = undefined;

export function findMmdc() {
  if (cachedMmdc !== undefined) return cachedMmdc;
  const cmd = process.platform === "win32" ? "mmdc.cmd" : "mmdc";
  const probe = spawnSync(cmd, ["--version"], {
    stdio: "pipe",
    shell: process.platform === "win32",
    encoding: "utf8",
  });
  if (!probe.error && probe.status === 0) {
    cachedMmdc = cmd;
    return cachedMmdc;
  }
  cachedMmdc = null;
  return null;
}

export function renderMermaidBlock(code, outDir, index = 1) {
  const mmdc = findMmdc();
  if (!mmdc) {
    return {
      ok: false,
      pngPath: null,
      svgPath: null,
      warning:
        "Mermaid CLI (mmdc) not found in PATH; rendered Mermaid diagram as code block.",
    };
  }

  fs.mkdirSync(outDir, { recursive: true });
  const baseName = `mermaid-diagram-${index}`;
  const mmdPath = path.join(outDir, `${baseName}.mmd`);
  const pngPath = path.join(outDir, `${baseName}.png`);
  const svgPath = path.join(outDir, `${baseName}.svg`);

  fs.writeFileSync(mmdPath, code, "utf8");

  const pngResult = spawnSync(
    mmdc,
    ["-i", mmdPath, "-o", pngPath, "-b", "white", "-s", "2"],
    {
      stdio: "pipe",
      shell: process.platform === "win32",
      encoding: "utf8",
      timeout: 30000,
    }
  );

  if (pngResult.error || pngResult.status !== 0 || !fs.existsSync(pngPath)) {
    return {
      ok: false,
      pngPath: null,
      svgPath: null,
      warning: `mmdc failed to render diagram #${index}; rendered as code block.`,
    };
  }

  spawnSync(mmdc, ["-i", mmdPath, "-o", svgPath, "-b", "white"], {
    stdio: "pipe",
    shell: process.platform === "win32",
    encoding: "utf8",
    timeout: 30000,
  });

  return {
    ok: true,
    pngPath,
    svgPath: fs.existsSync(svgPath) ? svgPath : null,
    warning: null,
  };
}
