const { app, BrowserWindow, Tray, Menu, nativeImage } = require('electron');
const path = require('path');
require('./server');

let mainWindow = null;
let tray = null;

// أيقونة زرقاء واضحة 16x16 بصيغة PNG مدمجة
const TRAY_ICON_DATA = 'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAABAAAAAQCAYAAAAf8/9hAAAAWklEQVR4nGNgGAWjgP6AgaEBxGYD4v9Q/B9dfQMQ/4diRiT1jED8H4r/I6uH8RmR1LOgqGdkZPwPxQxQ/B8X/48sPwpGAd0B+gU5FLej6x8Fo4B+gAEEAAAd6B4R2kE5+wAAAABJRU5ErkJggg==';

function createWindow() {
  const iconImg = nativeImage.createFromDataURL(TRAY_ICON_DATA);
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
  const iconImg = nativeImage.createFromDataURL(TRAY_ICON_DATA);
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
