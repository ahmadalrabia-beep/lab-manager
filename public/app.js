{
  "name": "chromeos-lab-manager",
  "version": "3.1.0",
  "description": "Classroom & Exam Center Management System for Dar Al-Hikma School",
  "main": "electron-main.js",
  "scripts": {
    "start": "electron .",
    "build": "electron-builder --win nsis --publish never"
  },
  "dependencies": {
    "adm-zip": "^0.5.10",
    "express": "^4.18.2",
    "ws": "^8.14.2"
  },
  "devDependencies": {
    "electron": "^28.1.0",
    "electron-builder": "^24.9.1"
  },
  "build": {
    "appId": "com.school.chromeos.labmanager",
    "productName": "ChromeOS Lab Manager",
    "asarUnpack": [
      "extension/**/*"
    ],
    "files": [
      "electron-main.js",
      "server.js",
      "storage-manager.js",
      "usb-network.js",
      "auth-verifier.js",
      "alamthal-sync.js",
      "public/**/*",
      "extension/**/*",
      "sample-roster.csv"
    ],
    "win": {
      "target": "nsis"
    },
    "nsis": {
      "oneClick": false,
      "allowToChangeInstallationDirectory": true,
      "createDesktopShortcut": true,
      "createStartMenuShortcut": true
    }
  }
}
