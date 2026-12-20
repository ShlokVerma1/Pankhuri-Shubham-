// Loads the invitation in headless Chrome and checks the essentials.
// Run with: npm test
import assert from "node:assert/strict";
import { spawn } from "node:child_process";
import { mkdtemp, rm } from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const CHROME = "/Applications/Google Chrome.app/Contents/MacOS/Google Chrome";
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

const profile = await mkdtemp(path.join(os.tmpdir(), "invite-test-"));
const port = 9400 + Math.floor(Math.random() * 400);
const chrome = spawn(CHROME, ["--headless=new", `--remote-debugging-port=${port}`, `--user-data-dir=${profile}`, "--allow-file-access-from-files", "about:blank"], { stdio: "ignore" });

let ws;
try {
  let targets;
  for (let i = 0; i < 50 && !targets; i++) {
    try { targets = await (await fetch(`http://127.0.0.1:${port}/json`)).json(); } catch { await sleep(200); }
  }
  ws = new WebSocket(targets.find((t) => t.type === "page").webSocketDebuggerUrl);
  await new Promise((r) => (ws.onopen = r));
  let id = 0;
  const pending = new Map();
  const errors = [];
  ws.onmessage = (e) => {
    const m = JSON.parse(e.data);
    if (m.id && pending.has(m.id)) { pending.get(m.id)(m); pending.delete(m.id); }
    if (m.method === "Runtime.exceptionThrown") errors.push(m.params.exceptionDetails.exception?.description);
  };
  const send = (method, params = {}) => new Promise((r) => { const i = ++id; pending.set(i, r); ws.send(JSON.stringify({ id: i, method, params })); });
  const evaluate = async (expression) => (await send("Runtime.evaluate", { expression, returnByValue: true })).result.result.value;

  await send("Runtime.enable");
  await send("Emulation.setDeviceMetricsOverride", { width: 400, height: 820, deviceScaleFactor: 1, mobile: true });
  await send("Page.navigate", { url: pathToFileURL(path.join(ROOT, "index.html")).href });
  await sleep(1200);

  const text = await evaluate("document.body.innerText");
  assert.deepEqual(errors, [], "no script errors");
  for (const s of ["Pankhuri & Shubham", "Vanya Verma", "23 January 2027", "Saturday", "The Grand Empire, Patna", "Bailey Rd", "Get directions"]) {
    assert.ok(text.includes(s), `page shows "${s}"`);
  }
  assert.ok(!/\b\d{1,2}:\d{2}\s*(AM|PM)\b/i.test(text), "no time stamps on the page");
  assert.equal(await evaluate("document.querySelectorAll('.pic').length"), 2, "one photo each");
  assert.ok(new Date(2027, 0, 23).getDay() === 6, "23 Jan 2027 is a Saturday");

  const handAt = async (f) => {
    await evaluate(`(()=>{const s=document.getElementById('story');scrollTo(0,s.offsetTop+(s.offsetHeight-innerHeight)*${f})})()`);
    await sleep(1500);
    return evaluate("(()=>{const a=document.getElementById('handL').getBoundingClientRect(),b=document.getElementById('handR').getBoundingClientRect();return {l:a.right,r:b.left,top:a.top}})()");
  };
  const start = await handAt(0);
  const meet = await handAt(0.4);
  const bless = await handAt(0.95);
  assert.ok(start.l < 0 && start.r > 400, "hands start off screen");
  assert.ok(meet.l > 150 && meet.r < 250, "hands meet in the middle");
  assert.ok(bless.top < meet.top, "hands rise to bless the baby");

  console.log("All checks passed.");
} finally {
  ws?.close();
  chrome.kill();
  await rm(profile, { recursive: true, force: true }).catch(() => {});
}
