import {openDB, type DBSchema, type IDBPDatabase} from 'idb';
import type {BoardDocument, ThemeMode} from '../types';

interface ChalkFlowDB extends DBSchema {
  boards: {
    key: string;
    value: BoardDocument;
    indexes: {'by-updated': number};
  };
  prefs: {
    key: string;
    value: string;
  };
}

let dbPromise: Promise<IDBPDatabase<ChalkFlowDB>> | null = null;

function getDB(): Promise<IDBPDatabase<ChalkFlowDB>> {
  if (!dbPromise) {
    dbPromise = openDB<ChalkFlowDB>('chalkflow-studio-db', 1, {
      upgrade(db) {
        if (!db.objectStoreNames.contains('boards')) {
          const store = db.createObjectStore('boards', {keyPath: 'id'});
          store.createIndex('by-updated', 'updatedAt');
        }
        if (!db.objectStoreNames.contains('prefs')) {
          db.createObjectStore('prefs');
        }
      },
    });
  }
  return dbPromise;
}

export async function loadAllBoards(): Promise<BoardDocument[]> {
  try {
    const db = await getDB();
    const list = await db.getAll('boards');
    return list.sort((a, b) => b.updatedAt - a.updatedAt);
  } catch {
    return [];
  }
}

export async function saveBoard(board: BoardDocument): Promise<void> {
  try {
    const db = await getDB();
    await db.put('boards', {...board, updatedAt: Date.now()});
  } catch {
    // Gracefully fail if storage quota is blocked in restricted iframe
  }
}

export async function deleteBoardById(id: string): Promise<void> {
  try {
    const db = await getDB();
    await db.delete('boards', id);
  } catch {
    // noop
  }
}

export async function loadActiveBoardId(): Promise<string | null> {
  try {
    const db = await getDB();
    return (await db.get('prefs', 'activeBoardId')) ?? null;
  } catch {
    return localStorage.getItem('chalkflow_active_board_id');
  }
}

export async function saveActiveBoardId(id: string): Promise<void> {
  try {
    const db = await getDB();
    await db.put('prefs', id, 'activeBoardId');
  } catch {
    localStorage.setItem('chalkflow_active_board_id', id);
  }
}

export async function loadThemePreference(): Promise<ThemeMode> {
  try {
    const stored = localStorage.getItem('chalkflow_theme');
    if (stored === 'dark' || stored === 'light') return stored;
    const db = await getDB();
    const val = await db.get('prefs', 'theme');
    if (val === 'dark' || val === 'light') return val;
  } catch {
    // noop
  }
  return 'light';
}

export async function saveThemePreference(theme: ThemeMode): Promise<void> {
  try {
    localStorage.setItem('chalkflow_theme', theme);
    const db = await getDB();
    await db.put('prefs', theme, 'theme');
  } catch {
    // noop
  }
}
