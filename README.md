# XMRig Electron GUI

A desktop GUI wrapper for the popular XMRig CPU miner, built with Electron and Node.js. This application provides a modern dashboard to monitor your mining hashrates, view hardware information, and easily configure your miner.

## Features

- **XMRig Integration**: Bundles standard XMRig binary.
- **Monitoring Dashboard**: Live hashrate charts and statistics.
- **Hardware Info**: Built-in system hardware insights.
- **Easy Configuration**: Edit settings visually or via the configuration file.

## Setup and Installation

### Prerequisites
- Node.js (v18 or higher recommended)
- Git

### Installing
1. Clone the repository:
   ```bash
   git clone <your-repository-url>
   cd <repository-directory>
   ```
2. Install Node.js dependencies:
   ```bash
   npm install
   ```
3. You need to supply your own `xmrig.exe` for the miner to run. Download it from the [official XMRig releases](https://github.com/xmrig/xmrig/releases) and place `xmrig.exe` in the root folder of this project.

## Configuration

Before mining, you **must** configure your pool and wallet address:
1. Open `config.json` in the root directory.
2. Under the `"pools"` array, carefully fill out your details:
   - `"url"`: Your pool address and port (e.g., `pool.supportxmr.com:3333`)
   - `"user"`: Your Monero wallet address to receive payouts.
   - `"pass"`: Worker name or password (often just `x` or your computer name).

## Usage

To run the application in development mode:
```bash
npm start
```

## Building for Release (.exe)

You can easily package this application into a Windows `.exe` installer.

1. Ensure `xmrig.exe`, `WinRing0x64.sys`, and your customized `config.json` are in the project folder.
2. Run the build command:
   ```bash
   npm run build
   ```
3. Wait for `electron-builder` to finish. You will find the generated `.exe` setup file in the `dist/` directory.

## Contributing

Pull requests are welcome. For major changes, please open an issue first to discuss what you would like to change.

## Disclaimer

This software is for educational and personal use. Make sure you are authorized to run mining software on the hardware you are deploying this to.
