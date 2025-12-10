import { openDB, DBSchema } from 'idb';

const DB_NAME = 'CommunAsyncDB';
const DB_VERSION = 2; // Incremented version for schema change
const SYNC_STORE = 'syncTimestamps';
const OFFLINE_STORE = 'offlineMessages';

interface MyAppDB extends DBSchema {
  [SYNC_STORE]: {
    key: string; // channelId
    value: string; // ISO timestamp
  };
  [OFFLINE_STORE]: {
    key: string; // temporary message ID
    value: any; // The message object to be sent
  };
}

const dbPromise = openDB<MyAppDB>(DB_NAME, DB_VERSION, {
  upgrade(db, oldVersion) {
    if (oldVersion < 1) {
      if (!db.objectStoreNames.contains(SYNC_STORE)) {
        db.createObjectStore(SYNC_STORE);
      }
    }
    if (oldVersion < 2) {
      if (!db.objectStoreNames.contains(OFFLINE_STORE)) {
        db.createObjectStore(OFFLINE_STORE, { keyPath: 'id' });
      }
    }
  },
});

// --- Sync Timestamp Functions ---

export const getSyncTimestamp = async (channelId: string): Promise<string | undefined> => {
  return (await dbPromise).get(SYNC_STORE, channelId);
};

export const setSyncTimestamp = async (channelId: string, timestamp: string): Promise<void> => {
  const tx = (await dbPromise).transaction(SYNC_STORE, 'readwrite');
  await tx.store.put(timestamp, channelId);
  await tx.done;
};

export const getMultipleSyncTimestamps = async (channelIds: string[]): Promise<Record<string, string>> => {
  const db = await dbPromise;
  const tx = db.transaction(SYNC_STORE, 'readonly');
  const timestamps: Record<string, string> = {};
  await Promise.all(channelIds.map(async (id) => {
    const ts = await tx.store.get(id);
    if (ts) {
      timestamps[id] = ts;
    }
  }));
  return timestamps;
};

// --- Offline Message Queue Functions ---

export const addMessageToOfflineQueue = async (message: any): Promise<void> => {
  const db = await dbPromise;
  await db.add(OFFLINE_STORE, message);
};

export const getOfflineMessages = async (): Promise<any[]> => {
  const db = await dbPromise;
  return db.getAll(OFFLINE_STORE);
};

export const removeMessageFromOfflineQueue = async (id: string): Promise<void> => {
  const db = await dbPromise;
  await db.delete(OFFLINE_STORE, id);
};
