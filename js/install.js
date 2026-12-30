const installed = () => matchMedia('(display-mode: standalone)').matches || navigator.standalone === true;
const ua = navigator.userAgent, apple = /iPhone|iPad|iPod/.test(ua) || (/Macintosh/.test(ua) && navigator.maxTouchPoints > 1);
const macSafari = !apple && /Macintosh/.test(ua) && /Version\/(1[7-9]|[2-9]\d).*Safari/.test(ua), phone = apple || /Android/.test(ua);
const button = document.querySelector('#install'), guide = document.querySelector('#guide');
let ask = null;

if ('serviceWorker' in navigator && isSecureContext) {
  navigator.serviceWorker.register('sw.js', { updateViaCache: 'none' }).catch(() => {});
  if (!navigator.serviceWorker.controller) {
    const send = async () => { const reg = await navigator.serviceWorker.ready; reg.active.postMessage({ keep: performance.getEntriesByType('resource').map((r) => r.name) }); };
    setTimeout(send, 6000);
  }
}

if (button) {
  button.textContent = phone ? 'Add to Home Screen' : 'Install app';
  const refresh = () => { button.hidden = installed() || !(ask || apple || macSafari); };
  addEventListener('beforeinstallprompt', (e) => { e.preventDefault(); ask = e; refresh(); });
  addEventListener('appinstalled', () => { ask = null; button.hidden = true; });
  button.onclick = async () => {
    if (!ask) { guide.dataset.on = apple ? 'phone' : 'mac'; guide.showModal(); return; }
    const e = ask; ask = null; e.prompt(); await e.userChoice; refresh();
  };
  guide.querySelector('button').onclick = () => guide.close();
  refresh();
}
