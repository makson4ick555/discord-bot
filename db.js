const fs = require('fs');
const fsp = require('fs/promises');
const path = require('path');

const DATA_DIR = path.join(__dirname, 'data');
if (!fs.existsSync(DATA_DIR)) {
  fs.mkdirSync(DATA_DIR, { recursive: true });
}

const cache = new Map();
const timers = new Map();

function resolveFilePath(filename) {
  const name = path.basename(filename);
  const inData = path.join(DATA_DIR, name);
  const inRoot = path.join(__dirname, name);
  if (!fs.existsSync(inData) && fs.existsSync(inRoot)) {
    try {
      fs.copyFileSync(inRoot, inData);
    } catch {}
  }
  return inData;
}

function getJson(filename, fallback = {}) {
  const name = path.basename(filename);
  if (!cache.has(name)) {
    const filePath = resolveFilePath(name);
    if (!fs.existsSync(filePath)) {
      cache.set(name, structuredClone(fallback));
    } else {
      try {
        const parsed = JSON.parse(fs.readFileSync(filePath, 'utf8'));
        cache.set(name, parsed && typeof parsed === 'object' ? parsed : structuredClone(fallback));
      } catch {
        cache.set(name, structuredClone(fallback));
      }
    }
  }
  return cache.get(name);
}

function saveJson(filename, data) {
  const name = path.basename(filename);
  cache.set(name, data);

  if (timers.has(name)) clearTimeout(timers.get(name));
  timers.set(
    name,
    setTimeout(async () => {
      timers.delete(name);
      const filePath = resolveFilePath(name);
      await fsp.writeFile(filePath, JSON.stringify(data, null, 2), 'utf8').catch(console.error);
    }, 500)
  );
}

async function flushAll() {
  for (const [name, timer] of timers.entries()) {
    clearTimeout(timer);
    timers.delete(name);
    const filePath = resolveFilePath(name);
    await fsp.writeFile(filePath, JSON.stringify(cache.get(name), null, 2), 'utf8').catch(() => {});
  }
}

process.on('SIGINT', async () => {
  await flushAll();
  process.exit(0);
});
process.on('SIGTERM', async () => {
  await flushAll();
  process.exit(0);
});

module.exports = { getJson, saveJson, flushAll };
