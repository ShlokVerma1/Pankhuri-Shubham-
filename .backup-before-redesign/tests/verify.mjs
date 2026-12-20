import assert from "node:assert/strict";
import { spawn } from "node:child_process";
import { mkdir, mkdtemp, readFile, rm, writeFile } from "node:fs/promises";
import net from "node:net";
import os from "node:os";
import path from "node:path";
import { fileURLToPath } from "node:url";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const ROOT_DIR = path.resolve(__dirname, "..");

const CHROME_PATH = "/Applications/Google Chrome.app/Contents/MacOS/Google Chrome";

const MIME_TYPES = {
  ".html": "text/html; charset=utf-8",
  ".css": "text/css; charset=utf-8",
  ".js": "application/javascript; charset=utf-8",
  ".mjs": "application/javascript; charset=utf-8",
  ".json": "application/json; charset=utf-8",
  ".svg": "image/svg+xml",
  ".png": "image/png",
  ".jpg": "image/jpeg",
  ".jpeg": "image/jpeg",
  ".webp": "image/webp",
  ".gif": "image/gif",
  ".avif": "image/avif",
  ".ico": "image/x-icon",
};

const VALID_TEST_PNG_DATA_URL =
  "data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg==";

function parseArgs(argv) {
  let outDir = null;
  for (let i = 0; i < argv.length; i++) {
    const arg = argv[i];
    if (arg === "--out-dir") {
      if (i + 1 >= argv.length) {
        throw new Error("--out-dir requires a directory path argument");
      }
      outDir = path.resolve(argv[++i]);
    } else if (arg.startsWith("--out-dir=")) {
      const value = arg.slice("--out-dir=".length);
      if (!value) {
        throw new Error("--out-dir= requires a non-empty directory path");
      }
      outDir = path.resolve(value);
    } else {
      throw new Error(`Unknown CLI argument: ${arg}`);
    }
  }
  return { outDir };
}

function sleep(ms) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

async function resolveStaticAsset(rootDir, rawUrl, virtualInvitationDataJs) {
  try {
    const reqUrl = new URL(rawUrl || "/", "http://127.0.0.1");
    const rawPath = decodeURIComponent(reqUrl.pathname);

    if (rawPath === "/invitation-data.js" && virtualInvitationDataJs !== null) {
      return {
        status: 200,
        reason: "OK",
        contentType: "application/javascript; charset=utf-8",
        body: Buffer.from(virtualInvitationDataJs, "utf8"),
      };
    }

    const relPath = rawPath === "/" ? "index.html" : rawPath.replace(/^\/+/, "");
    const resolvedPath = path.resolve(rootDir, relPath);
    const rootWithSep = rootDir.endsWith(path.sep) ? rootDir : `${rootDir}${path.sep}`;

    if (resolvedPath !== rootDir && !resolvedPath.startsWith(rootWithSep)) {
      return {
        status: 403,
        reason: "Forbidden",
        contentType: "text/plain; charset=utf-8",
        body: Buffer.from("Forbidden"),
      };
    }

    const data = await readFile(resolvedPath);
    const ext = path.extname(resolvedPath).toLowerCase();
    return {
      status: 200,
      reason: "OK",
      contentType: MIME_TYPES[ext] || "application/octet-stream",
      body: data,
    };
  } catch (err) {
    if (err && (err.code === "ENOENT" || err.code === "EISDIR")) {
      return {
        status: 404,
        reason: "Not Found",
        contentType: "text/plain; charset=utf-8",
        body: Buffer.from("Not Found"),
      };
    }
    return {
      status: 500,
      reason: "Internal Server Error",
      contentType: "text/plain; charset=utf-8",
      body: Buffer.from("Internal Server Error"),
    };
  }
}

async function startStaticServer(rootDir) {
  let virtualInvitationDataJs = null;

  const sendResponse = (socket, asset, headOnly = false) => {
    const header =
      `HTTP/1.1 ${asset.status} ${asset.reason}\r\n` +
      `Content-Type: ${asset.contentType}\r\n` +
      `Content-Length: ${asset.body.length}\r\n` +
      `Cache-Control: no-store\r\n` +
      `Connection: close\r\n\r\n`;
    if (socket.destroyed) return;
    socket.write(header);
    if (!headOnly && asset.body.length > 0) {
      socket.write(asset.body);
    }
    socket.end();
  };

  const server = net.createServer((socket) => {
    let reqBuf = Buffer.alloc(0);
    let handled = false;
    socket.on("data", async (chunk) => {
      if (handled) return;
      reqBuf = Buffer.concat([reqBuf, chunk]);
      const headerEnd = reqBuf.indexOf("\r\n\r\n");
      if (headerEnd === -1) return;
      handled = true;
      const headerText = reqBuf.subarray(0, headerEnd).toString("latin1");
      const firstLine = headerText.split("\r\n")[0] || "";
      const [method = "GET", target = "/"] = firstLine.split(" ");
      const asset = await resolveStaticAsset(rootDir, target, virtualInvitationDataJs);
      sendResponse(socket, asset, method.toUpperCase() === "HEAD");
    });
    socket.on("error", () => {});
  });

  await new Promise((resolve, reject) => {
    server.once("error", reject);
    server.listen(0, "127.0.0.1", resolve);
  });

  const address = server.address();
  assert(address && typeof address === "object", "Failed to bind HTTP server");

  return {
    port: address.port,
    baseUrl: `http://127.0.0.1:${address.port}`,
    setVirtualInvitationData(content) {
      virtualInvitationDataJs = content;
    },
    async resolveRequest(rawUrl) {
      return resolveStaticAsset(rootDir, rawUrl, virtualInvitationDataJs);
    },
    async close() {
      await new Promise((resolve) => server.close(resolve));
    },
  };
}

class PipeCDPTransport {
  constructor(txStream, rxStream) {
    this.tx = txStream;
    this.rx = rxStream;
    this.nextId = 1;
    this.pending = new Map();
    this.listeners = new Map();
    this.rxBuffer = Buffer.alloc(0);
    this.closed = false;

    this.rx.on("data", (chunk) => {
      this.rxBuffer = Buffer.concat([this.rxBuffer, chunk]);
      let idx;
      while ((idx = this.rxBuffer.indexOf(0)) !== -1) {
        const raw = this.rxBuffer.subarray(0, idx).toString("utf8");
        this.rxBuffer = this.rxBuffer.subarray(idx + 1);
        if (!raw) continue;
        let msg;
        try {
          msg = JSON.parse(raw);
        } catch {
          continue;
        }
        if (msg.id !== undefined) {
          const entry = this.pending.get(msg.id);
          if (entry) {
            this.pending.delete(msg.id);
            if (msg.error) {
              entry.reject(new Error(`CDP error (${entry.method}): ${msg.error.message}`));
            } else {
              entry.resolve(msg.result || {});
            }
          }
        } else if (msg.method) {
          const key = `${msg.sessionId || ""}::${msg.method}`;
          for (const handler of this.listeners.get(key) || []) {
            handler(msg.params || {});
          }
          for (const handler of this.listeners.get(`*::${msg.method}`) || []) {
            handler(msg.params || {}, msg.sessionId || "");
          }
        }
      }
    });

    this.rx.on("close", () => {
      this.closed = true;
      for (const [, entry] of this.pending) {
        entry.reject(new Error(`CDP pipe closed before ${entry.method} completed`));
      }
      this.pending.clear();
    });
  }

