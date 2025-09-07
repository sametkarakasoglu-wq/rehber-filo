// src/electron-shim.js
export const api =
  window.rehberAPI ?? {
    ping: async () => "web"
  };
