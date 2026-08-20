// Auto-injected at build time by Vite or fallback to current generated time
declare const __BUILD_TIMESTAMP__: string;

const fallbackTimestamp = new Date().toLocaleDateString('th-TH', {
  day: '2-digit',
  month: '2-digit',
  year: 'numeric',
  timeZone: 'Asia/Bangkok'
}) + ' ' + new Date().toLocaleTimeString('th-TH', {
  hour: '2-digit',
  minute: '2-digit',
  second: '2-digit',
  timeZone: 'Asia/Bangkok'
});

export const DEPLOY_BUILD_TIME: string = 
  typeof __BUILD_TIMESTAMP__ !== 'undefined' ? __BUILD_TIMESTAMP__ : fallbackTimestamp;
