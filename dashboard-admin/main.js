// Proses utama Electron untuk Dashboard Pantau Admin TUGAS KPM.
// - Membuka jendela desktop dengan UI dari src/index.html
// - Menyediakan jembatan HTTP (hanya https://) dan dialog simpan berkas
// - Tidak menyimpan URL/key Supabase apa pun di dalam aplikasi; admin mengisi
//   sendiri lewat layar "Koneksi Data" dan tersimpan di localStorage profil Electron.
const { app, BrowserWindow, ipcMain, dialog, Menu } = require("electron");
const path = require("path");
const fs = require("fs");

function createWindow() {
  const win = new BrowserWindow({
    width: 1280,
    height: 840,
    minWidth: 1024,
    minHeight: 640,
    title: "TUGAS KPM — Dashboard Admin",
    icon: path.join(__dirname, "src", "icon.png"),
    backgroundColor: "#101713",
    autoHideMenuBar: true,
    webPreferences: {
      preload: path.join(__dirname, "preload.js"),
      contextIsolation: true,
      nodeIntegration: false,
      sandbox: false
    }
  });
  win.setMenuBarVisibility(false);
  win.loadFile(path.join(__dirname, "src", "index.html"));
}

if (process.platform === "win32") app.setAppUserModelId("com.desa.ehdw.tugaskpm.dashboard");

app.whenReady().then(() => {
  Menu.setApplicationMenu(null);
  createWindow();
  app.on("activate", () => {
    if (BrowserWindow.getAllWindows().length === 0) createWindow();
  });
});

app.on("window-all-closed", () => {
  if (process.platform !== "darwin") app.quit();
});

function isAllowedUrl(urlString) {
  try {
    const u = new URL(urlString);
    if (u.protocol === "https:") return true;
    if (u.protocol === "http:" && (u.hostname === "127.0.0.1" || u.hostname === "localhost")) return true;
    return false;
  } catch (error) {
    return false;
  }
}

ipcMain.handle("http-request", async (_event, req) => {
  const url = String((req && req.url) || "");
  if (!isAllowedUrl(url)) {
    return { status: 0, ok: false, text: "", error: "URL harus diawali https:// (atau http://localhost untuk pengujian)." };
  }
  const method = String((req && req.method) || "GET").toUpperCase();
  const headers = (req && req.headers && typeof req.headers === "object") ? req.headers : {};
  try {
    const response = await fetch(url, {
      method,
      headers,
      body: method === "GET" || method === "HEAD" ? undefined : (req.body || undefined)
    });
    const text = await response.text();
    return { status: response.status, ok: response.ok, text };
  } catch (error) {
    return { status: 0, ok: false, text: "", error: String((error && error.message) || error) };
  }
});

ipcMain.handle("save-file", async (_event, payload) => {
  const name = String((payload && payload.name) || "laporan").replace(/[\\/:*?"<>|]/g, "_");
  const result = await dialog.showSaveDialog({
    title: "Simpan Berkas",
    defaultPath: name
  });
  if (result.canceled || !result.filePath) return { saved: false };
  try {
    const buffer = Buffer.from(String((payload && payload.base64) || ""), "base64");
    fs.writeFileSync(result.filePath, buffer);
    return { saved: true, path: result.filePath };
  } catch (error) {
    return { saved: false, error: String((error && error.message) || error) };
  }
});

ipcMain.handle("app-version", () => app.getVersion());
