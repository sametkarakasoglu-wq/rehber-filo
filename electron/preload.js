// electron/preload.js - Basit versiyon
const { contextBridge, ipcRenderer } = require("electron");

// Basit API
contextBridge.exposeInMainWorld("electronAPI", {
  ping: () => ipcRenderer.invoke("ping")
});

// Click event'leri için global fonksiyon
window.addEventListener('DOMContentLoaded', () => {
  console.log('Preload: DOM yüklendi');
  
  // Tüm butonları tıklanabilir yap
  function makeClickable() {
    const buttons = document.querySelectorAll('button, .btn, input[type="button"], input[type="submit"]');
    buttons.forEach(btn => {
      btn.style.pointerEvents = 'auto';
      btn.style.cursor = 'pointer';
      btn.style.zIndex = '9999';
      btn.style.position = 'relative';
    });
  }
  
  makeClickable();
  setInterval(makeClickable, 1000);
});