  send(method, params = {}, sessionId = undefined, timeoutMs = 15000) {
    if (this.closed) {
      return Promise.reject(new Error(`CDP pipe closed for ${method}`));
    }
    const id = this.nextId++;
    const payload = sessionId ? { id, sessionId, method, params } : { id, method, params };
    return new Promise((resolve, reject) => {
      const timer = setTimeout(() => {
        if (this.pending.has(id)) {
          this.pending.delete(id);
          reject(new Error(`CDP command timed out (${timeoutMs}ms): ${method}`));
        }
      }, timeoutMs);

      this.pending.set(id, {
        method,
        resolve: (val) => {
          clearTimeout(timer);
          resolve(val);
        },
        reject: (err) => {
          clearTimeout(timer);
          reject(err);
        },
      });

      this.tx.write(`${JSON.stringify(payload)}\0`);
    });
  }

  on(method, handler, sessionId = "*") {
    const key = `${sessionId}::${method}`;
    if (!this.listeners.has(key)) this.listeners.set(key, new Set());
    this.listeners.get(key).add(handler);
    return () => {
      this.listeners.get(key)?.delete(handler);
    };
  }

  session(sessionId) {
    const transport = this;
    return {
      send(method, params = {}, timeoutMs = 15000) {
        return transport.send(method, params, sessionId, timeoutMs);
      },
      on(method, handler) {
        return transport.on(method, handler, sessionId);
      },
      async evaluate(expression) {
        const res = await transport.send(
          "Runtime.evaluate",
          {
            expression,
            returnByValue: true,
            awaitPromise: true,
          },
          sessionId
        );
        if (res.exceptionDetails) {
          const detail =
            res.exceptionDetails.exception?.description ||
            res.exceptionDetails.text ||
            "Evaluation error";
          throw new Error(`Page evaluate exception: ${detail}`);
        }
        return res.result?.value;
      },
    };
  }

  close() {
    this.closed = true;
    try {
      this.tx.end();
    } catch {}
  }
}

async function launchChrome(server) {
  const userDataDir = await mkdtemp(path.join(os.tmpdir(), "pankhuri-chrome-"));
  const args = [
    "--headless=new",
    "--no-sandbox",
    "--disable-gpu",
    "--disable-dev-shm-usage",
    "--no-first-run",
    "--no-default-browser-check",
    "--remote-debugging-pipe",
    `--user-data-dir=${userDataDir}`,
    "about:blank",
  ];

  const chromeProc = spawn(CHROME_PATH, args, {
    stdio: ["ignore", "pipe", "pipe", "pipe", "pipe"],
  });

  const killAndClean = async () => {
    if (chromeProc.exitCode === null) {
      const exited = new Promise((resolve) => chromeProc.once("exit", resolve));
      chromeProc.kill("SIGTERM");
      const race = await Promise.race([exited, sleep(3000).then(() => "timeout")]);
      if (race === "timeout" && chromeProc.exitCode === null) {
        chromeProc.kill("SIGKILL");
        await Promise.race([exited, sleep(2000)]);
      }
    }
    await rm(userDataDir, { recursive: true, force: true });
  };

  let transport = null;
  let pageConn = null;
  try {
    transport = new PipeCDPTransport(chromeProc.stdio[3], chromeProc.stdio[4]);
    const { targetId } = await transport.send("Target.createTarget", { url: "about:blank" });
    const { sessionId } = await transport.send("Target.attachToTarget", {
      targetId,
      flatten: true,
    });
    pageConn = transport.session(sessionId);

    await pageConn.send("Page.enable");
    await pageConn.send("Runtime.enable");
    await pageConn.send("Network.enable");
    await pageConn.send("Network.setCacheDisabled", { cacheDisabled: true });

    await pageConn.send("Fetch.enable", {
      patterns: [{ urlPattern: `${server.baseUrl}/*` }],
    });
    pageConn.on("Fetch.requestPaused", async (params) => {
      try {
        const asset = await server.resolveRequest(params.request?.url || "/");
        await pageConn.send("Fetch.fulfillRequest", {
          requestId: params.requestId,
          responseCode: asset.status,
          responsePhrase: asset.reason,
          responseHeaders: [
            { name: "Content-Type", value: asset.contentType },
            { name: "Cache-Control", value: "no-store" },
          ],
          body: asset.body.toString("base64"),
        });
      } catch {
        try {
          await pageConn.send("Fetch.failRequest", {
            requestId: params.requestId,
            errorReason: "Failed",
          });
        } catch {}
      }
    });
  } catch (err) {
    try {
      transport?.close();
    } catch {}
    await killAndClean();
    throw err;
  }

  return {
    transport,
    pageConn,
    async cleanup() {
      try {
        transport.close();
      } catch {}
      await killAndClean();
    },
  };
}

function createTelemetryCollector(pageConn) {
  const requests = new Map();
  const responses = [];
  const failedRequests = [];
  const consoleErrors = [];
  const uncaughtExceptions = [];

  pageConn.on("Network.requestWillBeSent", (params) => {
    requests.set(params.requestId, params.request?.url || "");
  });

  pageConn.on("Network.responseReceived", (params) => {
    responses.push({
      requestId: params.requestId,
      url: params.response?.url || requests.get(params.requestId) || "",
      status: params.response?.status ?? 0,
      type: params.type || "",
    });
  });

  pageConn.on("Network.loadingFailed", (params) => {
    failedRequests.push({
      requestId: params.requestId,
      url: requests.get(params.requestId) || "",
      errorText: params.errorText || "unknown",
      canceled: Boolean(params.canceled),
    });
  });

  pageConn.on("Runtime.consoleAPICalled", (params) => {
    if (params.type === "error") {
      const text = (params.args || [])
        .map((arg) => arg.value ?? arg.description ?? "")
        .join(" ")
        .trim();
      consoleErrors.push(text || "console.error");
    }
  });

  pageConn.on("Runtime.exceptionThrown", (params) => {
    const details = params.exceptionDetails || {};
    const msg =
      details.exception?.description ||
      details.text ||
      "Uncaught Runtime.exceptionThrown";
    uncaughtExceptions.push(msg);
  });

  return {
    reset() {
      requests.clear();
      responses.length = 0;
      failedRequests.length = 0;
      consoleErrors.length = 0;
      uncaughtExceptions.length = 0;
    },
    snapshot() {
      return {
        responses: [...responses],
        failedRequests: [...failedRequests],
        consoleErrors: [...consoleErrors],
        uncaughtExceptions: [...uncaughtExceptions],
      };
    },
  };
}

async function navigateAndWait(pageConn, url) {
  let loadFired = false;
  const offLoad = pageConn.on("Page.loadEventFired", () => {
    loadFired = true;
  });

  await pageConn.send("Page.navigate", { url });
  const deadline = Date.now() + 15000;
  while (!loadFired && Date.now() < deadline) {
    await sleep(30);
  }
  offLoad();

  if (!loadFired) {
    throw new Error(`Timed out waiting for Page.loadEventFired on ${url}`);
  }

  await pageConn.evaluate(`(async () => {
    if (document.fonts && document.fonts.ready) {
      await document.fonts.ready;
    }
    await new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r)));
  })()`);
}

