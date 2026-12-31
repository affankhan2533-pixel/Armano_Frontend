/**
 * Shared Email Automation Defaults, Sanitization & Loader
 * Uses existing `business_settings` JSONB key `email_automation` (zero DB schema changes).
 */

export const DEFAULT_EMAIL_AUTOMATION = {
  confirmation: {
    enabled: false,
    subject: 'ARMANO Quotation Brief Received ({{reference}})',
    body: [
      'Dear {{contact_name}},',
      '',
      'Thank you for submitting your B2B manufacturing enquiry for {{company_name}}.',
      'Reference: {{reference}}',
      'Product: {{sku}} — {{product_name}}',
      '',
      'Our Mumbai manufacturing desk will review your brief and follow up with sampling and quotation guidance.',
      '',
      'Warm regards,',
      'ARMANO Manufacturing Desk (+91 8591897469)',
    ].join('\n'),
  },
  admin_alert: {
    enabled: false,
    subject: '[New RFQ] {{reference}} — {{sku}} ({{company_name}})',
    body: [
      'A new B2B quotation brief has been logged.',
      '',
      'Reference: {{reference}}',
      'Company: {{company_name}} ({{contact_name}})',
      'Product: {{sku}} — {{product_name}}',
      '',
      'Open /admin to review specifications, priority, and Sales Brief draft.',
    ].join('\n'),
  },
  followup_reminder: {
    enabled: false,
    subject: 'Follow-Up: {{sku}} Manufacturing Brief ({{reference}})',
    body: [
      'Hi {{contact_name}},',
      '',
      'Following up on your enquiry {{reference}} for {{sku}} ({{product_name}}).',
      'Please share any remaining dimensions, branding artwork, or target timeline details so we can prepare your quotation.',
      '',
      'Warm regards,',
      'ARMANO Manufacturing Desk',
    ].join('\n'),
  },
};

export function sanitizeEmailAutomation(input) {
  const safe = {};
  for (const key of ['confirmation', 'admin_alert', 'followup_reminder']) {
    const def = DEFAULT_EMAIL_AUTOMATION[key];
    const src = input && typeof input[key] === 'object' ? input[key] : {};
    safe[key] = {
      enabled: typeof src.enabled === 'boolean' ? src.enabled : def.enabled,
      subject: String(src.subject ?? def.subject).replace(/[\r\n]+/g, ' ').trim().slice(0, 220) || def.subject,
      body: String(src.body ?? def.body).trim().slice(0, 4000) || def.body,
    };
  }
  return safe;
}

export function renderEmailTemplate(template, vars = {}) {
  return String(template || '').replace(/\{\{(\w+)\}\}/g, (_, key) =>
    vars[key] !== undefined && vars[key] !== null ? String(vars[key]) : `{{${key}}}`
  );
}

/**
 * Load persisted email automation settings from `business_settings`.
 * Gracefully falls back to DEFAULT_EMAIL_AUTOMATION when unconfigured or absent.
 */
export async function loadEmailAutomationSettings(supabase) {
  if (!supabase) return sanitizeEmailAutomation(DEFAULT_EMAIL_AUTOMATION);
  try {
    const { data, error } = await supabase
      .from('business_settings')
      .select('setting_value')
      .eq('setting_key', 'email_automation')
      .maybeSingle();
    if (error || !data?.setting_value) {
      return sanitizeEmailAutomation(DEFAULT_EMAIL_AUTOMATION);
    }
    return sanitizeEmailAutomation(data.setting_value);
  } catch {
    return sanitizeEmailAutomation(DEFAULT_EMAIL_AUTOMATION);
  }
}
