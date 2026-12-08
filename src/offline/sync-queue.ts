import * as SQLite from 'expo-sqlite';
import NetInfo from '@react-native-community/netinfo';
import { apiRequest } from '@/api/client';

export interface OfflineSyncItem {
  id: number;
  inspectionId: string;
  payloadJson: string;
  createdAt: string;
}

let db: SQLite.SQLiteDatabase | null = null;

function getDb(): SQLite.SQLiteDatabase {
  if (!db) {
    db = SQLite.openDatabaseSync('fieldo_offline.db');
    db.execSync(
      `CREATE TABLE IF NOT EXISTS offline_inspection_queue (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        inspection_id TEXT NOT NULL,
        payload_json TEXT NOT NULL,
        created_at TEXT NOT NULL
      );`,
    );
  }
  return db;
}

export function enqueueInspectionSync(inspectionId: string, payload: Record<string, unknown>): void {
  const database = getDb();
  database.runSync(
    'INSERT INTO offline_inspection_queue (inspection_id, payload_json, created_at) VALUES (?, ?, ?)',
    [inspectionId, JSON.stringify(payload), new Date().toISOString()],
  );
}

export function listPendingSyncItems(): OfflineSyncItem[] {
  const database = getDb();
  const rows = database.getAllSync<{
    id: number;
    inspection_id: string;
    payload_json: string;
    created_at: string;
  }>('SELECT id, inspection_id, payload_json, created_at FROM offline_inspection_queue ORDER BY id ASC');
  return rows.map((r) => ({
    id: r.id,
    inspectionId: r.inspection_id,
    payloadJson: r.payload_json,
    createdAt: r.created_at,
  }));
}

export function getPendingSyncCount(): number {
  const database = getDb();
  const row = database.getFirstSync<{ cnt: number }>(
    'SELECT COUNT(*) AS cnt FROM offline_inspection_queue',
  );
  return row?.cnt ?? 0;
}

export async function flushOfflineSyncQueue(): Promise<{ synced: number; failed: number }> {
  const net = await NetInfo.fetch();
  if (!net.isConnected) {
    return { synced: 0, failed: listPendingSyncItems().length };
  }

  const database = getDb();
  const items = listPendingSyncItems();
  let synced = 0;
  let failed = 0;

  for (const item of items) {
    try {
      const payload = JSON.parse(item.payloadJson) as Record<string, unknown>;
      await apiRequest(`/inspections/${item.inspectionId}/sync`, {
        method: 'POST',
        body: payload,
      });
      database.runSync('DELETE FROM offline_inspection_queue WHERE id = ?', [item.id]);
      synced += 1;
    } catch {
      failed += 1;
    }
  }

  return { synced, failed };
}
