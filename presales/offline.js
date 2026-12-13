// Bump for every release that changes the editor or its bundled examples.
export const PACK_VERSION = '1.0.0';

const scope = new URL('./', import.meta.url).href;
const workerURL = new URL('sw.js', scope).href;

async function activeWorker() {
  if (!globalThis.isSecureContext || !navigator.serviceWorker || !globalThis.caches) return null;
  const reg = await navigator.serviceWorker.getRegistration(scope);
  return reg?.scope === scope && reg.active?.scriptURL === workerURL ? reg.active : null;
}

// Registering a handler never downloads a content pack. Browsing still works
// when Safari denies storage, the connection is down or the origin is HTTP.
export async function setupOffline() {
  try {
    if (!globalThis.isSecureContext || !navigator.serviceWorker || !globalThis.caches) return false;
    const reg = await navigator.serviceWorker.register(workerURL, {
      scope, type: 'module', updateViaCache: 'none'
    });
    const installing = reg.installing || reg.waiting;
    if (installing) {
      await new Promise(resolve => {
        const finish = () => {
          clearTimeout(timer);
          installing.removeEventListener('statechange', check);
          resolve();
        };
        const check = () => {
          if (['activated', 'redundant'].includes(installing.state)) finish();
        };
        const timer = setTimeout(finish, 10000);
        installing.addEventListener('statechange', check);
        check();
      });
    }
    return !!(await activeWorker());
  } catch {
    return false;
  }
}

async function requestPack(action) {
  const worker = await activeWorker();
  if (!worker) return false;
  return new Promise(resolve => {
    const channel = new MessageChannel();
    const finish = ready => {
      clearTimeout(timer);
      channel.port1.close();
      resolve(ready);
    };
    const timer = setTimeout(() => finish(false), action === 'download' ? 30000 : 4000);
    channel.port1.onmessage = ({data}) => finish(data?.version === PACK_VERSION && data.ready === true);
    worker.postMessage({ action, version: PACK_VERSION }, [channel.port2]);
  });
}

export async function packReady() {
  try {
    return await requestPack('check');
  } catch {
    return false;
  }
}

export async function preparePack() {
  if (!(await activeWorker())) await setupOffline();
  if (!(await requestPack('download'))) throw new Error('Offline pack could not be verified');
}
