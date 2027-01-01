import fs from "node:fs";
import http from "node:http";
import os from "node:os";
import path from "node:path";
import { spawn, spawnSync } from "node:child_process";
import { findBrowser } from "./pdf-builder.mjs";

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
        "Mermaid renderer unavailable (no Chrome/Edge + mermaid bundle, and mmdc not found in PATH); rendered Mermaid diagram as code block.",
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

function buildRendererHtml(mermaidBlocks, branding = {}) {
  const text = branding.text_color || "#111111";
  const secondary = branding.secondary_color || "#333333";
  const font = String(branding.font_family || "Calibri").replace(/["\\]/g, "");
  const payload = JSON.stringify(mermaidBlocks).replace(/</g, "\\u003c");
  const config = {
    startOnLoad: false,
    theme: "base",
    securityLevel: "loose",
    htmlLabels: false,
    flowchart: { htmlLabels: false, useMaxWidth: false },
    sequence: { useMaxWidth: false },
    er: { useMaxWidth: false },
    class: { useMaxWidth: false },
    state: { useMaxWidth: false },
    themeCSS: ".edgeLabel rect { opacity: 1 !important; fill: #FFFFFF !important; } .labelBkg { background-color: #FFFFFF !important; }",
    themeVariables: {
      background: "#FFFFFF",
      primaryColor: "#F5F5F5",
      primaryTextColor: text,
      primaryBorderColor: secondary,
      lineColor: secondary,
      secondaryColor: "#EFEFEF",
      tertiaryColor: "#FAFAFA",
      textColor: text,
      mainBkg: "#F5F5F5",
      nodeBorder: secondary,
      clusterBkg: "#FAFAFA",
      clusterBorder: "#666666",
      edgeLabelBackground: "#FFFFFF",
      actorBkg: "#F5F5F5",
      actorBorder: secondary,
      actorTextColor: text,
      signalColor: secondary,
      signalTextColor: text,
      noteBkgColor: "#F5F5F5",
      noteBorderColor: "#555555",
      labelBoxBkgColor: "#FFFFFF",
      labelBoxBorderColor: secondary,
      labelTextColor: text,
      fontFamily: `${font}, "Segoe UI", Arial, sans-serif`,
      fontSize: "14px",
    },
  };
  const configJson = JSON.stringify(config).replace(/</g, "\\u003c");

  return `<!DOCTYPE html>
<html lang="en">
<head>
<meta charset="utf-8" />
<script src="/mermaid.min.js"></script>
</head>
<body style="margin:0;background:#FFFFFF;">
<div id="stage" style="position:fixed;left:-10000px;top:0;visibility:hidden;"></div>
<script>
(async function() {
  const blocks = ${payload};
  const cfg = ${configJson};
  const stage = document.getElementById("stage");
  const results = [];

  try {
    if (document.fonts && document.fonts.ready) {
      await document.fonts.ready;
    }
  } catch (e) {}

  try {
    mermaid.initialize(cfg);
  } catch (err) {
    for (const blk of blocks) {
      results.push({ index: blk.index, ok: false, error: "mermaid.initialize failed: " + String(err && err.message || err) });
    }
    await fetch("/result", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ results }),
    });
    return;
  }

  for (const blk of blocks) {
    try {
      const renderId = "mmd-" + blk.index + "-" + Math.floor(Math.random() * 100000);
      const rendered = await mermaid.render(renderId, blk.code);
      const rawSvg = rendered.svg || "";

      const wrap = document.createElement("div");
      wrap.innerHTML = rawSvg;
      const svgEl = wrap.querySelector("svg");
      if (!svgEl) {
        throw new Error("mermaid.render did not produce an <svg> element");
      }

      stage.innerHTML = "";
      stage.appendChild(svgEl);

      let vw = 0;
      let vh = 0;
      let vx = 0;
      let vy = 0;
      const pad = 24;
      try {
        const bbox = svgEl.getBBox();
        if (bbox && bbox.width > 0 && bbox.height > 0) {
          vx = bbox.x - pad;
          vy = bbox.y - pad;
          vw = bbox.width + pad * 2;
          vh = bbox.height + pad * 2;
        }
      } catch (e) {}

      if (!(vw > 0 && vh > 0)) {
        const vbAttr = svgEl.getAttribute("viewBox");
        if (vbAttr) {
          const parts = vbAttr.trim().split(/[\\s,]+/).map(Number);
          if (parts.length === 4 && parts[2] > 0 && parts[3] > 0) {
            vx = parts[0] - pad;
            vy = parts[1] - pad;
            vw = parts[2] + pad * 2;
            vh = parts[3] + pad * 2;
          }
        }
      }
      if (!(vw > 0 && vh > 0)) {
        vw = 800;
        vh = 400;
      }

      vw = Math.ceil(vw);
      vh = Math.ceil(vh);
      svgEl.setAttribute("viewBox", vx + " " + vy + " " + vw + " " + vh);
      svgEl.setAttribute("width", String(vw));
      svgEl.setAttribute("height", String(vh));
      svgEl.setAttribute("xmlns", "http://www.w3.org/2000/svg");
      svgEl.style.maxWidth = "none";

      let xml = new XMLSerializer().serializeToString(svgEl);
      if (xml.includes("xlink:") && !xml.includes("xmlns:xlink=")) {
        xml = xml.replace("<svg ", '<svg xmlns:xlink="http://www.w3.org/1999/xlink" ');
      }

      const svgBase64 = btoa(unescape(encodeURIComponent(xml)));
      const dataUrl = "data:image/svg+xml;base64," + svgBase64;

      const img = new Image();
      await new Promise((resolve, reject) => {
        img.onload = resolve;
        img.onerror = () => reject(new Error("Failed to load SVG into Image for PNG rasterization"));
        img.src = dataUrl;
      });

      const scale = Math.min(2, 3200 / Math.max(vw, vh, 1));
      const cw = Math.max(1, Math.round(vw * scale));
      const ch = Math.max(1, Math.round(vh * scale));
      const canvas = document.createElement("canvas");
      canvas.width = cw;
      canvas.height = ch;
      const ctx = canvas.getContext("2d");
      ctx.fillStyle = "#FFFFFF";
      ctx.fillRect(0, 0, cw, ch);
      ctx.drawImage(img, 0, 0, cw, ch);

      const pngUrl = canvas.toDataURL("image/png");
      const pngBase64 = pngUrl.split(",")[1] || "";
      if (!pngBase64) {
        throw new Error("Canvas returned empty PNG data");
      }

      results.push({
        index: blk.index,
        ok: true,
        svg: xml,
        pngBase64,
      });
    } catch (err) {
      results.push({
        index: blk.index,
        ok: false,
        error: String(err && err.message || err),
      });
    } finally {
      stage.innerHTML = "";
    }
  }

  await fetch("/result", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ results }),
  });
})();
</script>
</body>
</html>`;
}

function killProcessTree(child) {
  if (!child || child.exitCode !== null || !child.pid) return;
  try {
    if (process.platform === "win32") {
      spawnSync("taskkill", ["/PID", String(child.pid), "/T", "/F"], {
        stdio: "ignore",
      });
    } else {
      child.kill("SIGKILL");
    }
  } catch {
    // Ignore cleanup errors
  }
}

async function renderWithBrowserBatch(mermaidBlocks, outDir, { browser, mermaidBundlePath, branding }) {
  const bundleBuf = fs.readFileSync(mermaidBundlePath);
  const html = buildRendererHtml(mermaidBlocks, branding);
  const maxBodyBytes = 50 * 1024 * 1024;
  const tmpProfile = fs.mkdtempSync(path.join(os.tmpdir(), "boring-docs-mmd-"));

  let resolveResults;
  let rejectResults;
  const resultPromise = new Promise((resolve, reject) => {
    resolveResults = resolve;
    rejectResults = reject;
  });

  const server = http.createServer((req, res) => {
    const urlPath = (req.url || "/").split("?")[0];
    if (req.method === "GET" && urlPath === "/mermaid.min.js") {
      res.writeHead(200, { "Content-Type": "application/javascript; charset=utf-8" });
      res.end(bundleBuf);
      return;
    }
    if (req.method === "GET" && (urlPath === "/" || urlPath === "/index.html")) {
      res.writeHead(200, { "Content-Type": "text/html; charset=utf-8" });
      res.end(html);
      return;
    }
    if (req.method === "POST" && urlPath === "/result") {
      const chunks = [];
      let total = 0;
      let aborted = false;
      req.on("data", (chunk) => {
        total += chunk.length;
        if (total > maxBodyBytes) {
          aborted = true;
          res.writeHead(413, { "Content-Type": "application/json" });
          res.end(JSON.stringify({ ok: false, error: "Payload too large" }));
          req.destroy();
          rejectResults(new Error("Mermaid renderer payload exceeded 50MB limit"));
          return;
        }
        chunks.push(chunk);
      });
      req.on("end", () => {
        if (aborted) return;
        try {
          const parsed = JSON.parse(Buffer.concat(chunks).toString("utf8"));
          res.writeHead(200, { "Content-Type": "application/json" });
          res.end(JSON.stringify({ ok: true }));
          resolveResults(Array.isArray(parsed?.results) ? parsed.results : []);
        } catch (err) {
          res.writeHead(400, { "Content-Type": "application/json" });
          res.end(JSON.stringify({ ok: false, error: String(err?.message || err) }));
          rejectResults(err);
        }
      });
      req.on("error", (err) => {
        if (!aborted) rejectResults(err);
      });
      return;
    }
    res.writeHead(404);
    res.end("Not found");
  });

  await new Promise((resolve, reject) => {
    server.once("error", reject);
    server.listen(0, "127.0.0.1", resolve);
  });

  let child = null;
  let timeoutId = null;
  try {
    const addr = server.address();
    const port = typeof addr === "object" && addr ? addr.port : 0;
    const url = `http://127.0.0.1:${port}/`;

    child = spawn(
      browser,
      [
        "--headless=new",
        "--disable-gpu",
        "--no-sandbox",
        "--disable-dev-shm-usage",
        "--no-first-run",
        "--no-default-browser-check",
        "--disable-extensions",
        "--disable-background-networking",
        "--disable-sync",
        `--user-data-dir=${tmpProfile}`,
        url,
      ],
      { stdio: "ignore" }
    );

    child.once("error", (err) => rejectResults(err));
    timeoutId = setTimeout(() => {
      rejectResults(new Error("Timed out waiting for headless browser Mermaid rendering (30s)"));
    }, 30000);

    const results = await resultPromise;
    const images = new Map();
    const errors = new Map();

    for (const r of results) {
      if (r && r.ok && r.pngBase64) {
        const baseName = `mermaid-diagram-${r.index}`;
        const pngPath = path.join(outDir, `${baseName}.png`);
        const svgPath = path.join(outDir, `${baseName}.svg`);
        fs.writeFileSync(pngPath, Buffer.from(r.pngBase64, "base64"));
        if (r.svg) {
          fs.writeFileSync(svgPath, r.svg, "utf8");
        }
        images.set(r.index, pngPath);
      } else if (r) {
        errors.set(r.index, r.error || "Unknown Mermaid rendering error");
      }
    }
    return { images, errors };
  } finally {
    if (timeoutId) clearTimeout(timeoutId);
    killProcessTree(child);
    try {
      server.close();
    } catch {
      // Ignore server close errors
    }
    try {
      fs.rmSync(tmpProfile, { recursive: true, force: true });
    } catch {
      // Ignore temp profile cleanup errors on Windows
    }
  }
}

export async function renderMermaidBlocks(
  mermaidBlocks,
  outDir,
  { mermaidBundlePath = null, branding = {} } = {}
) {
  const images = new Map();
  const warnings = [];
  if (!mermaidBlocks || mermaidBlocks.length === 0) {
    return { images, warnings };
  }

  fs.mkdirSync(outDir, { recursive: true });
  const browser = findBrowser();
  const errors = new Map();

  if (browser && mermaidBundlePath && fs.existsSync(mermaidBundlePath)) {
    try {
      const batch = await renderWithBrowserBatch(mermaidBlocks, outDir, {
        browser,
        mermaidBundlePath,
        branding,
      });
      for (const [idx, pngPath] of batch.images.entries()) {
        images.set(idx, pngPath);
      }
      for (const [idx, msg] of batch.errors.entries()) {
        errors.set(idx, msg);
      }
    } catch (err) {
      for (const blk of mermaidBlocks) {
        if (!images.has(blk.index)) {
          errors.set(blk.index, String(err?.message || err));
        }
      }
    }
  }

  // Secondary fallback via mmdc for any diagram not rendered by browser path
  for (const blk of mermaidBlocks) {
    if (images.has(blk.index)) continue;
    const fallback = renderMermaidBlock(blk.code, outDir, blk.index);
    if (fallback.ok && fallback.pngPath) {
      images.set(blk.index, fallback.pngPath);
    } else {
      const reason = errors.get(blk.index);
      if (reason) {
        warnings.push(
          `Failed to render Mermaid diagram #${blk.index} (${reason}); rendered as code block.`
        );
      } else if (fallback.warning) {
        warnings.push(fallback.warning);
      }
    }
  }

  return { images, warnings };
}
