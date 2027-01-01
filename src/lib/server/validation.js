import { products as seedProducts } from '../../data/products.js';

const EMAIL_REGEX =
  /^[a-zA-Z0-9.!#$%&'*+/=?^_`{|}~-]+@[a-zA-Z0-9](?:[a-zA-Z0-9-]{0,61}[a-zA-Z0-9])?(?:\.[a-zA-Z0-9](?:[a-zA-Z0-9-]{0,61}[a-zA-Z0-9])?)+$/;
const PHONE_REGEX = /^[+]?[(]?[0-9]{1,4}[)]?[-\s./0-9]{6,20}$/;
const SKU_REGEX = /^[A-Z0-9][A-Z0-9-]{1,48}$/;
const VALID_QUANTITY_TIERS = ['10000', '20000', '50000', 'custom'];

export const CURRENT_PRIVACY_POLICY_VERSION = 'v1.0-pending-legal';

export const VALID_ENQUIRY_STATUSES = [
  'new',
  'reviewing',
  'contacted',
  'qualified',
  'quotation_sent',
  'negotiation',
  'converted',
  'closed',
  'spam',
];
export const VALID_SAMPLE_STATUSES = [
  'pending',
  'in_sampling',
  'sent',
  'approved',
  'revision_requested',
];
export const VALID_QUOTATION_STATUSES = [
  'pending',
  'drafting',
  'sent',
  'negotiation',
  'approved',
  'declined',
];

export function sanitizeString(val, maxLen = 200) {
  if (typeof val !== 'string') return '';
  return val
    .replace(/[\u0000-\u0008\u000B-\u000C\u000E-\u001F\u007F]/g, '')
    .trim()
    .slice(0, maxLen);
}

export function escapeHtml(str) {
  if (typeof str !== 'string') return '';
  return str
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#039;');
}

export function escapeCsvCell(val) {
  let str = String(val ?? '');
  if (/^[=+\-@\t\r]/.test(str)) {
    str = `'${str}`;
  }
  return `"${str.replace(/"/g, '""')}"`;
}

export function isSafeImagePath(val) {
  if (typeof val !== 'string') return false;
  const trimmed = val.trim();
  if (!trimmed || trimmed.length > 500) return false;
  if (trimmed.startsWith('/')) return !trimmed.startsWith('//');
  try {
    const parsed = new URL(trimmed);
    return parsed.protocol === 'https:' || parsed.protocol === 'http:';
  } catch {
    return false;
  }
}

export function isValidSku(sku) {
  return typeof sku === 'string' && SKU_REGEX.test(sku.trim().toUpperCase());
}

export function isValidEmail(email) {
  return typeof email === 'string' && EMAIL_REGEX.test(email.trim().toLowerCase());
}

export function isValidIdParam(id) {
  if (typeof id !== 'string') return false;
  const trimmed = id.trim();
  return /^[a-fA-F0-9]{24}$/.test(trimmed) || /^[0-9a-fA-F-]{36}$/.test(trimmed) || /^[a-zA-Z0-9_-]{8,64}$/.test(trimmed);
}

export function validateRfqPayload(body, catalogueProducts = null) {
  const errors = {};

  if (!body || typeof body !== 'object' || Array.isArray(body)) {
    return { valid: false, errors: { _general: 'Invalid request payload format.' } };
  }

  const honeypot = body.website || body._hp_confirm;
  if (honeypot && String(honeypot).trim() !== '') {
    return {
      valid: false,
      isBot: true,
      errors: { _general: 'Request rejected by security filter.' },
    };
  }

  const rawCompany = body.company_name;
  if (!rawCompany || typeof rawCompany !== 'string') {
    errors.company_name = 'Company name is required.';
  } else if (sanitizeString(rawCompany, 150).length < 2) {
    errors.company_name = 'Company name must be at least 2 characters.';
  }

  const rawContact = body.contact_person;
  if (!rawContact || typeof rawContact !== 'string') {
    errors.contact_person = 'Contact person name is required.';
  } else if (sanitizeString(rawContact, 100).length < 2) {
    errors.contact_person = 'Contact person name must be at least 2 characters.';
  }

  const rawEmail = body.business_email;
  if (!rawEmail || typeof rawEmail !== 'string') {
    errors.business_email = 'Business email address is required.';
  } else if (!EMAIL_REGEX.test(sanitizeString(rawEmail.toLowerCase(), 255))) {
    errors.business_email = 'Please provide a valid corporate email address.';
  }

  const rawPhone = body.phone_number;
  if (!rawPhone || typeof rawPhone !== 'string') {
    errors.phone_number = 'Contact phone number is required.';
  } else {
    const phone = sanitizeString(rawPhone, 30);
    const digitCount = (phone.match(/\d/g) || []).length;
    if (!PHONE_REGEX.test(phone) || digitCount < 7) {
      errors.phone_number = 'Please provide a valid telephone or WhatsApp number with country code.';
    }
  }

  const rawSku = body.product_sku;
  let resolvedProduct = null;
  const activeCatalogue = Array.isArray(catalogueProducts) ? catalogueProducts : seedProducts;

  if (!rawSku || typeof rawSku !== 'string') {
    errors.product_sku = 'Target product SKU or silhouette selection is required.';
  } else {
    const sku = sanitizeString(rawSku.toUpperCase(), 50);
    if (sku === 'BESPOKE') {
      resolvedProduct = {
        sku: 'BESPOKE',
        name: 'Bespoke Custom Silhouette (From Client Tech-Pack)',
        category: 'Bespoke OEM Service',
      };
    } else {
      const match = activeCatalogue.find(
        (p) => (p.sku || '').toUpperCase() === sku && p.is_published !== false
      );
      if (match) {
        resolvedProduct = {
          sku: match.sku,
          name: match.workingName || match.working_name || match.name || match.title,
          category: match.categoryName || match.category_name || 'Cosmetic & Skincare Pouches',
        };
      } else {
        errors.product_sku = `The selected SKU "${escapeHtml(rawSku)}" is not recognized in our active catalogue.`;
      }
    }
  }

  const rawScale = body.provisional_quantity;
  if (!rawScale || !VALID_QUANTITY_TIERS.includes(String(rawScale))) {
    errors.provisional_quantity = 'Please select a provisional order scale (10,000, 20,000, 50,000, or Custom).';
  }

  let customQuantity = null;
  if (String(rawScale) === 'custom') {
    const rawCustom = body.custom_quantity;
    if (!rawCustom || typeof rawCustom !== 'string' || sanitizeString(rawCustom, 50).length === 0) {
      errors.custom_quantity = 'Please specify your projected batch quantity or programme scope.';
    } else {
      customQuantity = sanitizeString(rawCustom, 50);
    }
  }

  const rawNotes = body.customisation_requirements;
  let notes = null;
  if (rawNotes && typeof rawNotes === 'string') {
    notes = sanitizeString(rawNotes, 2000) || null;
  }

  if (body.privacy_consent !== true && body.privacy_consent !== 'true') {
    errors.privacy_consent = 'Consent to the Privacy Policy is mandatory for processing quotation inquiries.';
  }

  // 11. Marketing & Optional WhatsApp Consent (Separate, Optional, Unchecked by Default)
  const marketingConsent = body.marketing_consent === true || body.marketing_consent === 'true';
  const whatsappConsent = body.whatsapp_consent === true || body.whatsapp_consent === 'true';

  if (Object.keys(errors).length > 0) {
    return { valid: false, errors };
  }

  return {
    valid: true,
    data: {
      company_name: sanitizeString(body.company_name, 150),
      contact_person: sanitizeString(body.contact_person, 100),
      business_email: sanitizeString(body.business_email.toLowerCase(), 255),
      phone_number: sanitizeString(body.phone_number, 30),
      product_sku: resolvedProduct.sku,
      product_name: resolvedProduct.name,
      product_category: resolvedProduct.category,
      provisional_quantity: String(rawScale),
      custom_quantity: customQuantity,
      customisation_requirements: notes,
      division: sanitizeString(body.division || resolvedProduct.category, 100),
      material_preference: sanitizeString(body.material_preference || '', 150),
      dimensions: sanitizeString(body.dimensions || '', 150),
      colour_preference: sanitizeString(body.colour_preference || '', 100),
      branding_requirements: sanitizeString(body.branding_requirements || '', 200),
      hardware_closure: sanitizeString(body.hardware_closure || '', 150),
      privacy_consent_at: new Date().toISOString(),
      privacy_policy_version: CURRENT_PRIVACY_POLICY_VERSION,
      marketing_consent: marketingConsent,
      whatsapp_consent: whatsappConsent,
    },
  };
}

/**
 * Validate incoming Custom Client Design submission payload.
 */
export function validateCustomDesignPayload(body) {
  const errors = {};

  if (!body || typeof body !== 'object' || Array.isArray(body)) {
    return { valid: false, errors: { _general: 'Invalid request payload format.' } };
  }

  const honeypot = body.website || body._hp_confirm;
  if (honeypot && String(honeypot).trim() !== '') {
    return { valid: false, isBot: true, errors: { _general: 'Request rejected by security filter.' } };
  }

  const designTitle = sanitizeString(body.design_title || '', 150);
  if (designTitle.length < 3) {
    errors.design_title = 'Please provide a short title for your design (min 3 characters).';
  }

  const designDescription = sanitizeString(body.design_description || '', 3000);
  if (designDescription.length < 15) {
    errors.design_description = 'Please describe your custom design, structure, and requirements (min 15 characters).';
  }

  const companyName = sanitizeString(body.company_name || '', 150);
  if (companyName.length < 2) {
    errors.company_name = 'Company or brand name is required.';
  }

  const contactPerson = sanitizeString(body.contact_person || '', 100);
  if (contactPerson.length < 2) {
    errors.contact_person = 'Contact person name is required.';
  }

  const email = sanitizeString(String(body.business_email || '').toLowerCase(), 255);
  if (!EMAIL_REGEX.test(email)) {
    errors.business_email = 'Please provide a valid corporate email address.';
  }

  const phone = sanitizeString(body.phone_number || '', 30);
  const digitCount = (phone.match(/\d/g) || []).length;
  if (!PHONE_REGEX.test(phone) || digitCount < 7) {
    errors.phone_number = 'Please provide a valid phone or WhatsApp number with country code.';
  }

  const estimatedQty = sanitizeString(body.estimated_quantity || '', 80);
  if (!estimatedQty) {
    errors.estimated_quantity = 'Please specify your estimated batch quantity.';
  }

  if (body.privacy_consent !== true && body.privacy_consent !== 'true') {
    errors.privacy_consent = 'Consent to the Privacy Policy is mandatory to submit your design.';
  }

  if (Object.keys(errors).length > 0) {
    return { valid: false, errors };
  }

  return {
    valid: true,
    data: {
      design_title: designTitle,
      product_category: sanitizeString(body.product_category || 'Custom Bag / Pouch Design', 120),
      company_name: companyName,
      contact_person: contactPerson,
      business_email: email,
      phone_number: phone,
      material_preference: sanitizeString(body.material_preference || '', 150),
      dimensions: sanitizeString(body.dimensions || '', 150),
      colour_preference: sanitizeString(body.colour_preference || '', 100),
      branding_requirements: sanitizeString(body.branding_requirements || '', 200),
      hardware_closure: sanitizeString(body.hardware_closure || '', 150),
      estimated_quantity: estimatedQty,
      design_description: designDescription,
      privacy_consent_at: new Date().toISOString(),
      privacy_policy_version: CURRENT_PRIVACY_POLICY_VERSION,
      marketing_consent: body.marketing_consent === true || body.marketing_consent === 'true',
    },
  };
}

/**
 * Inspect uploaded file magic bytes to verify genuine PNG/JPEG/WEBP/PDF binary headers.
 */
export function validateDesignFileBuffer(filename, mimeType, buffer) {
  const MAX_FILE_BYTES = 5 * 1024 * 1024;
  if (!buffer || buffer.length === 0) {
    return { valid: false, reason: `File "${filename}" is empty.` };
  }
  if (buffer.length > MAX_FILE_BYTES) {
    return { valid: false, reason: `File "${filename}" exceeds the 5 MB per-file limit.` };
  }

  const safeName = sanitizeString(String(filename || 'design-file').replace(/[^a-zA-Z0-9._-]/g, '_'), 120);
  const lower = safeName.toLowerCase();

  const isPng = buffer.length >= 8 && buffer[0] === 0x89 && buffer[1] === 0x50 && buffer[2] === 0x4e && buffer[3] === 0x47;
  const isJpeg = buffer.length >= 3 && buffer[0] === 0xff && buffer[1] === 0xd8 && buffer[2] === 0xff;
  const isWebp =
    buffer.length >= 12 &&
    buffer.subarray(0, 4).toString('ascii') === 'RIFF' &&
    buffer.subarray(8, 12).toString('ascii') === 'WEBP';
  const isPdf = buffer.length >= 5 && buffer.subarray(0, 5).toString('ascii') === '%PDF-';

  if (lower.endsWith('.png') && isPng) return { valid: true, safeName, mimeType: 'image/png' };
  if ((lower.endsWith('.jpg') || lower.endsWith('.jpeg')) && isJpeg) return { valid: true, safeName, mimeType: 'image/jpeg' };
  if (lower.endsWith('.webp') && isWebp) return { valid: true, safeName, mimeType: 'image/webp' };
  if (lower.endsWith('.pdf') && isPdf) return { valid: true, safeName, mimeType: 'application/pdf' };

  return {
    valid: false,
    reason: `File "${safeName}" (${mimeType || 'unknown'}) is not a valid PNG, JPG, WEBP, or PDF file.`,
  };
}