async function setViewport(pageConn, { width, height, deviceScaleFactor = 2, mobile = false }) {
  await pageConn.send("Emulation.setDeviceMetricsOverride", {
    width,
    height,
    deviceScaleFactor,
    mobile,
  });
}

function assertCleanTelemetry(snap, label, allowedFailedUrlSubstring = null) {
  const unexpectedConsoleErrors = snap.consoleErrors.filter(
    (msg) => !allowedFailedUrlSubstring || !msg.includes(allowedFailedUrlSubstring)
  );
  const unexpectedExceptions = snap.uncaughtExceptions;
  const unexpectedHttpErrors = snap.responses.filter(
    (r) =>
      r.status >= 400 &&
      (!allowedFailedUrlSubstring || !r.url.includes(allowedFailedUrlSubstring))
  );
  const unexpectedNetworkFailures = snap.failedRequests.filter(
    (f) => !allowedFailedUrlSubstring || !f.url.includes(allowedFailedUrlSubstring)
  );

  assert.equal(
    unexpectedExceptions.length,
    0,
    `[${label}] Expected zero uncaught exceptions, got: ${JSON.stringify(unexpectedExceptions)}`
  );
  assert.equal(
    unexpectedConsoleErrors.length,
    0,
    `[${label}] Expected zero console.error logs, got: ${JSON.stringify(unexpectedConsoleErrors)}`
  );
  assert.equal(
    unexpectedHttpErrors.length,
    0,
    `[${label}] Expected zero HTTP >= 400 responses, got: ${JSON.stringify(unexpectedHttpErrors)}`
  );
  assert.equal(
    unexpectedNetworkFailures.length,
    0,
    `[${label}] Expected zero Network.loadingFailed events, got: ${JSON.stringify(unexpectedNetworkFailures)}`
  );
}

