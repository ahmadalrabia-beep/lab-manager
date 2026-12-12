const fs = require('fs');
const path = require('path');
const os = require('os');

const SEATING_FILE = path.join(os.homedir(), 'dar-alhikma-seating-map.json');
const HEALTH_FILE = path.join(os.homedir(), 'dar-alhikma-device-health.json');

if (!fs.existsSync(SEATING_FILE)) fs.writeFileSync(SEATING_FILE, '{}', 'utf8');
if (!fs.existsSync(HEALTH_FILE)) fs.writeFileSync(HEALTH_FILE, '{}', 'utf8');

function getSeatingMap() {
  try { return JSON.parse(fs.readFileSync(SEATING_FILE, 'utf8')); } catch (e) { return {}; }
}

function saveSeatingPosition(deviceId, x, y) {
  const map = getSeatingMap();
  map[deviceId] = { x, y };
  fs.writeFileSync(SEATING_FILE, JSON.stringify(map, null, 2), 'utf8');
  return map;
}

function updateDeviceHealth(pcName, labName, status) {
  try {
    const health = JSON.parse(fs.readFileSync(HEALTH_FILE, 'utf8'));
    const key = `${labName}_${pcName}`;
    health[key] = { pcName, labName, status, lastSeen: new Date().toLocaleString('ar-SA') };
    fs.writeFileSync(HEALTH_FILE, JSON.stringify(health, null, 2), 'utf8');
  } catch (e) {}
}

function getDeviceHealth() {
  try { return Object.values(JSON.parse(fs.readFileSync(HEALTH_FILE, 'utf8'))); } catch (e) { return []; }
}

module.exports = { getSeatingMap, saveSeatingPosition, updateDeviceHealth, getDeviceHealth };
