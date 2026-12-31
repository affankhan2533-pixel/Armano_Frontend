/**
 * Server-Side MongoDB Connection Helper (Opt-In)
 *
 * STRICT GOVERNANCE:
 * 1. NEVER imported in client components ('use client').
 * 2. Credentials (MONGODB_URI, MONGODB_DB_NAME) are strictly server-only (never NEXT_PUBLIC_).
 * 3. Only activates when DATA_PROVIDER === 'mongodb' AND MONGODB_URI is explicitly configured.
 * 4. Never silently replaces Supabase or deletes production records.
 * 5. Dynamic import of 'mongodb' keeps builds clean until `npm install mongodb` is run for staging.
 */

let cachedClient = null;
let cachedDb = null;
let testDbOverride = null;

export function isMongoSelected() {
  return process.env.DATA_PROVIDER === 'mongodb' && Boolean(process.env.MONGODB_URI && process.env.MONGODB_URI.trim());
}

export function getActiveDataProvider(hasSupabase) {
  if (testDbOverride) return 'mongodb';
  if (isMongoSelected()) return 'mongodb';
  if (hasSupabase) return 'supabase';
  return 'none';
}

/**
 * Allows automated tests to inject an isolated in-memory Mongo-compatible DB handle
 * without connecting to or modifying any live database.
 */
export function __setTestMongoDb(dbHandle) {
  testDbOverride = dbHandle;
}

export async function getMongoDb() {
  if (testDbOverride) return testDbOverride;
  if (!isMongoSelected()) return null;
  if (cachedDb) return cachedDb;

  const uri = process.env.MONGODB_URI.trim();
  const dbName = (process.env.MONGODB_DB_NAME || 'armano_b2b').trim();

  let MongoClient;
  try {
    const mod = await import(/* webpackIgnore: true */ 'mongodb');
    MongoClient = mod.MongoClient;
  } catch {
    throw new Error(
      'MongoDB driver is not installed. Run "npm install mongodb" in frontend/ before enabling DATA_PROVIDER=mongodb.'
    );
  }

  cachedClient = new MongoClient(uri, {
    maxPoolSize: 10,
    serverSelectionTimeoutMS: 5000,
  });
  await cachedClient.connect();
  cachedDb = cachedClient.db(dbName);
  return cachedDb;
}

export const MONGO_COLLECTIONS = {
  enquiries: 'manufacturing_projects',
  communicationLogs: 'communication_logs',
  businessSettings: 'business_settings',
  internalNotes: 'internal_notes',
  auditEvents: 'admin_audit_events',
};

/**
 * Idempotent index creation helper for staging/migration prep.
 * Safe to run once before switching DATA_PROVIDER=mongodb.
 */
export async function ensureMongoIndexes(db) {
  if (!db) return;
  await Promise.all([
    db.collection(MONGO_COLLECTIONS.enquiries).createIndex({ project_reference: 1 }, { unique: true }),
    db.collection(MONGO_COLLECTIONS.enquiries).createIndex({ enquiry_status: 1, created_at: -1 }),
    db.collection(MONGO_COLLECTIONS.communicationLogs).createIndex({ idempotency_key: 1 }, { unique: true }),
    db.collection(MONGO_COLLECTIONS.communicationLogs).createIndex({ project_id: 1, created_at: -1 }),
    db.collection(MONGO_COLLECTIONS.businessSettings).createIndex({ setting_key: 1 }, { unique: true }),
  ]);
}