async function runLayoutAndAccessibilityChecks(pageConn, viewportName, width, height) {
  // 1. Overflow, section visibility, reachability via scrollIntoView, typography, emojis, filenames
  const inspection = await pageConn.evaluate(`(async () => {
    const docEl = document.documentElement;
    const body = document.body;
    const scrollWidth = docEl.scrollWidth;
    const bodyScrollWidth = body.scrollWidth;
    const clientWidth = docEl.clientWidth;

    const sectionIds = ["hero", "engagement", "birthday", "details", "closing"];
    const sections = [];
    for (const id of sectionIds) {
      const el = document.getElementById(id);
      if (!el) {
        sections.push({ id, missing: true });
        continue;
      }
      el.scrollIntoView({ behavior: "instant", block: "start" });
      await new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r)));
      const rect = el.getBoundingClientRect();
      const style = getComputedStyle(el);
      sections.push({
        id,
        missing: false,
        width: rect.width,
        height: rect.height,
        left: rect.left,
        right: rect.right,
        display: style.display,
        visibility: style.visibility,
        opacity: style.opacity,
      });
    }

    window.scrollTo({ top: 0, left: 0, behavior: "instant" });
    await new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r)));

    const h1 = document.querySelector("#hero h1") || document.querySelector("h1");
    const h1FontSize = h1 ? parseFloat(getComputedStyle(h1).fontSize) : 0;
    const bodyFontSize = parseFloat(getComputedStyle(body).fontSize);
    const sampleParagraphs = Array.from(
      document.querySelectorAll(".hero-subheadline, .invitation-copy, .closing-message")
    );
    const minParagraphFontSize = sampleParagraphs.length
      ? Math.min(...sampleParagraphs.map((p) => parseFloat(getComputedStyle(p).fontSize)))
      : bodyFontSize;

    // Check structural emojis in headings, nav links, and CTAs/buttons
    const emojiRegex = /[\\p{Extended_Pictographic}\\u{1F300}-\\u{1FAFF}\\u{2600}-\\u{27BF}]/u;
    const structuralElements = Array.from(
      document.querySelectorAll("h1, h2, h3, h4, header a, nav a, button, #hero a")
    );
    const emojiViolations = [];
    for (const el of structuralElements) {
      const txt = (el.textContent || "").trim();
      if (emojiRegex.test(txt)) {
        emojiViolations.push({ tag: el.tagName, text: txt });
      }
    }

    const bodyText = body.innerText || "";

    // Touch targets & overlap checks for header nav links and hero CTAs
    const headerControls = Array.from(document.querySelectorAll("header a, header button"))
      .filter((el) => {
        const r = el.getBoundingClientRect();
        return r.width > 0 && r.height > 0;
      })
      .map((el) => {
        const r = el.getBoundingClientRect();
        return {
          text: (el.textContent || "").trim(),
          href: el.getAttribute("href") || "",
          left: r.left,
          top: r.top,
          right: r.right,
          bottom: r.bottom,
          width: r.width,
          height: r.height,
        };
      });

    const heroCtas = Array.from(document.querySelectorAll("#hero a, #hero button"))
      .filter((el) => {
        const r = el.getBoundingClientRect();
        return r.width > 0 && r.height > 0;
      })
      .map((el) => {
        const r = el.getBoundingClientRect();
        return {
          text: (el.textContent || "").trim(),
          href: el.getAttribute("href") || "",
          left: r.left,
          top: r.top,
          right: r.right,
          bottom: r.bottom,
          width: r.width,
          height: r.height,
        };
      });

    // Mobile hero fold data
    const headerEl = document.querySelector("header");
    const headerRect = headerEl ? headerEl.getBoundingClientRect() : null;
    const h1Rect = h1 ? h1.getBoundingClientRect() : null;
    const heroEl = document.getElementById("hero");
    const dateSummaryText = window.INVITATION_DATA?.meta?.sharedDateSummary || "";
    const citySummaryText = window.INVITATION_DATA?.meta?.sharedCitySummary || "";
    let dateSummaryRect = null;
    let citySummaryRect = null;
    if (heroEl && dateSummaryText) {
      const walker = document.createTreeWalker(heroEl, NodeFilter.SHOW_TEXT);
      let node;
      while ((node = walker.nextNode())) {
        if (node.textContent && node.textContent.includes(dateSummaryText)) {
          dateSummaryRect = node.parentElement.getBoundingClientRect();
          break;
        }
      }
    }
    if (heroEl && citySummaryText) {
      const walker = document.createTreeWalker(heroEl, NodeFilter.SHOW_TEXT);
      let node;
      while ((node = walker.nextNode())) {
        if (node.textContent && node.textContent.includes(citySummaryText)) {
          citySummaryRect = node.parentElement.getBoundingClientRect();
          break;
        }
      }
    }

    const engCta = document.querySelector('#hero a[href="#engagement"]');
    const bdayCta = document.querySelector('#hero a[href="#birthday"]');

    return {
      scrollWidth,
      bodyScrollWidth,
      clientWidth,
      sections,
      h1FontSize,
      bodyFontSize,
      minParagraphFontSize,
      emojiViolations,
      bodyText,
      headerControls,
      heroCtas,
      headerRect: headerRect
        ? { top: headerRect.top, bottom: headerRect.bottom, height: headerRect.height }
        : null,
      h1Rect: h1Rect ? { top: h1Rect.top, bottom: h1Rect.bottom } : null,
      dateSummaryRect: dateSummaryRect
        ? { top: dateSummaryRect.top, bottom: dateSummaryRect.bottom }
        : null,
      citySummaryRect: citySummaryRect
        ? { top: citySummaryRect.top, bottom: citySummaryRect.bottom }
        : null,
      engCtaRect: engCta
        ? {
            top: engCta.getBoundingClientRect().top,
            bottom: engCta.getBoundingClientRect().bottom,
            height: engCta.getBoundingClientRect().height,
          }
        : null,
      bdayCtaRect: bdayCta
        ? {
            top: bdayCta.getBoundingClientRect().top,
            bottom: bdayCta.getBoundingClientRect().bottom,
            height: bdayCta.getBoundingClientRect().height,
          }
        : null,
    };
  })()`);

  assert(
    inspection.scrollWidth <= inspection.clientWidth,
    `[${viewportName}] documentElement.scrollWidth (${inspection.scrollWidth}) > clientWidth (${inspection.clientWidth})`
  );
  assert(
    inspection.bodyScrollWidth <= inspection.clientWidth,
    `[${viewportName}] body.scrollWidth (${inspection.bodyScrollWidth}) > clientWidth (${inspection.clientWidth})`
  );

  for (const sec of inspection.sections) {
    assert(!sec.missing, `[${viewportName}] Missing required section #${sec.id}`);
    assert(sec.height > 0 && sec.width > 0, `[${viewportName}] Section #${sec.id} has zero dimensions`);
    assert(sec.display !== "none" && sec.visibility !== "hidden", `[${viewportName}] Section #${sec.id} is hidden`);
    assert(
      sec.left >= -1 && sec.right <= inspection.clientWidth + 1,
      `[${viewportName}] Section #${sec.id} overflows horizontally: left=${sec.left}, right=${sec.right}, clientWidth=${inspection.clientWidth}`
    );
  }

  assert(
    inspection.h1FontSize >= 32,
    `[${viewportName}] Hero headline fontSize (${inspection.h1FontSize}px) must be >= 32px`
  );
  assert(
    inspection.bodyFontSize >= 16 && inspection.minParagraphFontSize >= 16,
    `[${viewportName}] Body/paragraph fontSize must be >= 16px (body=${inspection.bodyFontSize}, minP=${inspection.minParagraphFontSize})`
  );
  assert.equal(
    inspection.emojiViolations.length,
    0,
    `[${viewportName}] Structural emojis forbidden in headings/nav/CTAs: ${JSON.stringify(inspection.emojiViolations)}`
  );
  const forbiddenDevStrings = ["invitation-data.js", "app.js", "styles.css", "undefined"];
  const foundDevStrings = forbiddenDevStrings.filter((token) =>
    new RegExp(`\\b${token.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")}\\b`, "i").test(inspection.bodyText)
  );
  assert.equal(
    foundDevStrings.length,
    0,
    `[${viewportName}] Guest UI must not contain developer strings: ${JSON.stringify(foundDevStrings)}`
  );

  const checkPairwiseDisjoint = (items, groupName) => {
    for (let i = 0; i < items.length; i++) {
      assert(
        items[i].height >= 44,
        `[${viewportName}] ${groupName} control "${items[i].text}" height (${items[i].height}px) must be >= 44px`
      );
      for (let j = i + 1; j < items.length; j++) {
        const a = items[i];
        const b = items[j];
        const disjoint =
          a.right <= b.left + 0.5 ||
          b.right <= a.left + 0.5 ||
          a.bottom <= b.top + 0.5 ||
          b.bottom <= a.top + 0.5;
        assert(
          disjoint,
          `[${viewportName}] Overlapping ${groupName} controls: "${a.text}" and "${b.text}"`
        );
      }
    }
  };

  checkPairwiseDisjoint(inspection.headerControls, "header");
  checkPairwiseDisjoint(inspection.heroCtas, "hero CTA");

  if (width === 375 && height === 812) {
    // Mobile Hero Above-the-Fold Check
    assert(inspection.h1Rect, "[mobile] Missing hero headline rect");
    assert(inspection.h1Rect.top >= 0 && inspection.h1Rect.bottom <= 812, `[mobile] Hero headline outside 812px fold: ${JSON.stringify(inspection.h1Rect)}`);
    assert(inspection.dateSummaryRect, "[mobile] Missing hero sharedDateSummary text");
    assert(
      inspection.dateSummaryRect.top >= 0 && inspection.dateSummaryRect.bottom <= 812,
      `[mobile] Date summary outside 812px fold: ${JSON.stringify(inspection.dateSummaryRect)}`
    );
    assert(inspection.citySummaryRect, "[mobile] Missing hero sharedCitySummary text");
    assert(
      inspection.citySummaryRect.top >= 0 && inspection.citySummaryRect.bottom <= 812,
      `[mobile] City/venue summary outside 812px fold: ${JSON.stringify(inspection.citySummaryRect)}`
    );
    assert(inspection.engCtaRect, "[mobile] Missing #hero a[href='#engagement'] CTA");
    assert(
      inspection.engCtaRect.top >= 0 && inspection.engCtaRect.bottom <= 812,
      `[mobile] Engagement CTA outside 812px fold: ${JSON.stringify(inspection.engCtaRect)}`
    );
    assert(inspection.bdayCtaRect, "[mobile] Missing #hero a[href='#birthday'] CTA");
    assert(
      inspection.bdayCtaRect.top >= 0 && inspection.bdayCtaRect.bottom <= 812,
      `[mobile] Birthday CTA outside 812px fold: ${JSON.stringify(inspection.bdayCtaRect)}`
    );

    // Mobile Anchor-Link Scroll Clearance Check
    for (const targetId of ["engagement", "birthday", "details"]) {
      await pageConn.evaluate(`(() => {
        window.scrollTo({ top: 0, left: 0, behavior: "instant" });
      })()`);
      await sleep(50);

      const clicked = await pageConn.evaluate(`(() => {
        const link = document.querySelector('header a[href="#${targetId}"]');
        if (!link) return false;
        link.click();
        return true;
      })()`);
      assert(clicked, `[mobile] Missing header nav link for #${targetId}`);

      // Wait for smooth/instant scroll to settle
      let lastY = -1;
      let stableCount = 0;
      const scrollDeadline = Date.now() + 2500;
      while (Date.now() < scrollDeadline) {
        const currentY = await pageConn.evaluate("window.scrollY");
        if (Math.abs(currentY - lastY) < 0.5) {
          stableCount++;
          if (stableCount >= 3) break;
        } else {
          stableCount = 0;
        }
        lastY = currentY;
        await sleep(60);
      }

      const clearance = await pageConn.evaluate(`(() => {
        const header = document.querySelector("header");
        const section = document.getElementById("${targetId}");
        const heading = section ? section.querySelector("h1, h2, h3") : null;
        if (!header || !section || !heading) return null;
        const headerRect = header.getBoundingClientRect();
        const headingRect = heading.getBoundingClientRect();
        return {
          headerBottom: headerRect.bottom,
          headingTop: headingRect.top,
          headingBottom: headingRect.bottom,
        };
      })()`);

      assert(clearance, `[mobile] Could not inspect anchor clearance for #${targetId}`);
      assert(
        clearance.headingTop >= clearance.headerBottom - 1,
        `[mobile] #${targetId} heading occluded by sticky header: headingTop=${clearance.headingTop}, headerBottom=${clearance.headerBottom}`
      );
      assert(
        clearance.headingBottom <= 812,
        `[mobile] #${targetId} heading bottom (${clearance.headingBottom}) exceeds 812px viewport after nav click`
      );
    }

    await pageConn.evaluate('window.scrollTo({ top: 0, left: 0, behavior: "instant" })');
  }
}

