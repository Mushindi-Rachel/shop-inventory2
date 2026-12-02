const { app, BrowserWindow } = require('electron');
const path = require('path');
const fs = require('fs');
const next = require('next');
const http = require('http');

let mainWindow;
const PORT = 3000;

// Point the DB and uploads at a writable, persistent folder
const userDataDir = app.getPath('userData');
const dataDir = path.join(userDataDir, 'data');
const uploadsDir = path.join(userDataDir, 'uploads');
fs.mkdirSync(dataDir, { recursive: true });
fs.mkdirSync(uploadsDir, { recursive: true });

// TEMP: mirror console output to a log file so server-side errors (which
// print to the main process's stdout, invisible when launched by double-click)
// are actually visible. Remove once things work.
const logPath = path.join(userDataDir, 'app.log');
const logStream = fs.createWriteStream(logPath, { flags: 'a' });
logStream.write(`\n--- App started ${new Date().toISOString()} ---\n`);
for (const method of ['log', 'error', 'warn']) {
    const original = console[method].bind(console);
    console[method] = (...args) => {
        original(...args);
        logStream.write(`[${method}] ${args.map(a => (a && a.stack) ? a.stack : String(a)).join(' ')}\n`);
    };
}
process.on('uncaughtException', (err) => console.error('uncaughtException:', err));
process.on('unhandledRejection', (err) => console.error('unhandledRejection:', err));

process.env.DB_PATH = path.join(dataDir, 'shop.db');
process.env.UPLOADS_PATH = uploadsDir;

async function startNextServer() {
    const nextApp = next({ dev: false, dir: path.join(__dirname, '..') });
    const handle = nextApp.getRequestHandler();
    await nextApp.prepare();
    const server = http.createServer((req, res) => handle(req, res));
    server.listen(PORT);
}

async function createWindow() {
    mainWindow = new BrowserWindow({
        width: 1200,
        height: 800,
        autoHideMenuBar: true,
        icon: path.join(__dirname, "icon.ico"),
    });

    // TEMP: auto-open DevTools for debugging. Remove this line once things work.
    mainWindow.webContents.openDevTools();

    mainWindow.loadURL(`http://localhost:${PORT}`);
}

app.whenReady().then(async () => {
    try {
        await startNextServer();
        await createWindow();
    } catch (err) {
        // Without this, a startup crash (e.g. a native module failing to load)
        // fails completely silently and the window never appears.
        console.error('Failed to start app:', err);
        const { dialog } = require('electron');
        dialog.showErrorBox('Startup Error', String(err && err.stack || err));
    }
});
app.on('window-all-closed', () => app.quit());