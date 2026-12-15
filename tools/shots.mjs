// LANTERN ROW screenshot tool (Node 22+, standard library only).
//
// Serves game/ on an ephemeral localhost port, drives a headless Chrome/Chromium
// over the DevTools protocol, loads each ?shot= mode listed in shots.json at a
// 1280x800 viewport, waits for window.__shotReady, and writes real JPEG renders
// into screenshots/. Quality steps down until each file is under 200 KiB
// (the hard cap is 256 KiB). Stale images not listed in shots.json are removed.
//
// Usage: node tools/shots.mjs            (CHROME_BIN=/path/to/chrome to override)

import { spawn } from 'node:child_process';
import { existsSync, mkdirSync, mkdtempSync, readdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { createServer } from 'node:http';
import { tmpdir } from 'node:os';
import { extname, join, normalize, resolve, sep } from 'node:path';
import { fileURLToPath } from 'node:url';

const repo = resolve(fileURLToPath(new URL('..', import.meta.url)));
const gameDir = join(repo, 'game');
const shotsDir = join(repo, 'screenshots');
const WIDTH = 1280;
const HEIGHT = 800;
const TARGET_BYTES = 200 * 1024;
const HARD_BYTES = 256 * 1024;
const QUALITIES = [88, 80, 72, 64, 56, 48];

const MIME = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.mjs': 'text/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.svg': 'image/svg+xml',
};

function findChrome() {
  const candidates = [];
  if (process.env.CHROME_BIN) candidates.push(process.env.CHROME_BIN);
  // Playwright browser cache first: a plain Chromium, known to run headless.
  const cache = join(process.env.HOME ?? '', '.cache', 'ms-playwright');
  if (existsSync(cache)) {
    for (const entry of readdirSync(cache).sort().reverse()) {
      candidates.push(join(cache, entry, 'chrome-linux64', 'chrome'));
      candidates.push(join(cache, entry, 'chrome-linux', 'chrome'));
      candidates.push(join(cache, entry, 'chrome-headless-shell-linux64', 'chrome-headless-shell'));
    }
  }
  candidates.push(
    '/usr/bin/google-chrome',
    '/usr/bin/google-chrome-stable',
    '/usr/bin/chromium',
    '/usr/bin/chromium-browser',
  );
  const found = candidates.find((p) => p && existsSync(p));
  if (!found) throw new Error('No Chrome/Chromium found; set CHROME_BIN to its path.');
  return found;
}

function serveGame() {
  const server = createServer((req, res) => {
    const urlPath = decodeURIComponent(new URL(req.url, 'http://localhost').pathname);
    const rel = urlPath === '/' ? 'index.html' : urlPath.replace(/^\/+/, '');
    const file = normalize(join(gameDir, rel));
    if (!file.startsWith(gameDir + sep) && file !== gameDir) {
      res.writeHead(403).end('forbidden');
      return;
    }
    try {
      const body = readFileSync(file);
      res.writeHead(200, { 'content-type': MIME[extname(file)] ?? 'application/octet-stream' });
      res.end(body);
    } catch {
      res.writeHead(404).end('not found');
    }
  });
  return new Promise((resolvePromise) => {
    server.listen(0, '127.0.0.1', () => resolvePromise(server));
  });
}

// Minimal CDP client over the global WebSocket (Node 22+).
class Cdp {
  constructor(ws) {
    this.ws = ws;
    this.nextId = 1;
    this.pending = new Map();
    this.listeners = new Map();
    ws.addEventListener('message', (event) => {
      const msg = JSON.parse(event.data);
      if (msg.id !== undefined && this.pending.has(msg.id)) {
        const { resolve: ok, reject: fail } = this.pending.get(msg.id);
        this.pending.delete(msg.id);
        if (msg.error) fail(new Error(`CDP error: ${JSON.stringify(msg.error)}`));
        else ok(msg.result);
      } else if (msg.method && this.listeners.has(msg.method)) {
        for (const fn of this.listeners.get(msg.method)) fn(msg.params);
      }
    });
  }

  send(method, params = {}) {
    const id = this.nextId++;
    return new Promise((resolvePromise, rejectPromise) => {
      this.pending.set(id, { resolve: resolvePromise, reject: rejectPromise });
      this.ws.send(JSON.stringify({ id, method, params }));
    });
  }

  once(method) {
    return new Promise((resolvePromise) => {
      const fn = (params) => {
        const list = this.listeners.get(method) ?? [];
        this.listeners.set(method, list.filter((f) => f !== fn));
        resolvePromise(params);
      };
      const list = this.listeners.get(method) ?? [];
      list.push(fn);
      this.listeners.set(method, list);
    });
  }

  on(method, fn) {
    const list = this.listeners.get(method) ?? [];
    list.push(fn);
    this.listeners.set(method, list);
  }
}

