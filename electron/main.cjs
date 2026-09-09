const { app, BrowserWindow, dialog, shell } = require('electron');
const path = require('path');
const http = require('http');
const url = require('url');
const fs = require('fs');

let mainWindow = null;
const SERVER_PORT = process.env.API_BACKEND_PORT || 5000;
const SERVER_HOST = '127.0.0.1';
const SERVER_URL = `http://${SERVER_HOST}:${SERVER_PORT}`;

// Prevent multiple instances
const gotTheLock = app.requestSingleInstanceLock();
if (!gotTheLock) {
  app.quit();
} else {
  app.on('second-instance', () => {
    if (mainWindow) {
      if (mainWindow.isMinimized()) mainWindow.restore();
      mainWindow.focus();
    }
  });
}

async function startBackendServer() {
  const isPackaged = app.isPackaged;
  let serverScript = '';

  if (isPackaged) {
    const candidate1 = path.join(process.resourcesPath, 'app.asar.unpacked', 'backend', 'server.js');
    const candidate2 = path.join(__dirname, '..', 'backend', 'server.js');
    serverScript = fs.existsSync(candidate1) ? candidate1 : candidate2;
  } else {
    serverScript = path.join(__dirname, '..', 'backend', 'server.js');
  }

  console.log('[Electron Main] Starting Backend Server from:', serverScript);

  process.env.PORT = String(SERVER_PORT);
  process.env.API_BACKEND_PORT = String(SERVER_PORT);
  process.env.API_BACKEND_HOST = SERVER_HOST;
  process.env.NODE_ENV = isPackaged ? 'production' : 'development';

  // Import the backend server directly inside Electron's Node runtime
  const fileUrl = url.pathToFileURL(serverScript).href;
  await import(fileUrl);
  console.log('[Electron Main] Backend server started successfully!');

  // Verify server is accepting connections
  await new Promise((resolve) => {
    let attempts = 0;
    const interval = setInterval(() => {
      attempts++;
      const req = http.get(SERVER_URL, (res) => {
        clearInterval(interval);
        console.log('[Electron Main] Backend HTTP is responding (status ' + res.statusCode + ')');
        resolve();
      });
      req.on('error', () => {
        if (attempts >= 20) {
          clearInterval(interval);
          resolve(); // proceed anyway if server already initialized
        }
      });
      req.end();
    }, 200);
  });
}

function createWindow() {
  mainWindow = new BrowserWindow({
    width: 1360,
    height: 900,
    minWidth: 1024,
    minHeight: 700,
    title: 'ศูนย์ฝึกอบรมและพัฒนานักประกันภัย - IPTC AI Assistant',
    backgroundColor: '#0B0F19',
    autoHideMenuBar: true,
    show: false,
    webPreferences: {
      preload: path.join(__dirname, 'preload.cjs'),
      nodeIntegration: false,
      contextIsolation: true,
      webSecurity: true
    }
  });

  // Open external links in default OS browser
  mainWindow.webContents.setWindowOpenHandler(({ url }) => {
    if (url.startsWith('http:') || url.startsWith('https:')) {
      shell.openExternal(url);
    }
    return { action: 'deny' };
  });

  mainWindow.loadURL(SERVER_URL);

  mainWindow.once('ready-to-show', () => {
    mainWindow.show();
  });

  mainWindow.on('closed', () => {
    mainWindow = null;
  });
}

app.whenReady().then(async () => {
  try {
    await startBackendServer();
    createWindow();
  } catch (error) {
    console.error('[Electron Main] Failed to initialize application:', error);
    dialog.showErrorBox(
      'Initialization Error',
      `Failed to start local IPTC AI Server.\n\nDetails: ${error.message}`
    );
    app.quit();
  }

  app.on('activate', () => {
    if (BrowserWindow.getAllWindows().length === 0) {
      createWindow();
    }
  });
});

app.on('window-all-closed', () => {
  if (process.platform !== 'darwin') {
    app.quit();
  }
});
