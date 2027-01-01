import crypto from 'crypto';
import { getMongoClient, serializeDoc, serializeDocs } from './mongodb.js';

function isTransactionUnsupportedError(err) {
  const msg = String(err?.message || '');
  return (
    err?.code === 20 ||
    msg.includes('Transaction numbers are only allowed on a replica set') ||
    msg.includes('sessions are not supported')
  );
}

function escapeRegex(str) {
  return str.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

// ============================================================================
// RFQ & Manufacturing Passport Repositories
// ============================================================================
export async function createRfqWithPassport(db, rfqData, referenceNumber, projectReference) {
  const nowIso = new Date().toISOString();
  const enquiryId = crypto.randomUUID();
  const projectId = crypto.randomUUID();

  const enquiryDoc = {
    id: enquiryId,
    reference_number: referenceNumber,
    company_name: rfqData.company_name,
    contact_person: rfqData.contact_person,
    business_email: rfqData.business_email,
    phone_number: rfqData.phone_number,
    product_sku: rfqData.product_sku,
    product_name: rfqData.product_name,
    product_category: rfqData.product_category,
    provisional_quantity: rfqData.provisional_quantity,
    custom_quantity: rfqData.custom_quantity || null,
    customisation_requirements: rfqData.customisation_requirements || null,
    privacy_consent_at: rfqData.privacy_consent_at,
    privacy_policy_version: rfqData.privacy_policy_version,
    marketing_consent: Boolean(rfqData.marketing_consent),
    whatsapp_consent: Boolean(rfqData.whatsapp_consent),
    email_status: 'pending',
    status: 'submitted',
    created_at: nowIso,
    updated_at: nowIso,
  };

  const estimatedQuantityLabel =
    rfqData.provisional_quantity === 'custom'
      ? rfqData.custom_quantity || 'Custom'
      : `${Number(rfqData.provisional_quantity).toLocaleString('en-IN')} units`;

  const passportDoc = {
    id: projectId,
    project_reference: projectReference,
    enquiry_id: enquiryId,
    company_name: rfqData.company_name,
    contact_person: rfqData.contact_person,
    business_email: rfqData.business_email,
    phone_number: rfqData.phone_number,
    division: rfqData.division || rfqData.product_category,
    product_sku: rfqData.product_sku,
    product_name: rfqData.product_name,
    material_preference: rfqData.material_preference || '',
    dimensions: rfqData.dimensions || '',
    colour_preference: rfqData.colour_preference || '',
    branding_requirements: rfqData.branding_requirements || '',
    hardware_closure: rfqData.hardware_closure || '',
    estimated_quantity: estimatedQuantityLabel,
    technical_requirements: rfqData.customisation_requirements || '',
    whatsapp_consent: Boolean(rfqData.whatsapp_consent),
    product_url: rfqData.product_url || null,
    product_image: rfqData.product_image || null,
    email_draft: rfqData.email_draft || null,
    whatsapp_draft: rfqData.whatsapp_draft || null,
    spec_document_url: null,
    sample_approval_status: 'pending',
    quotation_status: 'pending',
    enquiry_status: 'new',
    assigned_admin_id: null,
    assigned_admin_name: null,
    revision_history: [
      {
        timestamp: nowIso,
        event: 'Enquiry & Manufacturing Passport created via ARMANO Manufacturing Desk',
        actor: 'Buyer Submission',
      },
    ],
    created_at: nowIso,
    updated_at: nowIso,
  };

  const consentDocs = [
    {
      id: crypto.randomUUID(),
      consent_type: 'rfq_privacy',
      essential_accepted: true,
      analytics_accepted: false,
      policy_version: rfqData.privacy_policy_version,
      subject_reference: projectReference,
      created_at: nowIso,
    },
    ...(rfqData.marketing_consent
      ? [
          {
            id: crypto.randomUUID(),
            consent_type: 'rfq_marketing',
            essential_accepted: true,
            analytics_accepted: true,
            policy_version: rfqData.privacy_policy_version,
            subject_reference: projectReference,
            created_at: nowIso,
          },
        ]
      : []),
    ...(rfqData.whatsapp_consent
      ? [
          {
            id: crypto.randomUUID(),
            consent_type: 'rfq_whatsapp',
            essential_accepted: true,
            analytics_accepted: false,
            policy_version: rfqData.privacy_policy_version,
            subject_reference: projectReference,
            created_at: nowIso,
          },
        ]
      : []),
  ];

  const client = await getMongoClient();
  if (client) {
    const session = client.startSession();
    try {
      await session.withTransaction(async () => {
        await db.collection('rfq_enquiries').insertOne(enquiryDoc, { session });
        await db.collection('manufacturing_projects').insertOne(passportDoc, { session });
        await db.collection('consent_records').insertMany(consentDocs, { session });
      });
      return { enquiry: serializeDoc(enquiryDoc), passport: serializeDoc(passportDoc) };
    } catch (err) {
      if (!isTransactionUnsupportedError(err)) {
        throw err;
      }
    } finally {
      await session.endSession();
    }
  }

  try {
    await db.collection('rfq_enquiries').insertOne(enquiryDoc);
    await db.collection('manufacturing_projects').insertOne(passportDoc);
    await db.collection('consent_records').insertMany(consentDocs);
    return { enquiry: serializeDoc(enquiryDoc), passport: serializeDoc(passportDoc) };
  } catch (err) {
    await db.collection('consent_records').deleteMany({ subject_reference: projectReference }).catch(() => {});
    await db.collection('manufacturing_projects').deleteOne({ id: projectId }).catch(() => {});
    await db.collection('rfq_enquiries').deleteOne({ id: enquiryId }).catch(() => {});
    throw err;
  }
}

export async function updateRfqEmailStatus(db, referenceNumber, emailStatus) {
  await db.collection('rfq_enquiries').updateOne(
    { reference_number: referenceNumber },
    { $set: { email_status: emailStatus, updated_at: new Date().toISOString() } }
  );
}

export async function insertCommunicationLogsIfAbsent(db, entries = []) {
  if (!db || !Array.isArray(entries) || entries.length === 0) return;
  const nowIso = new Date().toISOString();
  await Promise.all(
    entries.map((entry) =>
      db.collection('communication_logs').updateOne(
        { idempotency_key: entry.idempotency_key },
        {
          $setOnInsert: {
            id: entry.id || crypto.randomUUID(),
            created_at: entry.created_at || nowIso,
            ...entry,
          },
        },
        { upsert: true }
      )
    )
  );
}

function buildPassportFilter({ status = '', q = '' }) {
  const filter = {};
  if (status && status !== 'all') {
    filter.enquiry_status = status;
  }
  const search = String(q || '').trim();
  if (search) {
    const regex = { $regex: escapeRegex(search), $options: 'i' };
    filter.$or = [
      { project_reference: regex },
      { company_name: regex },
      { contact_person: regex },
      { business_email: regex },
      { product_sku: regex },
      { product_name: regex },
    ];
  }
  return filter;
}

export async function listPassports(db, { status = 'all', q = '', sort = 'newest', page = 1, limit = 50 } = {}) {
  const filter = buildPassportFilter({ status, q });
  const safeLimit = Math.min(Math.max(1, Number(limit) || 50), 250);
  const safePage = Math.max(1, Number(page) || 1);
  const skip = (safePage - 1) * safeLimit;
  const sortDir = sort === 'oldest' ? 1 : -1;

  const col = db.collection('manufacturing_projects');
  const [rows, total] = await Promise.all([
    col.find(filter).sort({ created_at: sortDir }).skip(skip).limit(safeLimit).toArray(),
    col.countDocuments(filter),
  ]);

  return {
    enquiries: serializeDocs(rows),
    pagination: {
      page: safePage,
      limit: safeLimit,
      total,
      totalPages: Math.max(1, Math.ceil(total / safeLimit)),
    },
  };
}

export async function exportPassports(db, { status = 'all', q = '', limit = 5000 } = {}) {
  const filter = buildPassportFilter({ status, q });
  const rows = await db
    .collection('manufacturing_projects')
    .find(filter)
    .sort({ created_at: -1 })
    .limit(limit)
    .toArray();
  return serializeDocs(rows);
}

export async function getPassportWithNotes(db, id) {
  const project = await db.collection('manufacturing_projects').findOne({ id });
  if (!project) return null;

  const notes = await db
    .collection('internal_notes')
    .find({ project_id: project.id })
    .sort({ created_at: -1 })
    .toArray();

  return {
    project: serializeDoc(project),
    notes: serializeDocs(notes),
  };
}

export async function updatePassport(db, id, updates, actorLabel) {
  const col = db.collection('manufacturing_projects');
  const existing = await col.findOne({ id });
  if (!existing) return null;

  const changes = [];
  const setFields = { updated_at: new Date().toISOString() };

  if (updates.enquiry_status !== undefined && updates.enquiry_status !== existing.enquiry_status) {
    setFields.enquiry_status = updates.enquiry_status;
    changes.push(`Enquiry status: ${existing.enquiry_status} → ${updates.enquiry_status}`);
  }
  if (
    updates.sample_approval_status !== undefined &&
    updates.sample_approval_status !== existing.sample_approval_status
  ) {
    setFields.sample_approval_status = updates.sample_approval_status;
    changes.push(`Sample status: ${existing.sample_approval_status} → ${updates.sample_approval_status}`);
  }
  if (updates.quotation_status !== undefined && updates.quotation_status !== existing.quotation_status) {
    setFields.quotation_status = updates.quotation_status;
    changes.push(`Quotation status: ${existing.quotation_status} → ${updates.quotation_status}`);
  }
  if (updates.assigned_admin_name !== undefined) {
    const nextAssignee = updates.assigned_admin_name || null;
    if (nextAssignee !== (existing.assigned_admin_name || null)) {
      setFields.assigned_admin_name = nextAssignee;
      changes.push(`Assigned to: ${nextAssignee || 'Unassigned'}`);
    }
  }

  const updateOp = { $set: setFields };
  if (changes.length > 0) {
    updateOp.$push = {
      revision_history: {
        $each: [
          {
            timestamp: new Date().toISOString(),
            event: changes.join(' | '),
            actor: actorLabel,
          },
        ],
        $position: 0,
        $slice: 50,
      },
    };
  }

  const updated = await col.findOneAndUpdate({ id }, updateOp, { returnDocument: 'after' });

  if (setFields.enquiry_status && existing.enquiry_id) {
    await db.collection('rfq_enquiries').updateOne(
      { id: existing.enquiry_id },
      { $set: { status: setFields.enquiry_status, updated_at: setFields.updated_at } }
    );
  }

  return {
    project: serializeDoc(updated),
    changes,
  };
}

export async function addPassportNote(db, projectId, { adminId, adminName, noteText }) {
  const project = await db.collection('manufacturing_projects').findOne({ id: projectId });
  if (!project) return null;

  const noteDoc = {
    id: crypto.randomUUID(),
    project_id: projectId,
    admin_id: adminId || null,
    admin_name: adminName,
    note_text: noteText,
    created_at: new Date().toISOString(),
  };

  await db.collection('internal_notes').insertOne(noteDoc);
  return { project: serializeDoc(project), note: serializeDoc(noteDoc) };
}

export async function deletePassport(db, id) {
  const project = await db.collection('manufacturing_projects').findOne({ id });
  if (!project) return null;

  await db.collection('internal_notes').deleteMany({ project_id: id });
  await db.collection('manufacturing_projects').deleteOne({ id });
  if (project.enquiry_id) {
    await db.collection('rfq_enquiries').deleteOne({ id: project.enquiry_id });
  }
  return serializeDoc(project);
}

// ============================================================================
// Products & Categories Repositories
// ============================================================================
export async function listProducts(db, { publishedOnly = false, categorySlug = null } = {}) {
  const filter = {};
  if (publishedOnly) filter.is_published = true;
  if (categorySlug) filter.category_slug = categorySlug;

  const docs = await db
    .collection('products')
    .find(filter)
    .sort({ display_order: 1, sku: 1 })
    .toArray();
  return serializeDocs(docs);
}

export async function countProducts(db) {
  return db.collection('products').countDocuments({});
}

export async function getProductById(db, id) {
  const doc = await db.collection('products').findOne({ id });
  return serializeDoc(doc);
}

export async function getProductBySlug(db, slug, { publishedOnly = false } = {}) {
  const filter = { slug };
  if (publishedOnly) filter.is_published = true;
  const doc = await db.collection('products').findOne(filter);
  return serializeDoc(doc);
}

export async function getProductBySku(db, sku, { publishedOnly = false } = {}) {
  const filter = { sku: String(sku || '').toUpperCase() };
  if (publishedOnly) filter.is_published = true;
  const doc = await db.collection('products').findOne(filter);
  return serializeDoc(doc);
}

export async function seedCatalogue(db, masterProducts, masterCategories = []) {
  const nowIso = new Date().toISOString();

  if (Array.isArray(masterCategories) && masterCategories.length > 0) {
    const catOps = masterCategories.map((c, idx) => ({
      updateOne: {
        filter: { slug: c.slug },
        update: {
          $setOnInsert: {
            id: crypto.randomUUID(),
            slug: c.slug,
            name: c.name || c.title,
            description: c.description || '',
            display_order: c.display_order ?? idx + 1,
            is_published: c.is_published !== false,
            created_at: nowIso,
            updated_at: nowIso,
          },
        },
        upsert: true,
      },
    }));
    await db.collection('categories').bulkWrite(catOps, { ordered: false });
  }

  const ops = masterProducts.map((p, index) => ({
    updateOne: {
      filter: { sku: p.sku },
      update: {
        $setOnInsert: {
          id: crypto.randomUUID(),
          sku: p.sku,
          slug: p.slug,
          title: p.workingName || p.name || p.title,
          working_name: p.workingName || p.name || p.title,
          category_slug: p.category || 'cosmetic-pouches',
          category_name: p.categoryName || 'Cosmetic & Skincare Pouches',
          silhouette_family: p.silhouetteFamily || p.silhouette || '',
          short_description: p.shortDescription || '',
          description: p.description || '',
          hero_image: p.heroImage,
          gallery: p.gallery || [p.heroImage],
          dimensions: p.dimensions || 'Owner confirmation required',
          material_options: p.observedAppearance || p.observedFinishes || [],
          closure_type: p.observedHardware || p.hardware || 'Owner confirmation required',
          colour_options: p.colourOptions || ['Custom / Pantone Confirmed'],
          branding_methods: p.brandingOptions || [],
          customisation_options: p.clientConfirmedSpecs || [],
          moq: p.moq || 'Owner confirmation required (provisional 10k / 20k / 50k)',
          sampling_availability: p.samplingAvailability || 'Available (subject to confirmation)',
          production_lead_time: p.productionLeadTime || 'Owner confirmation required',
          technical_notes: p.visualObservation || '',
          missing_specs: p.missingSpecs || '',
          source_document: p.sourceDocument || 'ARMANO MANUFACTURER.pdf',
          source_page: p.sourcePage || '',
          is_3d_enabled: Boolean(p.is3DEnabled),
          three_d_status: p.threeDStatus || null,
          is_published: true,
          display_order: index + 1,
          created_at: nowIso,
          updated_at: nowIso,
        },
      },
      upsert: true,
    },
  }));

  if (ops.length > 0) {
    await db.collection('products').bulkWrite(ops, { ordered: false });
  }
  return ops.length;
}

export async function createProduct(db, payload) {
  const nowIso = new Date().toISOString();
  const col = db.collection('products');

  const existing = await col.findOne({ $or: [{ sku: payload.sku }, { slug: payload.slug }] });
  if (existing) {
    const err = new Error('A product with this SKU or slug already exists.');
    err.code = 'CONFLICT';
    throw err;
  }

  const totalCount = await col.countDocuments({});
  const doc = {
    id: crypto.randomUUID(),
    sku: payload.sku,
    slug: payload.slug,
    title: payload.title,
    working_name: payload.title,
    category_slug: payload.category_slug,
    category_name: payload.category_name,
    silhouette_family: payload.silhouette_family || '',
    short_description: payload.short_description || '',
    description: payload.description || '',
    hero_image: payload.hero_image,
    gallery: payload.gallery || [payload.hero_image],
    dimensions: payload.dimensions || 'Owner confirmation required',
    material_options: payload.material_options || [],
    closure_type: payload.closure_type || 'Owner confirmation required',
    colour_options: payload.colour_options || ['Custom / Pantone Confirmed'],
    branding_methods: payload.branding_methods || [],
    customisation_options: payload.customisation_options || [],
    moq: payload.moq || 'Owner confirmation required',
    sampling_availability: payload.sampling_availability || 'Subject to confirmation',
    production_lead_time: payload.production_lead_time || 'Owner confirmation required',
    technical_notes: payload.technical_notes || '',
    missing_specs: payload.missing_specs || '',
    is_3d_enabled: Boolean(payload.is_3d_enabled),
    three_d_status: payload.three_d_status || null,
    is_published: payload.is_published !== false,
    display_order: payload.display_order ?? totalCount + 1,
    created_at: nowIso,
    updated_at: nowIso,
  };

  await col.insertOne(doc);
  return serializeDoc(doc);
}

export async function updateProduct(db, id, updates) {
  const setFields = { ...updates, updated_at: new Date().toISOString() };
  if (typeof updates.title === 'string') {
    setFields.working_name = updates.title;
  }
  const updated = await db.collection('products').findOneAndUpdate(
    { id },
    { $set: setFields },
    { returnDocument: 'after' }
  );
  return serializeDoc(updated);
}

export async function deleteProduct(db, id) {
  const deleted = await db.collection('products').findOneAndDelete({ id });
  return serializeDoc(deleted);
}

export async function listCategories(db, { publishedOnly = false } = {}) {
  const filter = publishedOnly ? { is_published: true } : {};
  const docs = await db.collection('categories').find(filter).sort({ display_order: 1 }).toArray();
  return serializeDocs(docs);
}

export async function createCategory(db, payload) {
  const nowIso = new Date().toISOString();
  const col = db.collection('categories');
  const existing = await col.findOne({ slug: payload.slug });
  if (existing) {
    const err = new Error('A category with this slug already exists.');
    err.code = 'CONFLICT';
    throw err;
  }
  const doc = {
    id: crypto.randomUUID(),
    slug: payload.slug,
    name: payload.name,
    description: payload.description || '',
    display_order: payload.display_order ?? 10,
    is_published: payload.is_published !== false,
    created_at: nowIso,
    updated_at: nowIso,
  };
  await col.insertOne(doc);
  return serializeDoc(doc);
}

export async function updateCategory(db, id, updates) {
  const updated = await db.collection('categories').findOneAndUpdate(
    { id },
    { $set: { ...updates, updated_at: new Date().toISOString() } },
    { returnDocument: 'after' }
  );
  return serializeDoc(updated);
}

export async function deleteCategory(db, id) {
  const deleted = await db.collection('categories').findOneAndDelete({ id });
  return serializeDoc(deleted);
}

// ============================================================================
// Admin, Sessions, Audit & Overview Repositories
// ============================================================================
export async function findAdminByEmail(db, email) {
  const doc = await db.collection('admins').findOne({ email: String(email || '').trim().toLowerCase() });
  return serializeDoc(doc);
}

export async function incrementAdminFailedLogin(db, adminId, maxAttempts = 5, lockMinutes = 15) {
  const now = new Date();
  const lockDate = new Date(now.getTime() + lockMinutes * 60 * 1000).toISOString();

  const updated = await db.collection('admins').findOneAndUpdate(
    { id: adminId },
    [
      {
        $set: {
          failed_attempts: { $add: [{ $ifNull: ['$failed_attempts', 0] }, 1] },
          updated_at: now.toISOString(),
        },
      },
      {
        $set: {
          locked_until: {
            $cond: [{ $gte: ['$failed_attempts', maxAttempts] }, lockDate, '$locked_until'],
          },
        },
      },
    ],
    { returnDocument: 'after' }
  );
  return serializeDoc(updated);
}

export async function resetAdminLoginState(db, adminId) {
  const nowIso = new Date().toISOString();
  await db.collection('admins').updateOne(
    { id: adminId },
    { $set: { failed_attempts: 0, locked_until: null, last_login_at: nowIso, updated_at: nowIso } }
  );
}

export async function createAdminSessionRecord(db, { adminId, tokenHash, expiresAt, ipHash, userAgent }) {
  const doc = {
    id: crypto.randomUUID(),
    admin_id: adminId,
    token_hash: tokenHash,
    expires_at: expiresAt instanceof Date ? expiresAt : new Date(expiresAt),
    ip_hash: ipHash || null,
    user_agent: userAgent || '',
    created_at: new Date().toISOString(),
  };
  await db.collection('admin_sessions').insertOne(doc);
  return serializeDoc(doc);
}

export async function findActiveSessionWithAdmin(db, tokenHash) {
  const session = await db.collection('admin_sessions').findOne({ token_hash: tokenHash });
  if (!session) return null;

  if (new Date(session.expires_at) <= new Date()) {
    await db.collection('admin_sessions').deleteOne({ id: session.id });
    return null;
  }

  const admin = await db.collection('admins').findOne(
    { id: session.admin_id },
    { projection: { password_hash: 0 } }
  );
  if (!admin || !admin.is_active) return null;

  return {
    ...serializeDoc(admin),
    sessionId: session.id,
  };
}

export async function deleteAdminSessionById(db, sessionId) {
  await db.collection('admin_sessions').deleteOne({ id: sessionId });
}

export async function logAuditEvent(
  db,
  { adminId = null, adminEmail = null, action, resourceType, resourceId = null, details = {}, ipHash = null }
) {
  const doc = {
    id: crypto.randomUUID(),
    admin_id: adminId,
    admin_email: adminEmail,
    action,
    resource_type: resourceType,
    resource_id: resourceId ? String(resourceId) : null,
    details,
    ip_hash: ipHash,
    created_at: new Date().toISOString(),
  };
  await db.collection('admin_audit_events').insertOne(doc);
  return serializeDoc(doc);
}

export async function getOverviewStats(db, fallbackProductCount = 13) {
  const [statusAgg, totalProducts, pageViews, topSkuAgg, recentAudit] = await Promise.all([
    db
      .collection('manufacturing_projects')
      .aggregate([{ $group: { _id: '$enquiry_status', count: { $sum: 1 } } }])
      .toArray(),
    db.collection('products').countDocuments({}),
    db.collection('analytics_events').countDocuments({ event_type: 'page_view' }),
    db
      .collection('analytics_events')
      .aggregate([
        { $match: { event_type: 'product_view', product_sku: { $nin: [null, ''] } } },
        { $group: { _id: '$product_sku', views: { $sum: 1 } } },
        { $sort: { views: -1 } },
        { $limit: 5 },
        { $project: { _id: 0, sku: '$_id', views: 1 } },
      ])
      .toArray(),
    db.collection('admin_audit_events').find({}).sort({ created_at: -1 }).limit(25).toArray(),
  ]);

  const statusCounts = {
    total: 0,
    new: 0,
    reviewing: 0,
    contacted: 0,
    qualified: 0,
    quotation_sent: 0,
    negotiation: 0,
    converted: 0,
    closed: 0,
    spam: 0,
  };

  for (const bucket of statusAgg) {
    statusCounts.total += bucket.count;
    if (bucket._id && Object.prototype.hasOwnProperty.call(statusCounts, bucket._id)) {
      statusCounts[bucket._id] = bucket.count;
    }
  }

  const productCount = totalProducts > 0 ? totalProducts : fallbackProductCount;
  const conversionRate =
    pageViews > 0 ? Number(((statusCounts.total / pageViews) * 100).toFixed(2)) : null;

  return {
    enquiries: statusCounts,
    catalogueProducts: productCount,
    dbProductsSeeded: totalProducts > 0,
    analytics: {
      configured: true,
      totalPageViews: pageViews,
      topProducts: topSkuAgg,
      conversionRate,
    },
    recentAuditEvents: serializeDocs(recentAudit),
  };
}

// ============================================================================
// Settings, Analytics & Consent Repositories
// ============================================================================
export const DEFAULT_RFQ_DROPDOWN_OPTIONS = {
  divisions: [
    'Cosmetic & Skincare Pouches',
    'Tote Bags & Carry-Alls',
    'Corporate & Luxury Gifting',
    'Custom OEM / ODM Manufacturing',
  ],
  materials: [
    'Smooth Matte PU / Vegan Leatherette',
    'Pebble-Grain Vegan Leather',
    'Heavyweight Cotton Canvas / Woven',
    'Quilted / Lofted Puffer',
    'Velvet / Satin / Gifting Textile',
    'Transparent TPU / PVC Trim',
    'To Be Advised During Physical Sampling',
  ],
  branding: [
    'Blind Debossing',
    'Metallic Foil Stamping',
    'Screen / Transfer Printing',
    'Woven Label / Metal Logo Plaque',
    'Unbranded / Plain Finish',
    'Multiple / To Be Confirmed',
  ],
  hardware: [
    'Champagne Gold Coil Zipper & Puller',
    'Brushed Nickel Metal Zipper',
    'Dyed-to-Match Nylon Coil',
    'Dual-Slider Wrap-Around Closure',
    'Magnetic Snap / Drawstring',
    'Custom Tooling Puller (Subject to MOQ)',
  ],
  quantities: ['10000', '20000', '50000'],
};

export const DEFAULT_BUSINESS_SETTINGS = {
  business_name: 'ARMANO',
  legal_entity_name: '[VERIFIED LEGAL ENTITY NAME — OWNER CONFIRMATION REQUIRED]',
  contact_phone: '+91 8591897469',
  contact_email: 'armanoindustries@gmail.com',
  address: 'Sion-Dharavi Industrial Facility, Mumbai, Maharashtra, India',
  operating_hours: 'Monday – Saturday, 10:00 AM – 7:00 PM IST',
  gstin: '[GSTIN — OWNER CONFIRMATION REQUIRED]',
  policy_status: 'Draft — Pending Legal & Owner Sign-Off',
  notifications_enabled: false,
  rfq_dropdown_options: DEFAULT_RFQ_DROPDOWN_OPTIONS,
};

export async function getBusinessSettings(db) {
  if (!db) {
    return {
      ...DEFAULT_BUSINESS_SETTINGS,
      rfq_dropdown_options: { ...DEFAULT_RFQ_DROPDOWN_OPTIONS },
    };
  }
  const doc = await db.collection('business_settings').findOne({ setting_key: 'company_profile' });
  const merged = doc?.setting_value
    ? { ...DEFAULT_BUSINESS_SETTINGS, ...doc.setting_value }
    : { ...DEFAULT_BUSINESS_SETTINGS };
  merged.rfq_dropdown_options = {
    ...DEFAULT_RFQ_DROPDOWN_OPTIONS,
    ...(merged.rfq_dropdown_options || {}),
  };
  return merged;
}

// ============================================================================
// Custom Client Design & File Attachment Repositories
// ============================================================================
export async function createCustomDesignWithPassport(
  db,
  designData,
  files = [],
  designReference,
  projectReference
) {
  const nowIso = new Date().toISOString();
  const designId = crypto.randomUUID();
  const projectId = crypto.randomUUID();

  const fileDocs = files.map((f) => ({
    id: crypto.randomUUID(),
    design_id: designId,
    project_id: projectId,
    filename: f.filename,
    mime_type: f.mimeType,
    size_bytes: f.sizeBytes,
    content: f.buffer,
    created_at: nowIso,
  }));

  const fileMeta = fileDocs.map((f) => ({
    id: f.id,
    filename: f.filename,
    mime_type: f.mime_type,
    size_bytes: f.size_bytes,
  }));

  const designDoc = {
    id: designId,
    design_reference: designReference,
    project_id: projectId,
    project_reference: projectReference,
    design_title: designData.design_title,
    product_category: designData.product_category,
    company_name: designData.company_name,
    contact_person: designData.contact_person,
    business_email: designData.business_email,
    phone_number: designData.phone_number,
    material_preference: designData.material_preference || '',
    dimensions: designData.dimensions || '',
    colour_preference: designData.colour_preference || '',
    branding_requirements: designData.branding_requirements || '',
    hardware_closure: designData.hardware_closure || '',
    estimated_quantity: designData.estimated_quantity,
    design_description: designData.design_description,
    files: fileMeta,
    privacy_consent_at: designData.privacy_consent_at,
    privacy_policy_version: designData.privacy_policy_version,
    marketing_consent: Boolean(designData.marketing_consent),
    email_status: 'pending',
    status: 'submitted',
    created_at: nowIso,
    updated_at: nowIso,
  };

  const passportDoc = {
    id: projectId,
    project_reference: projectReference,
    enquiry_id: designId,
    company_name: designData.company_name,
    contact_person: designData.contact_person,
    business_email: designData.business_email,
    phone_number: designData.phone_number,
    division: 'Custom Client Design',
    product_sku: 'CUSTOM-DESIGN',
    product_name: designData.design_title,
    material_preference: designData.material_preference || '',
    dimensions: designData.dimensions || '',
    colour_preference: designData.colour_preference || '',
    branding_requirements: designData.branding_requirements || '',
    hardware_closure: designData.hardware_closure || '',
    estimated_quantity: designData.estimated_quantity,
    technical_requirements: designData.design_description,
    spec_document_url: fileMeta[0] ? `/api/admin/designs/${fileMeta[0].id}` : null,
    design_files: fileMeta,
    sample_approval_status: 'pending',
    quotation_status: 'pending',
    enquiry_status: 'new',
    assigned_admin_id: null,
    assigned_admin_name: null,
    revision_history: [
      {
        timestamp: nowIso,
        event: `Custom Client Design "${designData.design_title}" submitted (${fileMeta.length} attachment(s))`,
        actor: 'Buyer Submission',
      },
    ],
    created_at: nowIso,
    updated_at: nowIso,
  };

  const consentDocs = [
    {
      id: crypto.randomUUID(),
      consent_type: 'rfq_privacy',
      essential_accepted: true,
      analytics_accepted: false,
      policy_version: designData.privacy_policy_version,
      subject_reference: projectReference,
      created_at: nowIso,
    },
    ...(designData.marketing_consent
      ? [
          {
            id: crypto.randomUUID(),
            consent_type: 'rfq_marketing',
            essential_accepted: true,
            analytics_accepted: true,
            policy_version: designData.privacy_policy_version,
            subject_reference: projectReference,
            created_at: nowIso,
          },
        ]
      : []),
  ];

  try {
    if (fileDocs.length > 0) {
      await db.collection('custom_design_files').insertMany(fileDocs);
    }
    await db.collection('custom_designs').insertOne(designDoc);
    await db.collection('manufacturing_projects').insertOne(passportDoc);
    await db.collection('consent_records').insertMany(consentDocs);
    return { design: serializeDoc(designDoc), passport: serializeDoc(passportDoc) };
  } catch (err) {
    await db.collection('consent_records').deleteMany({ subject_reference: projectReference }).catch(() => {});
    await db.collection('manufacturing_projects').deleteOne({ id: projectId }).catch(() => {});
    await db.collection('custom_designs').deleteOne({ id: designId }).catch(() => {});
    await db.collection('custom_design_files').deleteMany({ design_id: designId }).catch(() => {});
    throw err;
  }
}

export async function updateCustomDesignEmailStatus(db, designReference, emailStatus) {
  await db.collection('custom_designs').updateOne(
    { design_reference: designReference },
    { $set: { email_status: emailStatus, updated_at: new Date().toISOString() } }
  );
}

export async function getCustomDesignFile(db, fileId) {
  const doc = await db.collection('custom_design_files').findOne({ id: fileId });
  return doc || null;
}

export async function upsertBusinessSettings(db, sanitized, updatedBy) {
  const nowIso = new Date().toISOString();
  await db.collection('business_settings').updateOne(
    { setting_key: 'company_profile' },
    {
      $set: {
        setting_key: 'company_profile',
        setting_value: sanitized,
        updated_by: updatedBy,
        updated_at: nowIso,
      },
      $setOnInsert: {
        id: crypto.randomUUID(),
      },
    },
    { upsert: true }
  );
  return { ...DEFAULT_BUSINESS_SETTINGS, ...sanitized };
}

export async function recordAnalyticsEvent(db, { event_type, path, product_sku = null, referrer_domain = null }) {
  const doc = {
    id: crypto.randomUUID(),
    event_type,
    path,
    product_sku,
    referrer_domain,
    created_at: new Date().toISOString(),
  };
  await db.collection('analytics_events').insertOne(doc);
  return doc.id;
}

export async function recordConsent(db, { consent_type, essential_accepted = true, analytics_accepted = false, policy_version, subject_reference = null }) {
  const doc = {
    id: crypto.randomUUID(),
    consent_type,
    essential_accepted: Boolean(essential_accepted),
    analytics_accepted: Boolean(analytics_accepted),
    policy_version,
    subject_reference,
    created_at: new Date().toISOString(),
  };
  await db.collection('consent_records').insertOne(doc);
  return doc.id;
}
