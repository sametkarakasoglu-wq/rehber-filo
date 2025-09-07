// main.js (kök)
const { app, BrowserWindow, Menu, shell } = require('electron');
const path = require('path');

const isDev = !app.isPackaged;
const PORT = process.env.PORT || 3011;

function createWindow() {
  const win = new BrowserWindow({
    width: 1280,
    height: 800,
    backgroundColor: '#0b1220',
    show: false,
    webPreferences: {
      preload: path.join(__dirname, 'electron', 'preload.js'),
      contextIsolation: true,
      nodeIntegration: false,
      sandbox: false
    },
  });

  win.once('ready-to-show', () => win.show());

  if (isDev) {
    // Geliştirmede CRA server’ına bağlan
    const devURL = process.env.ELECTRON_START_URL || `http://localhost:${PORT}`;
    win.loadURL(devURL);
    win.webContents.openDevTools({ mode: 'detach' });
  } else {
    // Paketlenmişte build/index.html’i dosyadan yükle
    // __dirname -> app.asar içi, onun yanındaki /build klasörünü işaret eder
    const indexPath = path.join(__dirname, 'build', 'index.html');
    win.loadFile(indexPath).catch(err => {
      console.error('loadFile error:', err);
      // Hata olursa en azından hata görebilmek için devtools
      win.webContents.openDevTools({ mode: 'detach' });
    });
  }

  // Basit menü (F12 kısayolu için)
  const template = [{
    label: 'View',
    submenu: [
      { role: 'reload' },
      { role: 'toggledevtools' },
      { type: 'separator' },
      { role: 'togglefullscreen' },
      { label: 'Open User Data Folder', click: () => shell.openPath(app.getPath('userData')) }
    ]
  }];
  Menu.setApplicationMenu(Menu.buildFromTemplate(template));
}

app.whenReady().then(createWindow);

app.on('window-all-closed', () => {
  if (process.platform !== 'darwin') app.quit();
});

app.on('activate', () => {
  if (BrowserWindow.getAllWindows().length === 0) createWindow();
});
