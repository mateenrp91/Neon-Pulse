import { SessionTelemetry, UserGameSave } from '../../types/game';

const DB_NAME = 'neon_pulse_android_db';
const DB_VERSION = 1;
const STORE_SAVE = 'player_state';
const STORE_RECORDS = 'personal_records';
const STORE_SESSIONS = 'session_records';

function hasIndexedDb(): boolean {
  try {
    return typeof window !== 'undefined' && typeof window.indexedDB !== 'undefined';
  } catch {
    return false;
  }
}

const IDB_TIMEOUT_MS = 2500;

function openDatabase(): Promise<IDBDatabase | null> {
  if (!hasIndexedDb()) return Promise.resolve(null);
  return new Promise((resolve) => {
    let settled = false;
    const resolveOnce = (db: IDBDatabase | null) => {
      if (settled) return;
      settled = true;
      clearTimeout(timer);
      resolve(db);
    };
    const timer = setTimeout(() => resolveOnce(null), IDB_TIMEOUT_MS);

    try {
      const req = window.indexedDB.open(DB_NAME, DB_VERSION);
      req.onupgradeneeded = () => {
        const db = req.result;
        if (!db.objectStoreNames.contains(STORE_SAVE)) {
          db.createObjectStore(STORE_SAVE);
        }
        if (!db.objectStoreNames.contains(STORE_RECORDS)) {
          db.createObjectStore(STORE_RECORDS, { keyPath: 'key' });
        }
        if (!db.objectStoreNames.contains(STORE_SESSIONS)) {
          db.createObjectStore(STORE_SESSIONS, { keyPath: 'id' });
        }
      };
      req.onsuccess = () => resolveOnce(req.result);
      req.onerror = () => resolveOnce(null);
      req.onblocked = () => resolveOnce(null);
    } catch {
      resolveOnce(null);
    }
  });
}

export async function loadSaveFromIndexedDb(): Promise<unknown | null> {
  const db = await openDatabase();
  if (!db) return null;
  return new Promise((resolve) => {
    let settled = false;
    const resolveOnce = (val: unknown | null) => {
      if (settled) return;
      settled = true;
      clearTimeout(timer);
      resolve(val);
    };
    const timer = setTimeout(() => resolveOnce(null), IDB_TIMEOUT_MS);

    try {
      const tx = db.transaction(STORE_SAVE, 'readonly');
      const store = tx.objectStore(STORE_SAVE);
      const req = store.get('primary_save');
      req.onsuccess = () => resolveOnce(req.result ?? null);
      req.onerror = () => resolveOnce(null);
    } catch {
      resolveOnce(null);
    }
  });
}

export async function saveToIndexedDb(save: UserGameSave): Promise<boolean> {
  const db = await openDatabase();
  if (!db) return false;
  return new Promise((resolve) => {
    try {
      const tx = db.transaction([STORE_SAVE, STORE_RECORDS, STORE_SESSIONS], 'readwrite');
      tx.objectStore(STORE_SAVE).put(save, 'primary_save');

      const recordStore = tx.objectStore(STORE_RECORDS);
      for (const [key, val] of Object.entries(save.levelProgress)) {
        recordStore.put({ key, ...val });
      }

      const sessionStore = tx.objectStore(STORE_SESSIONS);
      const recentSessions: SessionTelemetry[] = save.sessionHistory.slice(-60);
      for (const sess of recentSessions) {
        sessionStore.put(sess);
      }

      tx.oncomplete = () => resolve(true);
      tx.onerror = () => resolve(false);
    } catch {
      resolve(false);
    }
  });
}

export async function clearIndexedDb(): Promise<void> {
  const db = await openDatabase();
  if (!db) return;
  await new Promise<void>((resolve) => {
    try {
      const tx = db.transaction([STORE_SAVE, STORE_RECORDS, STORE_SESSIONS], 'readwrite');
      tx.objectStore(STORE_SAVE).clear();
      tx.objectStore(STORE_RECORDS).clear();
      tx.objectStore(STORE_SESSIONS).clear();
      tx.oncomplete = () => resolve();
      tx.onerror = () => resolve();
    } catch {
      resolve();
    }
  });
}
