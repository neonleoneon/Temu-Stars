// Version is injected at build time from package.json via vite.config.js
export const APP_VERSION = typeof __APP_VERSION__ !== 'undefined' ? __APP_VERSION__ : '2.0.0';
export const APP_NAME = 'TEMU STARS';
export const DISPLAY_VERSION = `v${APP_VERSION}`;