async function captureScreenshots(pageConn, outDir, baseUrl) {
  // Mobile Hero & Mobile Full
  await setViewport(pageConn, { width: 375, height: 812, deviceScaleFactor: 2, mobile: true });
  await navigateAndWait(pageConn, `${baseUrl}/`);
  await pageConn.evaluate('window.scrollTo({ top: 0, left: 0, behavior: "instant" })');
  await pageConn.evaluate("new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r)))");

  const mobileHero = await pageConn.send("Page.captureScreenshot", { format: "png" });
  await writeFile(path.join(outDir, "mobile-hero.png"), Buffer.from(mobileHero.data, "base64"));

  const mobileScrollHeight = await pageConn.evaluate("document.documentElement.scrollHeight");
  await pageConn.evaluate('window.scrollTo({ top: 0, left: 0, behavior: "instant" })');
  const mobileFull = await pageConn.send("Page.captureScreenshot", {
    format: "png",
    captureBeyondViewport: true,
    clip: { x: 0, y: 0, width: 375, height: mobileScrollHeight, scale: 1 },
  });
  await writeFile(path.join(outDir, "mobile-full.png"), Buffer.from(mobileFull.data, "base64"));

  // Desktop Hero & Desktop Full
  await setViewport(pageConn, { width: 1280, height: 800, deviceScaleFactor: 2, mobile: false });
  await navigateAndWait(pageConn, `${baseUrl}/`);
  await pageConn.evaluate('window.scrollTo({ top: 0, left: 0, behavior: "instant" })');
  await pageConn.evaluate("new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r)))");

  const desktopHero = await pageConn.send("Page.captureScreenshot", { format: "png" });
  await writeFile(path.join(outDir, "desktop-hero.png"), Buffer.from(desktopHero.data, "base64"));

  const desktopScrollHeight = await pageConn.evaluate("document.documentElement.scrollHeight");
  await pageConn.evaluate('window.scrollTo({ top: 0, left: 0, behavior: "instant" })');
  const desktopFull = await pageConn.send("Page.captureScreenshot", {
    format: "png",
    captureBeyondViewport: true,
    clip: { x: 0, y: 0, width: 1280, height: desktopScrollHeight, scale: 1 },
  });
  await writeFile(path.join(outDir, "desktop-full.png"), Buffer.from(desktopFull.data, "base64"));
}

function buildCustomInvitationData(overrides = {}) {
  const base = {
    meta: {
      pageTitle: "Ananya's Engagement & Kiara's First Birthday",
      navTitle: "Family Celebration",
      familyHostLine: "Hosted with Love by the Sharma Family",
      heroBadge: "Two Cherished Milestones · One Joyous Day",
      heroHeadline: "Ananya's Engagement & Kiara's First Year",
      heroSubheadline: "Join us for an afternoon of rings, blessings, and birthday wonder.",
      sharedDateSummary: "Sunday, 14 December 2026",
      sharedCitySummary: "The Roseate Pavilion · New Delhi",
    },
    engagement: {
      id: "engagement",
      sectionLabel: "Celebration I · The Engagement",
      title: "Engagement Ceremony",
      coupleNames: "Ananya Sharma & Rohan Mehta",
      parentsLine: "Daughter of Meera & Vikram Sharma · Son of Kavita & Rajesh Mehta",
      invitationMessage: "With joyful hearts, we invite you to bless the couple as they exchange rings.",
      date: "Sunday, 14 December 2026",
      time: "4:00 PM – 7:00 PM",
      ceremonyTime: "5:15 PM Ring Ceremony",
      dressCode: "Festive Indian or Pastel Cocktail",
      venue: {
        name: "The Roseate Pavilion",
        address: "12 Garden Avenue, Vasant Kunj, New Delhi",
        landmark: "Grand Conservatory Hall",
        mapUrl: "https://maps.example.com/roseate-pavilion",
      },
      schedule: [
        { time: "4:00 PM", title: "Welcome & High Tea", detail: "Warm greetings in the courtyard" },
        { time: "5:15 PM", title: "Ring Exchange", detail: "Blessings & family toast" },
      ],
      photos: [
        {
          id: "eng-photo-1",
          src: VALID_TEST_PNG_DATA_URL,
          alt: "Ananya and Rohan Engagement Portrait",
          caption: "Celebrating forever together",
          aspectRatio: "4:3",
        },
        {
          id: "eng-photo-2",
          src: "",
          alt: "Family Blessing Keepsake",
          caption: "Engagement keepsake portrait coming soon",
          aspectRatio: "3:4",
        },
      ],
    },
    birthday: {
      id: "birthday",
      sectionLabel: "Celebration II · First Birthday",
      title: "First Birthday Celebration",
      babyName: "Baby Kiara",
      turningAgeLabel: "Turning One",
      parentsLine: "Adored Daughter of Priya & Arjun Sharma",
      invitationMessage: "Our little sunshine turns one! Come share giggles, balloons, and birthday cake.",
      date: "Sunday, 14 December 2026",
      time: "1:00 PM – 3:30 PM",
      cakeCuttingTime: "2:30 PM Cake Cutting",
      dressCode: "Soft Pastels & Sunshine Hues",
      themeNote: "Butterflies & Storybook Garden",
      venue: {
        name: "The Roseate Pavilion",
        address: "12 Garden Avenue, Vasant Kunj, New Delhi",
        landmark: "Sunlit Terrace Lawn",
        mapUrl: "https://maps.example.com/sunlit-terrace",
      },
      milestones: [
        { label: "Favorite Song", value: "Twinkle Twinkle Little Star" },
        { label: "First Word", value: "Dada" },
        { label: "Loves Most", value: "Chasing soap bubbles" },
      ],
      activities: [
        { time: "1:30 PM", title: "Bubble Garden", detail: "Play corner for little guests" },
        { time: "2:30 PM", title: "Cake Cutting", detail: "First birthday wish & song" },
      ],
      photos: [
        {
          id: "bday-photo-1",
          src: VALID_TEST_PNG_DATA_URL,
          alt: "Baby Kiara First Year Portrait",
          caption: "One bright year of smiles",
          aspectRatio: "4:3",
        },
      ],
    },
    sharedDetails: {
      sectionLabel: "Day-Of Guide",
      title: "Celebration Timeline & Venue Details",
      subtitle: "Everything you need for a relaxed, joyful day.",
      timeline: [
        {
          time: "1:00 PM",
          occasion: "birthday",
          occasionLabel: "1st Birthday",
          title: "Birthday Afternoon Begins",
          detail: "Sunlit Terrace Lawn",
        },
        {
          time: "4:00 PM",
          occasion: "engagement",
          occasionLabel: "Engagement",
          title: "Engagement Ceremony & Evening",
          detail: "Grand Conservatory Hall",
        },
      ],
      venueOverview: {
        name: "The Roseate Pavilion",
        address: "12 Garden Avenue, Vasant Kunj, New Delhi",
        parkingNote: "Complimentary valet parking at Main Gate B",
        mapUrl: "https://maps.example.com/roseate-pavilion",
      },
      practicalNotes: [
        { label: "Parking", value: "Valet available from 12:30 PM" },
        { label: "Hospitality", value: "Family welcome desk in the main foyer" },
      ],
    },
    closing: {
      headline: "Your Presence Is Our Greatest Blessing",
      message: "We cannot wait to celebrate both milestones with you.",
      hostsSignature: "With Love, The Sharma Family",
      contactNote: "For arrival assistance, reach out to our family host desk.",
    },
  };

  if (overrides.apply) {
    overrides.apply(base);
  }
  return `window.INVITATION_DATA = ${JSON.stringify(base, null, 2)};\n`;
}

