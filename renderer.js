let hashrateChart;

document.addEventListener('DOMContentLoaded', async () => {
  // Load settings
  const settings = await window.api.getSettings();
  document.getElementById('autoStart').checked = settings.autoStart;
  document.getElementById('idleTimeout').value = settings.idleTimeout;
  document.getElementById('maxTemp').value = settings.maxTemp;

  // Setup Chart
  const ctx = document.getElementById('hashrateChart').getContext('2d');
  hashrateChart = new Chart(ctx, {
    type: 'line',
    data: {
      labels: [],
      datasets: [{
        label: 'Hashrate (H/s)',
        data: [],
        borderColor: '#4bc0c0',
        backgroundColor: 'rgba(75, 192, 192, 0.2)',
        fill: true,
        tension: 0.4
      }]
    },
    options: {
      responsive: true,
      maintainAspectRatio: false,
      scales: {
        x: { display: false },
        y: { beginAtZero: true }
      },
      animation: false
    }
  });

  setupListeners();
});

function saveSettings() {
  const settings = {
    autoStart: document.getElementById('autoStart').checked,
    idleTimeout: parseInt(document.getElementById('idleTimeout').value) || 2,
    maxTemp: parseInt(document.getElementById('maxTemp').value) || 85
  };
  window.api.saveSettings(settings);
  alert('Settings saved!');
}

function start() { window.api.start(); }
function stop() { window.api.stop(); }
function quitApp() { window.api.quitApp(); }

function setupListeners() {
  window.api.onLog((data) => {
    const log = document.getElementById('log');
    log.textContent += data;
    log.scrollTop = log.scrollHeight;
  });

  window.api.onMinerStatus((isMining) => {
    document.getElementById('status').textContent = isMining ? 'MINING (Active)' : 'STOPPED';
    document.getElementById('status').style.color = isMining ? '#4CAF50' : '#f44336';
  });

  window.api.onHashrateStats((stats) => {
    document.getElementById('currentHashrate').textContent = stats.current + ' H/s';
    document.getElementById('avgHashrate').textContent = stats.avg + ' H/s';

    // Update chart
    const now = new Date().toLocaleTimeString();
    hashrateChart.data.labels.push(now);
    hashrateChart.data.datasets[0].data.push(parseFloat(stats.current));
    
    if (hashrateChart.data.labels.length > 50) { // Keep last 50 points
      hashrateChart.data.labels.shift();
      hashrateChart.data.datasets[0].data.shift();
    }
    hashrateChart.update();
  });

  window.api.onHardwareStats((stats) => {
    document.getElementById('cpuTemp').textContent = Math.round(stats.temp) + ' °C';
    document.getElementById('cpuUsage').textContent = Math.round(stats.usage) + ' %';
  });

  window.api.onEarningsStats((stats) => {
    document.getElementById('amtDue').textContent = stats.amtDue + ' XMR';
    document.getElementById('amtPaid').textContent = stats.amtPaid + ' XMR';
  });
}