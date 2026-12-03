// Cloud Storage backup: survives Cloud Run restarts, scale-to-zero and republishing.
//
// When GCS_BACKUP_BUCKET is set, the server saves the whole workshop (same snapshot as the
// facilitator's browser backup) to gs://<bucket>/<object> a few seconds after every change,
// and on start-up with an empty disk it loads that snapshot back before serving anyone.
//
// Auth: on Cloud Run the service account's token comes from the metadata server, so no
// keys or extra packages are needed. The service account needs "Storage Object Admin" on
// the bucket. GCS_BACKUP_ENDPOINT overrides the API host (used only for local testing).

import { exportSnapshot, importSnapshot, isValidSnapshot, isWorkshopEmpty } from './db.ts';
import type { WorkshopSnapshot } from './db.ts';

// On Cloud Run (K_SERVICE is set there), default to the workshop's bucket, because AI Studio rewrites
// the service's environment variables on every publish. GCS_BACKUP_BUCKET still overrides it, and
// GCS_BACKUP_BUCKET=off turns the backup off. Elsewhere (local dev, tests) it is off unless set.
const DEFAULT_CLOUD_RUN_BUCKET = '14w-vision-bucket';
const envBucket = process.env.GCS_BACKUP_BUCKET?.trim() || '';
const BUCKET =
  envBucket.toLowerCase() === 'off' ? '' : envBucket || (process.env.K_SERVICE ? DEFAULT_CLOUD_RUN_BUCKET : '');
const OBJECT = process.env.GCS_BACKUP_OBJECT?.trim() || 'ward14-workshop/snapshot.json';
const ENDPOINT = (process.env.GCS_BACKUP_ENDPOINT?.trim() || 'https://storage.googleapis.com').replace(/\/$/, '');
const USING_TEST_ENDPOINT = Boolean(process.env.GCS_BACKUP_ENDPOINT?.trim());
const SAVE_DELAY_MS = 2000;

export interface CloudBackupStatus {
  enabled: boolean;
  lastSavedAt: string | null;
  lastError: string | null;
  restoredAt: string | null;
}

const status: CloudBackupStatus = {
  enabled: Boolean(BUCKET),
  lastSavedAt: null,
  lastError: null,
  restoredAt: null,
};

export function getCloudBackupStatus(): CloudBackupStatus {
  return { ...status };
}

// Turn low-level failures into something a facilitator can act on.
function errorText(err: unknown): string {
  const msg = err instanceof Error ? err.message : String(err);
  if (/fetch failed|ENOTFOUND|ECONNREFUSED|ETIMEDOUT/i.test(msg)) return 'Could not reach Google Cloud Storage.';
  if (/\(403\)|\(401\)/.test(msg)) return 'Cloud Run is not allowed to use the bucket (give its service account "Storage Object Admin").';
  if (/\(404\)/.test(msg)) return 'The bucket was not found. Check the GCS_BACKUP_BUCKET name.';
  return msg;
}

let cachedToken: { value: string; expiresAt: number } | null = null;

async function accessToken(): Promise<string | null> {
  if (USING_TEST_ENDPOINT) return null;
  if (cachedToken && cachedToken.expiresAt > Date.now() + 60_000) return cachedToken.value;
  const res = await fetch(
    'http://metadata.google.internal/computeMetadata/v1/instance/service-accounts/default/token',
    { headers: { 'Metadata-Flavor': 'Google' } }
  );
  if (!res.ok) throw new Error(`Could not get a Cloud Run token (${res.status}).`);
  const body = (await res.json()) as { access_token: string; expires_in: number };
  cachedToken = { value: body.access_token, expiresAt: Date.now() + body.expires_in * 1000 };
  return cachedToken.value;
}

async function authHeaders(): Promise<Record<string, string>> {
  const token = await accessToken();
  return token ? { Authorization: `Bearer ${token}` } : {};
}

async function download(): Promise<unknown | null> {
  const url = `${ENDPOINT}/storage/v1/b/${encodeURIComponent(BUCKET)}/o/${encodeURIComponent(OBJECT)}?alt=media`;
  const res = await fetch(url, { headers: await authHeaders() });
  if (res.status === 404) return null;
  if (!res.ok) throw new Error(`Cloud backup download failed (${res.status}): ${(await res.text()).slice(0, 200)}`);
  return res.json();
}

async function upload(snapshot: WorkshopSnapshot): Promise<void> {
  const url = `${ENDPOINT}/upload/storage/v1/b/${encodeURIComponent(BUCKET)}/o?uploadType=media&name=${encodeURIComponent(OBJECT)}`;
  const res = await fetch(url, {
    method: 'POST',
    headers: { ...(await authHeaders()), 'Content-Type': 'application/json' },
    body: JSON.stringify(snapshot),
  });
  if (!res.ok) throw new Error(`Cloud backup upload failed (${res.status}): ${(await res.text()).slice(0, 200)}`);
}

/**
 * Called once at start-up, before the server listens. If this disk is empty and the bucket holds a
 * snapshot, load it. Returns true when data was restored (the caller then reloads the sign-in secret).
 */
export async function restoreFromCloudIfEmpty(): Promise<boolean> {
  if (!BUCKET) return false;
  if (!isWorkshopEmpty()) {
    console.log('[cloud-backup] Local data present; not restoring.');
    return false;
  }
  try {
    const snap = await download();
    if (!snap) {
      console.log(`[cloud-backup] No backup yet at gs://${BUCKET}/${OBJECT}.`);
      return false;
    }
    if (!isValidSnapshot(snap)) {
      status.lastError = 'The cloud backup file is not a valid workshop backup.';
      console.error('[cloud-backup]', status.lastError);
      return false;
    }
    importSnapshot(snap);
    status.restoredAt = new Date().toISOString();
    console.log(`[cloud-backup] Restored ${snap.members.length} members from gs://${BUCKET}/${OBJECT}.`);
    return true;
  } catch (err) {
    status.lastError = errorText(err);
    console.error('[cloud-backup] Restore failed:', err instanceof Error ? err.message : err);
    return false;
  }
}

let timer: NodeJS.Timeout | null = null;
let saving: Promise<void> | null = null;
let dirtyWhileSaving = false;

async function saveNow(): Promise<void> {
  if (!BUCKET) return;
  if (saving) {
    dirtyWhileSaving = true;
    return saving;
  }
  saving = (async () => {
    try {
      await upload(exportSnapshot());
      status.lastSavedAt = new Date().toISOString();
      status.lastError = null;
    } catch (err) {
      status.lastError = errorText(err);
      console.error('[cloud-backup] Save failed:', err instanceof Error ? err.message : err);
    } finally {
      saving = null;
    }
  })();
  await saving;
  if (dirtyWhileSaving) {
    dirtyWhileSaving = false;
    await saveNow();
  }
}

/** Save a few seconds after the latest change (changes in quick succession share one upload). */
export function scheduleCloudSave(): void {
  if (!BUCKET) return;
  if (timer) clearTimeout(timer);
  timer = setTimeout(() => {
    timer = null;
    void saveNow();
  }, SAVE_DELAY_MS);
}

/** Write any pending change immediately (e.g. when Cloud Run is shutting the instance down). */
export async function flushCloudSave(): Promise<void> {
  if (!BUCKET) return;
  if (timer) {
    clearTimeout(timer);
    timer = null;
    await saveNow();
  } else if (saving) {
    await saving;
  }
}
