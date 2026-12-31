import { getSupabaseServiceClient } from './supabase.js';
import {
  getActiveDataProvider,
  getMongoDb,
  MONGO_COLLECTIONS,
} from './mongodb.js';

/**
 * Unified Server-Side Admin Data Repository
 *
 * Routes reads/writes to Supabase (default) OR MongoDB (explicitly opted in via
 * DATA_PROVIDER=mongodb + MONGODB_URI). Never silently replaces Supabase data.
 */

function stripMongoId(doc) {
  if (!doc) return null;
  const { _id, ...rest } = doc;
  return { id: rest.id || (_id ? String(_id) : undefined), ...rest };
}

export function getAdminDataProviderName() {
  const supabase = getSupabaseServiceClient();
  return getActiveDataProvider(Boolean(supabase));
}

export async function listEnquiries({ status = '', search = '', sort = 'newest', limit = 250 } = {}) {
  const provider = getAdminDataProviderName();
  const normalizedSearch = String(search || '').trim().toLowerCase();

  if (provider === 'mongodb') {
    const db = await getMongoDb();
    const filter = status && status !== 'all' ? { enquiry_status: status } : {};
    const sortDir = sort === 'oldest' ? 1 : -1;
    const docs = await db
      .collection(MONGO_COLLECTIONS.enquiries)
      .find(filter)
      .sort({ created_at: sortDir })
      .limit(limit)
      .toArray();
    let rows = docs.map(stripMongoId);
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

  if (provider === 'supabase') {
    const supabase = getSupabaseServiceClient();
    let query = supabase.from('manufacturing_projects').select('*');
    if (status && status !== 'all') query = query.eq('enquiry_status', status);
    query = query.order('created_at', { ascending: sort === 'oldest' });
    const { data, error } = await query.limit(limit);
    if (error) throw error;
    let rows = data || [];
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
          .some((field) => field.toLowerCase().includes(normalizedSearch))
      );
    }
    return { provider, enquiries: rows };
  }

  return { provider: 'none', enquiries: null };
}

export async function getEnquiryById(id) {
  const provider = getAdminDataProviderName();
  if (provider === 'mongodb') {
    const db = await getMongoDb();
    const doc = await db.collection(MONGO_COLLECTIONS.enquiries).findOne({ id });
    return { provider, enquiry: stripMongoId(doc) };
  }
  if (provider === 'supabase') {
    const supabase = getSupabaseServiceClient();
    const { data, error } = await supabase
      .from('manufacturing_projects')
      .select('*')
      .eq('id', id)
      .single();
    if (error) return { provider, enquiry: null };
    return { provider, enquiry: data };
  }
  return { provider: 'none', enquiry: null };
}

export async function listCommunicationLogs(projectId) {
  const provider = getAdminDataProviderName();
  if (provider === 'mongodb') {
    const db = await getMongoDb();
    const docs = await db
      .collection(MONGO_COLLECTIONS.communicationLogs)
      .find({ project_id: projectId })
      .sort({ created_at: -1 })
      .toArray();
    return { provider, logs: docs.map(stripMongoId) };
  }
  if (provider === 'supabase') {
    const supabase = getSupabaseServiceClient();
    const { data, error } = await supabase
      .from('communication_logs')
      .select('*')
      .eq('project_id', projectId)
      .order('created_at', { ascending: false });
    if (error) return { provider, logs: [] };
    return { provider, logs: data || [] };
  }
  return { provider: 'none', logs: null };
}

export async function findCommunicationLogByKey(idempotencyKey) {
  const provider = getAdminDataProviderName();
  if (provider === 'mongodb') {
    const db = await getMongoDb();
    const doc = await db
      .collection(MONGO_COLLECTIONS.communicationLogs)
      .findOne({ idempotency_key: idempotencyKey });
    return stripMongoId(doc);
  }
  if (provider === 'supabase') {
    const supabase = getSupabaseServiceClient();
    const { data } = await supabase
      .from('communication_logs')
      .select('id, status')
      .eq('idempotency_key', idempotencyKey)
      .maybeSingle();
    return data || null;
  }
  return null;
}

export async function insertCommunicationLog(entry) {
  const provider = getAdminDataProviderName();
  const record = {
    ...entry,
    id: entry.id || crypto.randomUUID(),
    created_at: entry.created_at || new Date().toISOString(),
  };
  if (provider === 'mongodb') {
    const db = await getMongoDb();
    await db.collection(MONGO_COLLECTIONS.communicationLogs).insertOne({ ...record });
    return record;
  }
  if (provider === 'supabase') {
    const supabase = getSupabaseServiceClient();
    const { data } = await supabase
      .from('communication_logs')
      .insert(entry)
      .select('*')
      .single();
    return data || record;
  }
  return null;
}

export async function getSettingDocument(settingKey) {
  const provider = getAdminDataProviderName();
  if (provider === 'mongodb') {
    const db = await getMongoDb();
    const doc = await db
      .collection(MONGO_COLLECTIONS.businessSettings)
      .findOne({ setting_key: settingKey });
    return { provider, value: doc?.setting_value || null };
  }
  if (provider === 'supabase') {
    const supabase = getSupabaseServiceClient();
    const { data } = await supabase
      .from('business_settings')
      .select('setting_value')
      .eq('setting_key', settingKey)
      .maybeSingle();
    return { provider, value: data?.setting_value || null };
  }
  return { provider: 'none', value: null };
}

export async function upsertSettingDocument({ settingKey, settingValue, updatedBy, updatedAt }) {
  const provider = getAdminDataProviderName();
  const timestamp = updatedAt || new Date().toISOString();
  if (provider === 'mongodb') {
    const db = await getMongoDb();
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
  if (provider === 'supabase') {
    const supabase = getSupabaseServiceClient();
    const { error } = await supabase
      .from('business_settings')
      .upsert(
        {
          setting_key: settingKey,
          setting_value: settingValue,
          updated_by: updatedBy,
          updated_at: timestamp,
        },
        { onConflict: 'setting_key' }
      );
    return { provider, error: error || null };
  }
  return { provider: 'none', error: new Error('Database not configured') };
}
