// Version is injected at build time from package.json via vite.config.js
export const APP_VERSION = typeof __APP_VERSION__ !== 'undefined' ? __APP_VERSION__ : '4.1.0';
export const APP_NAME = 'TEMU STARS';
export const DISPLAY_VERSION = `v${APP_VERSION}`;
