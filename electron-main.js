const { app, BrowserWindow, Tray, Menu, nativeImage } = require('electron');
require('./server');

let mainWindow = null;
let tray = null;

async function getAppOfficialIcon() {
  try {
    const icon = await app.getFileIcon(process.execPath, { size: 'normal' });
    if (icon && !icon.isEmpty()) return icon;
  } catch (e) {}
  return nativeImage.createEmpty();
}

async function createWindowAndTray() {
  const officialIcon = await getAppOfficialIcon();

  mainWindow = new BrowserWindow({
    width: 1280,
    height: 820,
    icon: officialIcon,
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

  tray = new Tray(officialIcon);
  const contextMenu = Menu.buildFromTemplate([
    { label: '🏫 فتح لوحة إدارة المعامل', click: () => mainWindow.show() },
    { type: 'separator' },
    { label: '❌ إغلاق البرنامج نهائياً', click: () => { app.isQuiting = true; app.quit(); } }
  ]);
  tray.setToolTip('إدارة معامل الحاسب - ثانوية دار الحكمة');
  tray.setContextMenu(contextMenu);
  tray.on('double-click', () => mainWindow.show());
}

app.whenReady().then(createWindowAndTray);
