const { app, BrowserWindow, Tray, Menu, nativeImage } = require('electron');
require('./server');

let mainWindow = null;
let tray = null;

function createSolidTrayIcon() {
  const size = 16;
  const buf = Buffer.alloc(size * size * 4);
  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      const idx = (y * size + x) * 4;
      const isBorder = x === 0 || y === 0 || x === size - 1 || y === size - 1;
      buf[idx] = isBorder ? 255 : 199;     // B
      buf[idx + 1] = isBorder ? 255 : 132; // G
      buf[idx + 2] = isBorder ? 255 : 2;   // R (#0284c7)
      buf[idx + 3] = 255;                  // Alpha (غير شفاف)
    }
  }
  return nativeImage.createFromBuffer(buf, { width: size, height: size });
}

function createWindow() {
  const iconImg = createSolidTrayIcon();
  mainWindow = new BrowserWindow({
    width: 1280,
    height: 820,
    icon: iconImg,
    title: 'إدارة معامل الحاسب - ثانوية دار الحكمة',
    autoHideMenuBar: true,
    webPreferences: { nodeIntegration: false, contextIsolation: true }
  });

  mainWindow.loadURL('http://127.0.0.1:3000');

  mainWindow.on('close', (event) => {
    if (!app.isQuiting) {
      event.preventDefault();
      mainWindow.hide();
    }
  });
}

function createTray() {
  const iconImg = createSolidTrayIcon();
  tray = new Tray(iconImg);
  const contextMenu = Menu.buildFromTemplate([
    { label: '🏫 فتح لوحة إدارة المعامل', click: () => mainWindow.show() },
    { type: 'separator' },
    { label: '❌ إغلاق البرنامج نهائياً', click: () => { app.isQuiting = true; app.quit(); } }
  ]);
  tray.setToolTip('إدارة معامل الحاسب - ثانوية دار الحكمة');
  tray.setContextMenu(contextMenu);
  tray.on('double-click', () => mainWindow.show());
}

app.whenReady().then(() => {
  createWindow();
  createTray();
});
