// Where the trial keeps its bytes: this browser's IndexedDB, or memory when the browser refuses it.

const ask = request => new Promise((resolve, reject) => {
  request.onsuccess = () => resolve(request.result);
  request.onerror = () => reject(request.error);
});

export async function openStore(name) {
  try {
    const opening = indexedDB.open(name, 1);
    opening.onupgradeneeded = () => opening.result.createObjectStore('bytes');
    const db = await ask(opening);
    const table = mode => db.transaction('bytes', mode).objectStore('bytes');
    await ask(table('readonly').count());
    return {
      lasting: true,
      get: key => ask(table('readonly').get(key)),
      set: (key, value) => ask(table('readwrite').put(value, key)),
      delete: key => ask(table('readwrite').delete(key)),
      keys: () => ask(table('readonly').getAllKeys()),
      clear: () => ask(table('readwrite').clear())
    };
  } catch {
    const kept = new Map();
    return { lasting: false, get: async key => kept.get(key), set: async (key, value) => { kept.set(key, value); }, delete: async key => { kept.delete(key); }, keys: async () => [...kept.keys()], clear: async () => kept.clear() };
  }
}
