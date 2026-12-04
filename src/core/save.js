// IndexedDB save system with versioning. One slot for now.
const DB_NAME = 'bhayander-open-world', STORE = 'saves', VERSION = 1;
function open() {
  return new Promise((res, rej) => {
    const rq = indexedDB.open(DB_NAME, 1);
    rq.onupgradeneeded = () => rq.result.createObjectStore(STORE);
    rq.onsuccess = () => res(rq.result);
    rq.onerror = () => rej(rq.error);
  });
}
export const Save = {
  async put(key, data) {
    const db = await open();
    return new Promise((res, rej) => {
      const tx = db.transaction(STORE, 'readwrite');
      tx.objectStore(STORE).put({ v: VERSION, t: Date.now(), data }, key);
      tx.oncomplete = res; tx.onerror = () => rej(tx.error);
    });
  },
  async get(key) {
    const db = await open();
    return new Promise((res, rej) => {
      const tx = db.transaction(STORE, 'readonly');
      const rq = tx.objectStore(STORE).get(key);
      rq.onsuccess = () => res(rq.result || null); rq.onerror = () => rej(rq.error);
    });
  },
  // Migrations: old save versions get lifted before use.
  migrate(record) {
    if (!record) return null;
    return record.data; // v1 is the only version so far; add migrations as versions grow
  }
};
