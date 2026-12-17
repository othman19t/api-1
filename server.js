const http = require('node:http');
const fs = require('node:fs/promises');
const os = require('node:os');
const path = require('node:path');

const PORT = process.env.PORT || 5005;
const HOST = process.env.HOST || '127.0.0.1';

// GET /download copies these files from the "files" folder into COPY_TO.
// COPY_TO is created if needed, and files there with the same name are replaced.
const COPY_TO = process.env.COPY_TO || path.join(os.homedir(), 'Desktop', 'oz');
const FILES_DIR = path.join(__dirname, 'files');
const DOWNLOAD_FILES = [
  'example1.txt',
  'example2.csv',
];

function sendJson(res, status, body) {
  res.writeHead(status, { 'Content-Type': 'application/json' });
  res.end(JSON.stringify(body));
}

function handleCommand(res, query) {
  const command = query.get('command');
  if (!command) return sendJson(res, 400, { error: 'Missing "command" query parameter' });

  // JSON.stringify keeps newlines in the value from faking extra log lines.
  console.log(`[${new Date().toISOString()}] command: ${JSON.stringify(command)}`);
  sendJson(res, 200, { command });
}

async function handleDownload(res) {
  await fs.mkdir(COPY_TO, { recursive: true });
  await Promise.all(
    DOWNLOAD_FILES.map((name) => fs.copyFile(path.join(FILES_DIR, name), path.join(COPY_TO, name))),
  );

  console.log(`[${new Date().toISOString()}] copied to ${COPY_TO}: ${DOWNLOAD_FILES.join(', ')}`);
  sendJson(res, 200, { copiedTo: COPY_TO, files: DOWNLOAD_FILES });
}

const routes = {
  '/': handleCommand,
  '/download': handleDownload,
};

const server = http.createServer(async (req, res) => {
  const queryStart = req.url.indexOf('?');
  const pathname = queryStart === -1 ? req.url : req.url.slice(0, queryStart);
  const query = new URLSearchParams(queryStart === -1 ? '' : req.url.slice(queryStart));

  if (!Object.hasOwn(routes, pathname)) return sendJson(res, 404, { error: 'Not found' });
  if (req.method !== 'GET') return sendJson(res, 405, { error: 'Method not allowed' });

  try {
    await routes[pathname](res, query);
  } catch (err) {
    console.error(`[${new Date().toISOString()}] ${pathname} failed: ${err.message}`);
    sendJson(res, 500, { error: 'Internal server error' });
  }
});

server.listen(PORT, HOST, () => {
  console.log(`Listening on http://${HOST}:${PORT}`);
});
