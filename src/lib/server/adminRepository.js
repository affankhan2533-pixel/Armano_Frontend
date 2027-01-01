import crypto from 'crypto';
import {
  getActiveDataProvider,
  getMongoDb,
  MONGO_COLLECTIONS,
  serializeDoc,
  serializeDocs,
} from './mongodb.js';

export function getAdminDataProviderName() {
  return getActiveDataProvider();
}

export async function listEnquiries({ status = '', search = '', sort = 'newest', limit = 250 } = {}) {
  const provider = getAdminDataProviderName();
  if (provider !== 'mongodb') {
    return { provider: 'none', enquiries: null };
  }

  const db = await getMongoDb();
  const normalizedSearch = String(search || '').trim().toLowerCase();
  const filter = status && status !== 'all' ? { enquiry_status: status } : {};
  const sortDir = sort === 'oldest' ? 1 : -1;

  const docs = await db
    .collection(MONGO_COLLECTIONS.enquiries)
    .find(filter)
    .sort({ created_at: sortDir })
    .limit(limit)
    .toArray();

  let rows = serializeDocs(docs);
  if (normalizedSearch) {
    rows = rows.filter((r) =>
      [
        r.project_reference,
        r.company_name,
        r.contact_person,
        r.business_email,
        r.product_sku,
        r.product_name,
      ]
        .filter(Boolean)
        .some((field) => String(field).toLowerCase().includes(normalizedSearch))
    );
  }
  return { provider, enquiries: rows };
}

export async function getEnquiryById(id) {
  const provider = getAdminDataProviderName();
  if (provider !== 'mongodb') {
    return { provider: 'none', enquiry: null };
  }

  const db = await getMongoDb();
  const doc = await db.collection(MONGO_COLLECTIONS.enquiries).findOne({ id });
  return { provider, enquiry: serializeDoc(doc) };
}

export async function listCommunicationLogs(projectId) {
  const provider = getAdminDataProviderName();
  if (provider !== 'mongodb') {
    return { provider: 'none', logs: null };
  }

  const db = await getMongoDb();
  const docs = await db
    .collection(MONGO_COLLECTIONS.communicationLogs)
    .find({ project_id: projectId })
    .sort({ created_at: -1 })
    .toArray();
  return { provider, logs: serializeDocs(docs) };
}

export async function findCommunicationLogByKey(idempotencyKey) {
  const provider = getAdminDataProviderName();
  if (provider !== 'mongodb') return null;

  const db = await getMongoDb();
  const doc = await db
    .collection(MONGO_COLLECTIONS.communicationLogs)
    .findOne({ idempotency_key: idempotencyKey });
  return serializeDoc(doc);
}

export async function insertCommunicationLog(entry) {
  const provider = getAdminDataProviderName();
  if (provider !== 'mongodb') return null;

  const db = await getMongoDb();
  const record = {
    ...entry,
    id: entry.id || crypto.randomUUID(),
    created_at: entry.created_at || new Date().toISOString(),
  };
  await db.collection(MONGO_COLLECTIONS.communicationLogs).insertOne({ ...record });
  return record;
}

export async function updateEnquiryDrafts(projectId, fields) {
  const provider = getAdminDataProviderName();
  if (provider !== 'mongodb') return;

  const db = await getMongoDb();
  await db.collection(MONGO_COLLECTIONS.enquiries).updateOne(
    { id: projectId },
    { $set: { ...fields, updated_at: new Date().toISOString() } }
  );
}

export async function getSettingDocument(settingKey) {
  const provider = getAdminDataProviderName();
  if (provider !== 'mongodb') {
    return { provider: 'none', value: null };
  }

  const db = await getMongoDb();
  const doc = await db
    .collection(MONGO_COLLECTIONS.businessSettings)
    .findOne({ setting_key: settingKey });
  return { provider, value: doc?.setting_value || null };
}

export async function upsertSettingDocument({ settingKey, settingValue, updatedBy, updatedAt }) {
  const provider = getAdminDataProviderName();
  if (provider !== 'mongodb') {
    return { provider: 'none', error: new Error('Database not configured') };
  }

  const db = await getMongoDb();
  const timestamp = updatedAt || new Date().toISOString();
  await db.collection(MONGO_COLLECTIONS.businessSettings).updateOne(
    { setting_key: settingKey },
    {
      $set: {
        setting_key: settingKey,
        setting_value: settingValue,
        updated_by: updatedBy,
        updated_at: timestamp,
      },
    },
    { upsert: true }
  );
  return { provider, error: null };
}
