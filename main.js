const { app, BrowserWindow, Tray, Menu, ipcMain, powerMonitor, nativeImage } = require('electron');
const path = require('path');
const fs = require('fs');
const { spawn } = require('child_process');
const si = require('systeminformation');
const Store = require('electron-store');
const https = require('https');

const store = new Store({
  defaults: {
    autoStart: false,
    idleTimeout: 2, // minutes
    maxTemp: 85,
  }
});

let mainWindow;
let tray;
let minerProcess = null;
let isMining = false;
let hardwareMonitorInterval;
let miningStatsInterval;

function createWindow() {
  mainWindow = new BrowserWindow({
    width: 900,
    height: 700,
    webPreferences: {
      preload: path.join(__dirname, 'preload.js'),
      contextIsolation: true,
      nodeIntegration: false
    }
  });

  mainWindow.loadFile('index.html');
  mainWindow.on('close', (event) => {
    if (!app.isQuitting) {
      event.preventDefault();
      mainWindow.hide();
    }
  });

  // Make sure it gets completely destroyed on quit
  mainWindow.on('closed', () => {
    mainWindow = null;
  });
}

function startHardwareMonitor() {
  if (hardwareMonitorInterval) clearInterval(hardwareMonitorInterval);
  hardwareMonitorInterval = setInterval(async () => {
    try {
      const temp = await si.cpuTemperature();
      const load = await si.currentLoad();
      const stats = {
        temp: temp.main || 0,
        usage: load.currentLoad || 0
      };
      
      if (mainWindow) {
        mainWindow.webContents.send('hardware-stats', stats);
      }

      // Thermal protection
      const maxTemp = store.get('maxTemp');
      if (stats.temp > maxTemp && isMining) {
        console.warn(`Temperature exceeded ${maxTemp}°C. Stopping miner.`);
        mainWindow.webContents.send('log', `Thermal Protection: Temperature ${stats.temp}°C > ${maxTemp}°C. Stopping miner.\n`);
        stopMiner();
      }
    } catch (err) {
      console.error('Error fetching hardware info:', err);
    }
  }, 2000);
}

function fetchMoneroOceanStats() {
  // Check config for wallet
  const configPath = path.join(process.resourcesPath || __dirname, 'config.json');
  let wallet = null;
  try {
    const config = JSON.parse(fs.readFileSync(configPath, 'utf8'));
    wallet = config.pools && config.pools[0] && config.pools[0].user;
  } catch (err) {
    // try local if resources path fails
    try {
        const localConfig = JSON.parse(fs.readFileSync(path.join(__dirname, 'config.json'), 'utf8'));
        wallet = localConfig.pools[0].user;
    } catch (e) {}
  }

  if (!wallet) return;

  https.get(`https://api.moneroocean.stream/miner/${wallet}/stats`, (res) => {
    let data = '';
    res.on('data', chunk => data += chunk);
    res.on('end', () => {
      try {
        const stats = JSON.parse(data);
        if (mainWindow) {
          mainWindow.webContents.send('earnings-stats', {
            amtDue: (stats.amtDue / 1e12).toFixed(6), // convert piconero to XMR
            amtPaid: (stats.amtPaid / 1e12).toFixed(6)
          });
        }
      } catch (err) { }
    });
  }).on('error', (err) => console.log('MO API Error', err));
}

app.whenReady().then(() => {
  createWindow();

  try {
      let iconPath = path.join(__dirname, 'icon.ico');
      if (fs.existsSync(iconPath)) {
          tray = new Tray(iconPath);
      } else {
          // Generate a simple 16x16 icon in-memory if icon.ico doesn't exist
          const emptyIcon = nativeImage.createFromDataURL('data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAABAAAAAQCAYAAAAf8/9hAAAAIElEQVQ4T2NkYGD4z8DAwMgAQUZUg9EoGowGg8EAI4EFAABu2i/lX/FvAAAAAElFTkSuQmCC'); 
          tray = new Tray(emptyIcon);
      }
  } catch(e) {
      console.log('Error creating tray:', e);
  }

  if (tray) {
      const contextMenu = Menu.buildFromTemplate([
        { label: 'Quit', click: () => {
            app.isQuitting = true;
            if (mainWindow) mainWindow.destroy();
            app.quit();
          }
        }
      ]);

      tray.setToolTip('XMRig Miner');
      tray.setContextMenu(contextMenu);
      
      // Left click to show/hide the window
      tray.on('click', () => {
        if (mainWindow) {
            mainWindow.show();     
        }
      });
  }

  startHardwareMonitor();
  miningStatsInterval = setInterval(fetchMoneroOceanStats, 60000); // 1 minute
  fetchMoneroOceanStats();

  // Smart feature: Idle detection
  setInterval(() => {
    const idleTime = powerMonitor.getSystemIdleTime();
    const idleTimeoutSeconds = store.get('idleTimeout') * 60;
    
    if (store.get('autoStart') && idleTime >= idleTimeoutSeconds && !isMining) {
      startMiner();
      mainWindow.webContents.send('log', 'System idle detected. Auto-started mining.\n');
    } else if (store.get('autoStart') && idleTime < 5 && isMining) {
      stopMiner();
      mainWindow.webContents.send('log', 'System activity detected. Pausing mining.\n');
    }
  }, 5000);

  if (store.get('autoStart')) {
    startMiner();
  }
});

app.on('before-quit', () => {
  stopMiner();
});

// Start miner
function startMiner() {
  if (!minerProcess) {
    const exePath = path.join(app.isPackaged ? process.resourcesPath : __dirname, 'xmrig.exe');
    // Passing --api-worker-id to make stdout flush correctly and ensure we can parse
    minerProcess = spawn(exePath, [], { cwd: app.isPackaged ? process.resourcesPath : __dirname, windowsHide: true });
    isMining = true;
    
    if (mainWindow) mainWindow.webContents.send('miner-status', true);

    minerProcess.stdout.on('data', (data) => {
      const str = data.toString();
      if (mainWindow) mainWindow.webContents.send('log', str);
      
      // Basic Hashrate Parser for XMRig standard output: "speed 10s/60s/15m 120.5 125.0 123.4 H/s"
      const speedMatch = str.match(/speed 10s\/60s\/15m\s+([0-9.]+)\s+([0-9.]+)\s+([0-9.]+)\s+(H\/s)/i);
      if (speedMatch && mainWindow) {
        mainWindow.webContents.send('hashrate-stats', {
          current: speedMatch[1],
          avg: speedMatch[2]
        });
      }
    });

    minerProcess.stderr.on('data', (data) => {
      if (mainWindow) mainWindow.webContents.send('log', 'ERR: ' + data.toString());
    });

    minerProcess.on('close', () => {
      minerProcess = null;
      isMining = false;
      if (mainWindow) mainWindow.webContents.send('miner-status', false);
    });
  }
}

// Stop miner
function stopMiner() {
  if (minerProcess) {
    try {
        minerProcess.kill();
    } catch(e) {}
    minerProcess = null;
    isMining = false;
    if (mainWindow) mainWindow.webContents.send('miner-status', false);
  }
}

ipcMain.handle('start-miner', startMiner);
ipcMain.handle('stop-miner', stopMiner);

ipcMain.handle('get-settings', () => store.store);
ipcMain.handle('save-settings', (event, settings) => {
  store.set(settings);
});

// Full exit from GUI button
ipcMain.handle('quit-app', () => {
  app.isQuitting = true;
  if (mainWindow) mainWindow.destroy();
  app.quit();
});