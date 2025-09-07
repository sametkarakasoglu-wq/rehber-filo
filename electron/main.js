const { app, BrowserWindow } = require("electron");
const path = require("path");

function createWindow() {
  const win = new BrowserWindow({
    width: 1280,
    height: 800,
    backgroundColor: "#0b1220",
    webPreferences: {
      nodeIntegration: true,
      contextIsolation: false,
      webSecurity: false,
      allowRunningInsecureContent: true,
      experimentalFeatures: true,
      enableRemoteModule: false,
      sandbox: false,
      additionalArguments: [
        '--disable-web-security',
        '--disable-features=VizDisplayCompositor',
        '--disable-gpu-sandbox',
        '--no-sandbox',
        '--disable-setuid-sandbox',
        '--disable-dev-shm-usage',
        '--disable-gpu',
        '--disable-software-rasterizer',
        '--disable-background-timer-throttling',
        '--disable-backgrounding-occluded-windows',
        '--disable-renderer-backgrounding',
        '--disable-features=TranslateUI',
        '--disable-ipc-flooding-protection',
        '--disable-hang-monitor',
        '--disable-prompt-on-repost',
        '--disable-domain-reliability',
        '--disable-component-extensions-with-background-pages',
        '--disable-features=VizDisplayCompositor',
        '--disable-gpu-sandbox',
        '--disable-software-rasterizer',
        '--disable-gpu',
        '--disable-gpu-sandbox',
        '--disable-gpu-process-crash-limit',
        '--disable-gpu-rasterization',
        '--disable-gpu-sandbox',
        '--disable-gpu-watchdog',
        '--disable-software-rasterizer',
        '--disable-gpu-sandbox',
        '--disable-gpu-process-crash-limit',
        '--disable-gpu-rasterization',
        '--disable-gpu-sandbox',
        '--disable-gpu-watchdog',
        '--disable-features=VizDisplayCompositor',
        '--disable-gpu-sandbox',
        '--disable-software-rasterizer',
        '--disable-gpu',
        '--disable-gpu-sandbox',
        '--disable-gpu-process-crash-limit',
        '--disable-gpu-rasterization',
        '--disable-gpu-sandbox',
        '--disable-gpu-watchdog'
      ]
    },
    show: false,
  });

  win.once("ready-to-show", () => win.show());

  // Desktop için click fix
  win.webContents.on('did-finish-load', () => {
    console.log('Desktop uygulaması yüklendi, click fix uygulanıyor...');
    
    win.webContents.executeJavaScript(`
      console.log('Desktop Click Fix başlatılıyor...');
      
      // Tüm tıklanabilir elementleri bul ve düzelt
      function fixClickableElements() {
        const selectors = [
          'button', '.btn', 'input[type="button"]', 'input[type="submit"]', 
          '[onclick]', '[role="button"]', 'a', '.clickable', '.tab',
          'td', 'th', 'div[class*="btn"]', 'span[class*="btn"]'
        ];
        
        selectors.forEach(selector => {
          const elements = document.querySelectorAll(selector);
          elements.forEach(element => {
            // CSS'i zorla
            element.style.pointerEvents = 'auto';
            element.style.cursor = 'pointer';
            element.style.zIndex = '10';
            element.style.position = 'relative';
            element.style.userSelect = 'none';
            element.style.webkitUserSelect = 'none';
            element.style.webkitTouchCallout = 'none';
            element.style.webkitTapHighlightColor = 'rgba(0,0,0,0)';
            element.style.touchAction = 'manipulation';
          });
        });
      }
      
      // Hemen çalıştır
      fixClickableElements();
      
      // DOM değişikliklerini izle
      const observer = new MutationObserver(function(mutations) {
        setTimeout(fixClickableElements, 100);
      });
      
      observer.observe(document.body, {
        childList: true,
        subtree: true,
        attributes: true,
        attributeFilter: ['class', 'style']
      });
      
      console.log('Desktop Click Fix aktif!');
    `);
  });

  // PROD dosyasını yükle
  const indexPath = path.join(__dirname, "..", "index.html");
  console.log("Index path:", indexPath);
  
  win.loadFile(indexPath).catch(err => {
    console.error("Dosya yüklenemedi:", indexPath, err);
  });
}

app.whenReady().then(() => {
  app.setAppUserModelId("Rehber Filo");
  createWindow();

  app.on("activate", () => {
    if (BrowserWindow.getAllWindows().length === 0) createWindow();
  });
});

app.on("window-all-closed", () => {
  if (process.platform !== "darwin") app.quit();
});