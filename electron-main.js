const { app, BrowserWindow, Tray, Menu, nativeImage } = require('electron');
const path = require('path');

require('./server.js');

let mainWindow = null;
let tray = null;

function createWindow() {
  mainWindow = new BrowserWindow({
    width: 1280,
    height: 800,
    title: 'نظام إدارة المعامل ومراكز الاختبارات',
    webPreferences: {
      nodeIntegration: false,
      contextIsolation: true
    }
  });

  mainWindow.setMenuBarVisibility(false);
  mainWindow.loadURL('http://localhost:3000');

  mainWindow.on('close', (event) => {
    if (!app.isQuiting) {
      event.preventDefault();
      mainWindow.hide();
    }
    return false;
  });
}

app.whenReady().then(() => {
  createWindow();

  app.setLoginItemSettings({
    openAtLogin: true
  });

  const icon = nativeImage.createEmpty();
  tray = new Tray(icon);
  const contextMenu = Menu.buildFromTemplate([
    { label: 'فتح لوحة تحكم المعلم', click: () => mainWindow.show() },
    { label: 'إغلاق البرنامج نهائياً', click: () => { app.isQuiting = true; app.quit(); } }
  ]);
  tray.setToolTip('ChromeOS Lab Manager');
  tray.setContextMenu(contextMenu);
  tray.on('click', () => mainWindow.show());
});

app.on('window-all-closed', (e) => {
  e.preventDefault();
});
