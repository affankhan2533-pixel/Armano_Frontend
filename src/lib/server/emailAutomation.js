import { getMongoDb } from './mongodb.js';

export const DEFAULT_EMAIL_AUTOMATION = {
  confirmation: {
    enabled: false,
    subject: 'ARMANO Quotation Brief Received ({{reference}})',
    body:
      'Dear {{contact_name}},\n\nThank you for submitting your B2B manufacturing brief for {{company_name}} regarding {{sku}} ({{product_name}}).\nEnquiry Reference: {{reference}}\n\nOur Mumbai atelier engineering desk has logged your specifications and will follow up with counter-sampling and costing guidance.\n\nWarm regards,\nARMANO Manufacturing Desk\nSion-Dharavi, Mumbai • +91 8591897469',
  },
  admin_alert: {
    enabled: true,
    subject: '[New RFQ Draft] {{reference}} — {{sku}}: {{product_name}} ({{company_name}})',
    body: 'New B2B RFQ submission {{reference}} from {{company_name}} ({{contact_name}}) for {{sku}}.',
  },
};

export function sanitizeHeaderField(val, maxLen = 220) {
  return String(val || '')
    .replace(/[\r\n]+/g, ' ')
    .trim()
    .slice(0, maxLen);
}

export function sanitizeEmailAutomation(input) {
  const src = input && typeof input === 'object' ? input : {};
  const conf = src.confirmation && typeof src.confirmation === 'object' ? src.confirmation : {};
  const admin = src.admin_alert && typeof src.admin_alert === 'object' ? src.admin_alert : {};

  return {
    confirmation: {
      enabled: Boolean(conf.enabled),
      subject:
        sanitizeHeaderField(conf.subject, 200) || DEFAULT_EMAIL_AUTOMATION.confirmation.subject,
      body:
        String(conf.body ?? DEFAULT_EMAIL_AUTOMATION.confirmation.body)
          .slice(0, 4000)
          .trim() || DEFAULT_EMAIL_AUTOMATION.confirmation.body,
    },
    admin_alert: {
      enabled:
        typeof admin.enabled === 'boolean'
          ? admin.enabled
          : DEFAULT_EMAIL_AUTOMATION.admin_alert.enabled,
      subject:
        sanitizeHeaderField(admin.subject, 200) || DEFAULT_EMAIL_AUTOMATION.admin_alert.subject,
      body:
        String(admin.body ?? DEFAULT_EMAIL_AUTOMATION.admin_alert.body)
          .slice(0, 4000)
          .trim() || DEFAULT_EMAIL_AUTOMATION.admin_alert.body,
    },
  };
}

export function renderEmailTemplate(template, vars = {}) {
  let out = String(template || '');
  const replacements = {
    '{{contact_name}}': String(vars.contact_name || ''),
    '{{company_name}}': String(vars.company_name || ''),
    '{{reference}}': String(vars.reference || ''),
    '{{sku}}': String(vars.sku || ''),
    '{{product_name}}': String(vars.product_name || ''),
  };
  for (const [token, val] of Object.entries(replacements)) {
    out = out.split(token).join(val);
  }
  return out;
}

/**
 * Load persisted email automation settings from MongoDB `business_settings`,
 * or accept an injected mock repository/db for isolated tests.
 */
export async function loadEmailAutomationSettings(dbOrMock = undefined) {
  try {
    if (dbOrMock && typeof dbOrMock.from === 'function') {
      const { data, error } = await dbOrMock
        .from('business_settings')
        .select('setting_value')
        .eq('setting_key', 'email_automation')
        .maybeSingle();
      if (error || !data?.setting_value) {
        return sanitizeEmailAutomation(DEFAULT_EMAIL_AUTOMATION);
      }
      return sanitizeEmailAutomation(data.setting_value);
    }

    const db = dbOrMock && typeof dbOrMock.collection === 'function' ? dbOrMock : await getMongoDb();
    if (!db) return sanitizeEmailAutomation(DEFAULT_EMAIL_AUTOMATION);

    const doc = await db.collection('business_settings').findOne({ setting_key: 'email_automation' });
    if (!doc?.setting_value) {
      return sanitizeEmailAutomation(DEFAULT_EMAIL_AUTOMATION);
    }
    return sanitizeEmailAutomation(doc.setting_value);
  } catch {
    return sanitizeEmailAutomation(DEFAULT_EMAIL_AUTOMATION);
  }
}