async function main() {
  const { outDir: explicitOutDir } = parseArgs(process.argv.slice(2));
  const internalOutDir = explicitOutDir ? null : await mkdtemp(path.join(os.tmpdir(), "pankhuri-verify-out-"));
  const outDir = explicitOutDir || internalOutDir;
  await mkdir(outDir, { recursive: true });

  let server = null;
  let chrome = null;

  try {
    server = await startStaticServer(ROOT_DIR);
    chrome = await launchChrome(server);
    const telemetry = createTelemetryCollector(chrome.pageConn);
    console.log(`Serving ${ROOT_DIR} at ${server.baseUrl}`);

    // ------------------------------------------------------------------
    // 1 & 2 & 3a: Default Load at Mobile (375x812)
    // ------------------------------------------------------------------
    telemetry.reset();
    await setViewport(chrome.pageConn, { width: 375, height: 812, deviceScaleFactor: 2, mobile: true });
    await navigateAndWait(chrome.pageConn, `${server.baseUrl}/`);
    const mobileSnap = telemetry.snapshot();

    const expectedAssets = ["styles.css", "invitation-data.js", "app.js"];
    for (const asset of expectedAssets) {
      const hit = mobileSnap.responses.find((r) => r.url.includes(asset) && r.status === 200);
      assert(hit, `Expected HTTP 200 response for ${asset}`);
    }
    const indexHit = mobileSnap.responses.find(
      (r) => (r.url === `${server.baseUrl}/` || r.url.endsWith("/index.html")) && r.status === 200
    );
    assert(indexHit, "Expected HTTP 200 response for index.html");
    assertCleanTelemetry(mobileSnap, "mobile-default");

    await runLayoutAndAccessibilityChecks(chrome.pageConn, "mobile-375x812", 375, 812);
    console.log("PASS: Mobile (375x812) runtime, layout, fold, anchor clearance, and typography checks");

    // ------------------------------------------------------------------
    // 2 & 3b: Default Load at Desktop (1280x800)
    // ------------------------------------------------------------------
    telemetry.reset();
    await setViewport(chrome.pageConn, { width: 1280, height: 800, deviceScaleFactor: 2, mobile: false });
    await navigateAndWait(chrome.pageConn, `${server.baseUrl}/`);
    const desktopSnap = telemetry.snapshot();
    assertCleanTelemetry(desktopSnap, "desktop-default");

    await runLayoutAndAccessibilityChecks(chrome.pageConn, "desktop-1280x800", 1280, 800);
    console.log("PASS: Desktop (1280x800) runtime, layout, and typography checks");

    // ------------------------------------------------------------------
    // 4: Reduced Motion Verification
    // ------------------------------------------------------------------
    telemetry.reset();
    await chrome.pageConn.send("Emulation.setEmulatedMedia", {
      features: [{ name: "prefers-reduced-motion", value: "reduce" }],
    });
    await setViewport(chrome.pageConn, { width: 375, height: 812, deviceScaleFactor: 2, mobile: true });
    await navigateAndWait(chrome.pageConn, `${server.baseUrl}/`);
    assertCleanTelemetry(telemetry.snapshot(), "reduced-motion");

    const opacities = await chrome.pageConn.evaluate(`(() => {
      return ["hero", "engagement", "birthday", "details", "closing"].map((id) => {
        const el = document.getElementById(id);
        return { id, opacity: el ? getComputedStyle(el).opacity : null };
      });
    })()`);
    for (const item of opacities) {
      assert.equal(
        item.opacity,
        "1",
        `[reduced-motion] Section #${item.id} opacity must be "1", got ${item.opacity}`
      );
    }
    await chrome.pageConn.send("Emulation.setEmulatedMedia", { features: [] });
    console.log("PASS: prefers-reduced-motion: reduce check");

    // ------------------------------------------------------------------
    // 5a: Editability & Valid Custom Image + Map URL Override
    // ------------------------------------------------------------------
    server.setVirtualInvitationData(buildCustomInvitationData());
    telemetry.reset();
    await navigateAndWait(chrome.pageConn, `${server.baseUrl}/`);

    // Scroll sections into view so lazy-loaded images trigger load
    const customCheck = await chrome.pageConn.evaluate(`(async () => {
      for (const id of ["engagement", "birthday", "details", "closing"]) {
        document.getElementById(id)?.scrollIntoView({ behavior: "instant", block: "start" });
        await new Promise((r) => setTimeout(r, 80));
      }
      await new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r)));

      const imgs = Array.from(document.querySelectorAll("img"));
      const loadedImgs = imgs.filter((img) => img.complete && img.naturalWidth > 0);
      const mapLinks = Array.from(document.querySelectorAll('a[href^="https://maps.example.com/"]'));

      return {
        bodyText: document.body.innerText,
        imgCount: imgs.length,
        loadedImgCount: loadedImgs.length,
        mapLinkCount: mapLinks.length,
      };
    })()`);

    assertCleanTelemetry(telemetry.snapshot(), "editability-valid-override");
    for (const expectedText of [
      "Ananya Sharma & Rohan Mehta",
      "Baby Kiara",
      "Sunday, 14 December 2026",
      "The Roseate Pavilion",
      "With Love, The Sharma Family",
    ]) {
      assert(
        customCheck.bodyText.includes(expectedText),
        `[editability] Expected overridden text "${expectedText}" in rendered DOM`
      );
    }
    assert(
      customCheck.imgCount >= 2 && customCheck.loadedImgCount >= 2,
      `[editability] Expected >= 2 loaded custom images, got imgCount=${customCheck.imgCount}, loaded=${customCheck.loadedImgCount}`
    );
    assert(customCheck.mapLinkCount >= 1, "[editability] Expected valid https:// mapUrl link to be rendered");
    console.log("PASS: Editability, custom data:image/png photo, and https:// mapUrl override");

    // ------------------------------------------------------------------
    // 5b: Broken Photo Src Graceful Fallback
    // ------------------------------------------------------------------
    server.setVirtualInvitationData(
      buildCustomInvitationData({
        apply(data) {
          data.engagement.photos = [
            {
              id: "broken-eng",
              src: "./photos/nonexistent-test.jpg",
              alt: "Broken Portrait Fallback Label",
              caption: "Graceful placeholder fallback caption",
              aspectRatio: "4:3",
            },
          ];
          data.birthday.photos = [];
        },
      })
    );
    telemetry.reset();
    await navigateAndWait(chrome.pageConn, `${server.baseUrl}/`);
    await chrome.pageConn.evaluate(`(async () => {
      document.getElementById("engagement")?.scrollIntoView({ behavior: "instant", block: "center" });
      await new Promise((r) => setTimeout(r, 300));
    })()`);

    const brokenPhotoCheck = await chrome.pageConn.evaluate(`(() => {
      const eng = document.getElementById("engagement");
      const visibleBrokenImg = Array.from(eng?.querySelectorAll("img") || []).filter((img) => {
        const style = getComputedStyle(img);
        return style.display !== "none" && style.visibility !== "hidden" && img.naturalWidth === 0;
      });
      return {
        visibleBrokenImgCount: visibleBrokenImg.length,
        engagementText: eng?.innerText || "",
      };
    })()`);

    assertCleanTelemetry(telemetry.snapshot(), "broken-photo-fallback", "nonexistent-test.jpg");
    assert.equal(
      brokenPhotoCheck.visibleBrokenImgCount,
      0,
      "[broken-photo] Broken <img> must be hidden or removed on error"
    );
    assert(
      brokenPhotoCheck.engagementText.includes("Graceful placeholder fallback caption") ||
        brokenPhotoCheck.engagementText.includes("Broken Portrait Fallback Label"),
      "[broken-photo] Expected placeholder frame text/caption after image error fallback"
    );
    console.log("PASS: Broken photo.src graceful fallback without uncaught exceptions");

    // ------------------------------------------------------------------
    // 5c: Unsafe URLs & Null Optional Arrays Defensive Guard
    // ------------------------------------------------------------------
    server.setVirtualInvitationData(
      buildCustomInvitationData({
        apply(data) {
          data.engagement.venue.mapUrl = "javascript:alert(1)";
          data.birthday.venue.mapUrl = "data:text/html,<script>alert(1)</script>";
          data.sharedDetails.venueOverview.mapUrl = "  javascript:void(0) ";
          data.engagement.photos = [
            {
              id: "unsafe-js",
              src: "javascript:alert(1)",
              alt: "Unsafe JS",
              caption: "Fallback for unsafe js",
              aspectRatio: "4:3",
            },
            {
              id: "unsafe-html",
              src: "data:text/html,<script>alert(1)</script>",
              alt: "Unsafe HTML",
              caption: "Fallback for unsafe html",
              aspectRatio: "4:3",
            },
            {
              id: "unsafe-svg",
              src: "data:image/svg+xml,<svg onload=alert(1)></svg>",
              alt: "Unsafe SVG",
              caption: "Fallback for unsafe svg",
              aspectRatio: "4:3",
            },
          ];
          data.engagement.schedule = null;
          data.birthday.milestones = null;
          data.birthday.activities = null;
          data.birthday.photos = null;
          data.sharedDetails.timeline = null;
          data.sharedDetails.practicalNotes = null;
        },
      })
    );
    telemetry.reset();
    await navigateAndWait(chrome.pageConn, `${server.baseUrl}/`);
    assertCleanTelemetry(telemetry.snapshot(), "unsafe-urls-and-null-arrays");

    const sanitizationCheck = await chrome.pageConn.evaluate(`(() => {
      const unsafeHrefs = Array.from(document.querySelectorAll("a[href]"))
        .map((a) => (a.getAttribute("href") || "").trim().toLowerCase())
        .filter((href) => href.startsWith("javascript:") || href.startsWith("vbscript:") || href.startsWith("data:"));

      const unsafeImgSrcs = Array.from(document.querySelectorAll("img[src]"))
        .map((img) => (img.getAttribute("src") || "").trim().toLowerCase())
        .filter(
          (src) =>
            src.startsWith("javascript:") ||
            src.startsWith("vbscript:") ||
            src.startsWith("data:text/html") ||
            src.startsWith("data:image/svg+xml")
        );

      const sectionHeights = ["hero", "engagement", "birthday", "details", "closing"].map((id) => ({
        id,
        height: document.getElementById(id)?.getBoundingClientRect().height || 0,
      }));

      return { unsafeHrefs, unsafeImgSrcs, sectionHeights };
    })()`);

    assert.equal(
      sanitizationCheck.unsafeHrefs.length,
      0,
      `[sanitization] Unsafe href values must not be mounted: ${JSON.stringify(sanitizationCheck.unsafeHrefs)}`
    );
    assert.equal(
      sanitizationCheck.unsafeImgSrcs.length,
      0,
      `[sanitization] Unsafe img src values must not be mounted: ${JSON.stringify(sanitizationCheck.unsafeImgSrcs)}`
    );
    for (const sec of sanitizationCheck.sectionHeights) {
      assert(sec.height > 0, `[sanitization] Section #${sec.id} collapsed when optional arrays were null`);
    }
    console.log("PASS: Unsafe URL sanitization & null optional array defensive guards");

    // ------------------------------------------------------------------
    // 5d: Malformed / Undefined window.INVITATION_DATA Fallback Notice
    // ------------------------------------------------------------------
    server.setVirtualInvitationData("window.INVITATION_DATA = undefined;\n");
    telemetry.reset();
    await setViewport(chrome.pageConn, { width: 375, height: 812, deviceScaleFactor: 2, mobile: true });
    await navigateAndWait(chrome.pageConn, `${server.baseUrl}/`);
    assertCleanTelemetry(telemetry.snapshot(), "undefined-invitation-data");

    const fallbackCheck = await chrome.pageConn.evaluate(`(() => {
      const notice = document.getElementById("data-fallback-notice");
      const hero = document.getElementById("hero");
      return {
        noticeExists: Boolean(notice),
        noticeVisible: Boolean(notice && !notice.hidden && getComputedStyle(notice).display !== "none"),
        noticeText: notice ? (notice.textContent || "").trim() : "",
        heroHeight: hero ? hero.getBoundingClientRect().height : 0,
      };
    })()`);
    assert(fallbackCheck.noticeExists && fallbackCheck.noticeVisible, "[undefined-data] Expected visible #data-fallback-notice");
    assert(fallbackCheck.noticeText.length > 0, "[undefined-data] Expected non-empty fallback notice text");
    assert(fallbackCheck.heroHeight > 0, "[undefined-data] Expected page sections to remain visible");
    console.log("PASS: Undefined window.INVITATION_DATA inline fallback check");

    // ------------------------------------------------------------------
    // 5e: Long Unbroken Strings & HTML Special Character XSS Stress Check
    // ------------------------------------------------------------------
    const xssPayload = `<script>alert(1)</script><img src=x onerror=alert(1)> & < > " '`;
    const longToken = "SupercalifragilisticexpialidociousCelebrationEstateVenueHallAtGrandPavilion";
    server.setVirtualInvitationData(
      buildCustomInvitationData({
        apply(data) {
          data.meta.navTitle = `LongFamilyTitle ${longToken}`;
          data.meta.heroHeadline = `Headline ${xssPayload} ${longToken}`;
          data.meta.sharedCitySummary = `${longToken} ${xssPayload}`;
          data.engagement.coupleNames = `AnanyaLongName & RohanLongName ${longToken}`;
          data.engagement.venue.name = longToken;
          data.engagement.venue.address = `https://very-long-unbroken-venue-map-domain.example.com/path/${longToken}`;
          data.birthday.babyName = `Baby ${longToken} ${xssPayload}`;
          data.sharedDetails.venueOverview.name = longToken;
          data.sharedDetails.venueOverview.address = `https://very-long-unbroken-venue-map-domain.example.com/path/${longToken}`;
          data.closing.hostsSignature = `Family ${longToken} ${xssPayload}`;
        },
      })
    );

    let dialogFired = false;
    const offDialog = chrome.pageConn.on("Page.javascriptDialogOpening", async () => {
      dialogFired = true;
      try {
        await chrome.pageConn.send("Page.handleJavaScriptDialog", { accept: false });
      } catch {}
    });

    try {
      for (const vp of [
        { name: "stress-mobile-375x812", width: 375, height: 812, mobile: true },
        { name: "stress-desktop-1440x900", width: 1440, height: 900, mobile: false },
      ]) {
        telemetry.reset();
        await setViewport(chrome.pageConn, { width: vp.width, height: vp.height, deviceScaleFactor: 2, mobile: vp.mobile });
        await navigateAndWait(chrome.pageConn, `${server.baseUrl}/`);
        assertCleanTelemetry(telemetry.snapshot(), vp.name);

        const stressResult = await chrome.pageConn.evaluate(`(() => {
          const clientWidth = document.documentElement.clientWidth;
          const scrollWidth = document.documentElement.scrollWidth;
          const bodyScrollWidth = document.body.scrollWidth;
          const h1Text = document.getElementById("hero-headline")?.textContent || "";
          const injectedScripts = document.querySelectorAll("header script, main script").length;

          const clippedEls = [];
          for (const el of document.querySelectorAll(
            "header, .brand-mark, .brand-title, .hero-banner, .hero-headline, .theme-card, .meta-card, .meta-value, .meta-subvalue, .details-card, .venue-overview-card, .venue-overview-name, .venue-overview-address, .closing-card, .closing-signature"
          )) {
            const style = getComputedStyle(el);
            if (style.display === "none" || style.visibility === "hidden" || el.hidden) continue;
            const r = el.getBoundingClientRect();
            if (r.width === 0 && r.height === 0) continue;
            if (r.left < -1 || r.right > clientWidth + 1 || el.scrollWidth > el.clientWidth + 2) {
              clippedEls.push({
                cls: el.className || el.tagName,
                left: Math.round(r.left),
                right: Math.round(r.right),
                elScrollWidth: el.scrollWidth,
                elClientWidth: el.clientWidth,
                clientWidth,
              });
            }
          }
          return {
            clientWidth,
            scrollWidth,
            bodyScrollWidth,
            hasLiteralXss: h1Text.includes("<script>alert(1)</script>"),
            injectedScripts,
            clippedEls,
          };
        })()`);

        assert(!dialogFired, `[${vp.name}] XSS payload triggered a JavaScript dialog`);
        assert.equal(stressResult.injectedScripts, 0, `[${vp.name}] Unexpected <script> tag injected into DOM`);
        assert(stressResult.hasLiteralXss, `[${vp.name}] Special HTML characters must render literally via textContent`);
        assert(
          stressResult.scrollWidth <= stressResult.clientWidth && stressResult.bodyScrollWidth <= stressResult.clientWidth,
          `[${vp.name}] Horizontal overflow under long/unbroken strings`
        );
        assert.equal(
          stressResult.clippedEls.length,
          0,
          `[${vp.name}] Long unbroken strings overflow/clip containers: ${JSON.stringify(stressResult.clippedEls.slice(0, 6))}`
        );
      }
      console.log("PASS: Long unbroken strings & XSS literal rendering checks");
    } finally {
      offDialog();
    }

    // ------------------------------------------------------------------
    // 5f: Extra Breakpoints, file:// Direct Opening & Keyboard Focus
    // ------------------------------------------------------------------
    server.setVirtualInvitationData(null);
    for (const bp of [
      { name: "mobile-320x568", width: 320, height: 568, mobile: true },
      { name: "mobile-390x844", width: 390, height: 844, mobile: true },
      { name: "landscape-667x375", width: 667, height: 375, mobile: true },
      { name: "tablet-768x1024", width: 768, height: 1024, mobile: false },
      { name: "desktop-1440x900", width: 1440, height: 900, mobile: false },
    ]) {
      telemetry.reset();
      await setViewport(chrome.pageConn, { width: bp.width, height: bp.height, deviceScaleFactor: 2, mobile: bp.mobile });
      await navigateAndWait(chrome.pageConn, `${server.baseUrl}/`);
      assertCleanTelemetry(telemetry.snapshot(), bp.name);
      await runLayoutAndAccessibilityChecks(chrome.pageConn, bp.name, bp.width, bp.height);
    }
    console.log("PASS: Extra responsive breakpoints (320x568, 390x844, 667x375, 768x1024, 1440x900)");

    // Direct file:// loading check
    const fileUrl = `file://${path.join(ROOT_DIR, "index.html")}`;
    telemetry.reset();
    await setViewport(chrome.pageConn, { width: 375, height: 812, deviceScaleFactor: 2, mobile: true });
    await navigateAndWait(chrome.pageConn, fileUrl);
    assertCleanTelemetry(telemetry.snapshot(), "file-protocol-375x812");
    await runLayoutAndAccessibilityChecks(chrome.pageConn, "file-protocol-375x812", 375, 812);
    console.log("PASS: Direct file:// opening check (zero console/network errors, full hydration)");

    // Keyboard Tab traversal & :focus-visible outline check
    telemetry.reset();
    await setViewport(chrome.pageConn, { width: 1280, height: 800, deviceScaleFactor: 2, mobile: false });
    await navigateAndWait(chrome.pageConn, `${server.baseUrl}/`);
    for (let i = 0; i < 8; i++) {
      await chrome.pageConn.send("Input.dispatchKeyEvent", {
        type: "keyDown",
        key: "Tab",
        code: "Tab",
        windowsVirtualKeyCode: 9,
        nativeVirtualKeyCode: 9,
      });
      await chrome.pageConn.send("Input.dispatchKeyEvent", {
        type: "keyUp",
        key: "Tab",
        code: "Tab",
        windowsVirtualKeyCode: 9,
        nativeVirtualKeyCode: 9,
      });
      await sleep(25);
      const focusState = await chrome.pageConn.evaluate(`(() => {
        const el = document.activeElement;
        if (!el || el === document.body) return { isBody: true };
        const style = getComputedStyle(el);
        return {
          isBody: false,
          tag: el.tagName,
          matchesFocusVisible: el.matches(":focus-visible"),
          outlineStyle: style.outlineStyle,
          outlineWidth: parseFloat(style.outlineWidth) || 0,
        };
      })()`);
      if (!focusState.isBody) {
        assert(
          focusState.matchesFocusVisible && focusState.outlineStyle !== "none" && focusState.outlineWidth >= 2,
          `[keyboard-focus] Interactive element <${focusState.tag}> missing visible :focus-visible outline: ${JSON.stringify(focusState)}`
        );
      }
    }
    console.log("PASS: Keyboard Tab traversal & :focus-visible outline check");

    // ------------------------------------------------------------------
    // 6: Capture Screenshots of Default Site
    // ------------------------------------------------------------------
    server.setVirtualInvitationData(null);
    telemetry.reset();
    await captureScreenshots(chrome.pageConn, outDir, server.baseUrl);
    assertCleanTelemetry(telemetry.snapshot(), "screenshot-capture");
    console.log(`PASS: Captured screenshots in ${outDir}`);
  } finally {
    if (chrome) await chrome.cleanup();
    if (server) await server.close();
    if (internalOutDir) {
      await rm(internalOutDir, { recursive: true, force: true });
    }
  }
}

main().catch((err) => {
  console.error("VERIFICATION FAILED:", err?.stack || err);
  process.exitCode = 1;
});