async function connectChrome(chromeBin) {
  const profile = mkdtempSync(join(tmpdir(), 'lantern-shots-'));
  const proc = spawn(chromeBin, [
    '--headless=new',
    '--disable-gpu',
    '--no-sandbox',
    '--hide-scrollbars',
    '--force-device-scale-factor=1',
    `--window-size=${WIDTH},${HEIGHT}`,
    '--remote-debugging-port=0',
    `--user-data-dir=${profile}`,
    'about:blank',
  ], { stdio: ['ignore', 'ignore', 'pipe'] });
  let stderr = '';
  proc.stderr.on('data', (chunk) => { stderr += chunk; });

  // Chrome writes the chosen debugging port into DevToolsActivePort.
  const portFile = join(profile, 'DevToolsActivePort');
  let port = null;
  for (let i = 0; i < 100 && port === null; i++) {
    if (existsSync(portFile)) {
      port = Number(readFileSync(portFile, 'utf8').split('\n')[0]);
    } else {
      await new Promise((r) => setTimeout(r, 100));
    }
  }
  if (!port) throw new Error(`Chrome did not open a debugging port. stderr: ${stderr.slice(-500)}`);

  const targets = await (await fetch(`http://127.0.0.1:${port}/json/list`)).json();
  const page = targets.find((t) => t.type === 'page');
  if (!page) throw new Error('Chrome exposed no page target.');
  const ws = new WebSocket(page.webSocketDebuggerUrl);
  await new Promise((resolvePromise, rejectPromise) => {
    ws.addEventListener('open', resolvePromise, { once: true });
    ws.addEventListener('error', rejectPromise, { once: true });
  });
  return { proc, profile, cdp: new Cdp(ws) };
}

// Width/height from a JPEG Start-Of-Frame segment; null if not a JPEG.
function jpegSize(buf) {
  if (buf.length < 4 || buf[0] !== 0xff || buf[1] !== 0xd8) return null;
  let offset = 2;
  while (offset + 9 < buf.length) {
    if (buf[offset] !== 0xff) return null;
    const marker = buf[offset + 1];
    const length = buf.readUInt16BE(offset + 2);
    if (marker >= 0xc0 && marker <= 0xcf && marker !== 0xc4 && marker !== 0xc8 && marker !== 0xcc) {
      return { height: buf.readUInt16BE(offset + 5), width: buf.readUInt16BE(offset + 7) };
    }
    offset += 2 + length;
  }
  return null;
}

async function main() {
  const shots = JSON.parse(readFileSync(join(repo, 'shots.json'), 'utf8'));
  mkdirSync(shotsDir, { recursive: true });

  const server = await serveGame();
  const base = `http://127.0.0.1:${server.address().port}/`;
  const chromeBin = findChrome();
  console.log(`chrome: ${chromeBin}`);
  console.log(`serving game/ at ${base}`);
  const { proc, profile, cdp } = await connectChrome(chromeBin);

  const consoleErrors = [];
  cdp.on('Runtime.consoleAPICalled', (params) => {
    if (params.type === 'error') {
      consoleErrors.push(params.args.map((a) => a.value ?? a.description ?? '').join(' '));
    }
  });
  cdp.on('Runtime.exceptionThrown', (params) => {
    consoleErrors.push(params.exceptionDetails?.text ?? 'uncaught exception');
  });

  let failed = false;
  try {
    await cdp.send('Page.enable');
    await cdp.send('Runtime.enable');
    await cdp.send('Emulation.setDeviceMetricsOverride', {
      width: WIDTH, height: HEIGHT, deviceScaleFactor: 1, mobile: false,
    });

    for (const shot of shots) {
      const loaded = cdp.once('Page.loadEventFired');
      await cdp.send('Page.navigate', { url: base + 'index.html' + shot.query });
      await loaded;

      // Wait for the game's deterministic shot state, then two painted frames.
      let ready = false;
      for (let i = 0; i < 100 && !ready; i++) {
        const res = await cdp.send('Runtime.evaluate', {
          expression: 'window.__shotReady === true',
          returnByValue: true,
        });
        ready = res.result.value === true;
        if (!ready) await new Promise((r) => setTimeout(r, 100));
      }
      if (!ready) throw new Error(`${shot.name}: window.__shotReady never became true`);
      await cdp.send('Runtime.evaluate', {
        expression: 'new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r)))',
        awaitPromise: true,
      });
      await new Promise((r) => setTimeout(r, 250));

      let chosen = null;
      for (const quality of QUALITIES) {
        const res = await cdp.send('Page.captureScreenshot', {
          format: 'jpeg', quality, captureBeyondViewport: false,
        });
        const buf = Buffer.from(res.data, 'base64');
        chosen = { buf, quality };
        if (buf.length < TARGET_BYTES) break;
      }
      const size = jpegSize(chosen.buf);
      writeFileSync(join(shotsDir, shot.name), chosen.buf);
      const okDims = size && size.width === WIDTH && size.height === HEIGHT;
      const okBytes = chosen.buf.length <= HARD_BYTES;
      console.log(
        `${shot.name}: ${size ? `${size.width}x${size.height}` : 'not a JPEG'} `
        + `${chosen.buf.length} bytes (q${chosen.quality})`
        + `${chosen.buf.length < TARGET_BYTES ? '' : ' OVER 200KiB target'}`
        + `${okDims && okBytes ? '' : ' FAILED CHECKS'}`,
      );
      if (!okDims || !okBytes) failed = true;
    }

    // Drop starter/stale images that shots.json no longer lists.
    const keep = new Set(shots.map((s) => s.name));
    for (const name of readdirSync(shotsDir)) {
      if (/\.(jpe?g|png)$/i.test(name) && !keep.has(name)) {
        rmSync(join(shotsDir, name));
        console.log(`removed stale ${name}`);
      }
    }
  } finally {
    proc.kill('SIGTERM');
    server.close();
    rmSync(profile, { recursive: true, force: true });
  }

  if (consoleErrors.length > 0) {
    console.error(`console errors (${consoleErrors.length}):`);
    for (const line of consoleErrors) console.error(`  ${line}`);
    failed = true;
  } else {
    console.log('console errors: 0');
  }
  if (failed) process.exitCode = 1;
}

await main();
