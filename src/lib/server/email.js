import { Resend } from 'resend';
import { escapeHtml } from './validation.js';

let cachedResendKey = null;
let cachedResendClient = null;

function sanitizeSubjectHeader(value) {
  return String(value || '').replace(/[\r\n]+/g, ' ').trim().slice(0, 220);
}

const sentAutomaticKeys = new Set();

export function hasAutomaticEmailBeenSent(idempotencyKey) {
  return Boolean(idempotencyKey && sentAutomaticKeys.has(idempotencyKey));
}

function markAutomaticEmailSent(idempotencyKey) {
  if (!idempotencyKey) return;
  sentAutomaticKeys.add(idempotencyKey);
  if (sentAutomaticKeys.size > 5000) {
    const first = sentAutomaticKeys.values().next().value;
    sentAutomaticKeys.delete(first);
  }
}

function getResendClient(apiKey) {
  if (!apiKey) return null;
  if (cachedResendClient && cachedResendKey === apiKey) {
    return cachedResendClient;
  }
  cachedResendKey = apiKey;
  cachedResendClient = new Resend(apiKey);
  return cachedResendClient;
}

/**
 * Dispatch procurement notification email for a saved RFQ.
 * Accepts either a settings document directly or an options object `{ settings, customSubject, idempotencyKey, forceRetry, resendClient }`.
 */
export async function sendRfqNotificationEmail(rfqData, referenceNumber, settingsOrOptions = null) {
  const isOptionsBag =
    settingsOrOptions &&
    typeof settingsOrOptions === 'object' &&
    ('idempotencyKey' in settingsOrOptions ||
      'forceRetry' in settingsOrOptions ||
      'resendClient' in settingsOrOptions ||
      'customSubject' in settingsOrOptions ||
      'settings' in settingsOrOptions);

  const options = isOptionsBag ? settingsOrOptions : {};
  const settings = isOptionsBag ? settingsOrOptions.settings || null : settingsOrOptions;

  const apiKey = process.env.RESEND_API_KEY;
  const recipientEmail =
    (settings?.contact_email && String(settings.contact_email).trim()) ||
    process.env.RFQ_RECIPIENT_EMAIL;
  const fromEmail = process.env.RFQ_FROM_EMAIL;
  const isProductionEnabled =
    process.env.ENABLE_PRODUCTION_EMAIL === 'true' &&
    settings?.notifications_enabled !== false;
  const idempotencyKey = options.idempotencyKey || `auto-admin:${referenceNumber}`;

  if (!options.forceRetry && hasAutomaticEmailBeenSent(idempotencyKey)) {
    return {
      status: 'duplicate_skipped',
      reason: 'Duplicate admin notification prevented by idempotency key.',
    };
  }

  if (!apiKey && !options.resendClient) {
    return { status: 'disabled', reason: 'RESEND_API_KEY is not configured in server environment.' };
  }

  if (!recipientEmail || recipientEmail.trim() === '') {
    return {
      status: 'disabled',
      reason: 'RFQ_RECIPIENT_EMAIL is not configured. Notification suppressed to prevent unconfirmed delivery.',
    };
  }

  if (!fromEmail || fromEmail.trim() === '') {
    return {
      status: 'disabled',
      reason: 'RFQ_FROM_EMAIL is not configured. Outbound email disabled to avoid unverified sender delivery.',
    };
  }

  if (!isProductionEnabled) {
    return {
      status: 'disabled',
      reason: 'Outbound production sending is disabled until an authorised sender domain is verified in Resend.',
    };
  }

  const resend = options.resendClient || getResendClient(apiKey);
  const subject = sanitizeSubjectHeader(
    options.customSubject ||
      `[New RFQ Draft] ${referenceNumber} — ${rfqData.product_sku}: ${rfqData.product_name} (${rfqData.company_name})`
  );
  const quantityDisplay =
    rfqData.provisional_quantity === 'custom'
      ? `Custom / Bespoke Scope: ${escapeHtml(rfqData.custom_quantity || 'To be graded')}`
      : `${Number(rfqData.provisional_quantity).toLocaleString('en-IN')} Units (Provisional Scale Tier)`;

  const htmlContent = `
<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="utf-8">
  <title>${escapeHtml(subject)}</title>
  <style>
    body { font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, Helvetica, Arial, sans-serif; background-color: #F7F4EF; color: #242424; margin: 0; padding: 24px; }
    .card { max-width: 620px; margin: 0 auto; background: #FFFFFF; border: 1px solid #E8DED0; border-radius: 4px; overflow: hidden; }
    .header { background: #10352C; padding: 28px 32px; color: #F7F4EF; }
    .header h1 { margin: 0 0 6px 0; font-size: 22px; font-weight: normal; letter-spacing: -0.01em; }
    .header .ref { font-family: monospace; font-size: 12px; color: #C5A059; text-transform: uppercase; letter-spacing: 0.1em; }
    .content { padding: 32px; }
    .section-title { font-size: 11px; text-transform: uppercase; letter-spacing: 0.15em; color: #737373; font-family: monospace; margin: 20px 0 8px 0; border-bottom: 1px solid #F0ECE1; padding-bottom: 4px; }
    .data-table { width: 100%; border-collapse: collapse; font-size: 13px; }
    .data-table td { padding: 8px 0; vertical-align: top; }
    .data-table td.label { width: 160px; color: #737373; font-family: monospace; font-size: 11px; text-transform: uppercase; }
    .data-table td.value { color: #242424; font-weight: 500; }
    .notes-box { background: #F7F4EF; border: 1px solid #E8DED0; padding: 14px 16px; font-size: 12px; line-height: 1.6; color: #4A4D53; border-radius: 2px; margin-top: 6px; }
    .footer { background: #F7F4EF; border-top: 1px solid #E8DED0; padding: 18px 32px; font-size: 11px; color: #737373; text-align: center; }
  </style>
</head>
<body>
  <div class="card">
    <div class="header">
      <div class="ref">${escapeHtml(referenceNumber)} • Inbound Commercial Inquiry</div>
      <h1>Request For Quotation Draft</h1>
      <div style="font-size: 12px; color: #E8DED0; opacity: 0.9;">Direct Mumbai Manufacturing Desk</div>
    </div>
    <div class="content">
      <div class="section-title">Target Product Silhouette</div>
      <table class="data-table">
        <tr><td class="label">Official SKU:</td><td class="value">${escapeHtml(rfqData.product_sku)}</td></tr>
        <tr><td class="label">Product Name:</td><td class="value">${escapeHtml(rfqData.product_name)}</td></tr>
        <tr><td class="label">Catalogue Category:</td><td class="value">${escapeHtml(rfqData.product_category)}</td></tr>
        <tr><td class="label">Projected Scale:</td><td class="value">${quantityDisplay}</td></tr>
      </table>
      <div class="section-title">Commercial Client Information</div>
      <table class="data-table">
        <tr><td class="label">Company / Brand:</td><td class="value">${escapeHtml(rfqData.company_name)}</td></tr>
        <tr><td class="label">Contact Executive:</td><td class="value">${escapeHtml(rfqData.contact_person)}</td></tr>
        <tr><td class="label">Business Email:</td><td class="value">${escapeHtml(rfqData.business_email)}</td></tr>
        <tr><td class="label">Contact Phone / WA:</td><td class="value">${escapeHtml(rfqData.phone_number)}</td></tr>
      </table>
      <div class="section-title">Customisation & Technical Specifications</div>
      <div class="notes-box">
        ${rfqData.customisation_requirements ? escapeHtml(rfqData.customisation_requirements).replace(/\n/g, '<br>') : '<em>No additional technical specifications provided.</em>'}
      </div>
      <div class="section-title">Statutory & Consent Compliance</div>
      <table class="data-table" style="font-size: 11px; color: #737373;">
        <tr><td class="label">DPDP Consent:</td><td>Affirmatively verified (${escapeHtml(rfqData.privacy_policy_version)}) on ${escapeHtml(rfqData.privacy_consent_at)}</td></tr>
        <tr><td class="label">Marketing Consent:</td><td>${rfqData.marketing_consent ? 'Opted In' : 'Declined / Not Granted'}</td></tr>
      </table>
    </div>
    <div class="footer">ARMANO B2B Gateway • Sion-Dharavi Industrial Belt, Mumbai, India • Inquiry Ref: ${escapeHtml(referenceNumber)}</div>
  </div>
</body>
</html>`.trim();

  const textContent = `ARMANO — INBOUND B2B REQUEST FOR QUOTATION DRAFT (${referenceNumber})
SKU: ${rfqData.product_sku} | Product: ${rfqData.product_name} | Category: ${rfqData.product_category}
Scale: ${quantityDisplay}
Company: ${rfqData.company_name} | Contact: ${rfqData.contact_person} | Email: ${rfqData.business_email} | Phone: ${rfqData.phone_number}
Notes: ${rfqData.customisation_requirements || 'None specified.'}
DPDP Consent: Verified (${rfqData.privacy_policy_version}) at ${rfqData.privacy_consent_at} | Marketing: ${rfqData.marketing_consent ? 'Yes' : 'No'}`;

  try {
    const { data, error } = await resend.emails.send({
      from: fromEmail,
      to: [recipientEmail.trim()],
      replyTo: rfqData.business_email,
      subject,
      html: htmlContent,
      text: textContent,
      tags: [
        { name: 'category', value: 'b2b_rfq' },
        { name: 'sku', value: rfqData.product_sku },
      ],
      headers: { 'Idempotency-Key': idempotencyKey },
    });

    if (error) {
      console.warn('[EMAIL_DISPATCH_WARNING] Resend delivery returned error:', error.message);
      return { status: 'failed', reason: error.message };
    }

    markAutomaticEmailSent(idempotencyKey);
    return {
      status: 'sent',
      messageId: data?.id,
    };
  } catch (err) {
    console.warn('[EMAIL_DISPATCH_WARNING] Network exception during email dispatch:', err.message);
    return { status: 'failed', reason: err.message };
  }
}

/**
 * Dispatch a Custom Client Design email with uploaded design attachments via Resend.
 */
export async function sendCustomDesignEmail(designData, files = [], designReference, settings = null) {
  const apiKey = process.env.RESEND_API_KEY;
  const recipientEmail =
    (settings?.contact_email && String(settings.contact_email).trim()) ||
    process.env.RFQ_RECIPIENT_EMAIL;
  const fromEmail = process.env.RFQ_FROM_EMAIL;
  const isProductionEnabled =
    process.env.ENABLE_PRODUCTION_EMAIL === 'true' &&
    settings?.notifications_enabled !== false;

  if (!apiKey) {
    return { status: 'disabled', reason: 'RESEND_API_KEY is not configured in server environment.' };
  }
  if (!recipientEmail || recipientEmail.trim() === '') {
    return { status: 'disabled', reason: 'RFQ_RECIPIENT_EMAIL is not configured.' };
  }
  if (!fromEmail || fromEmail.trim() === '') {
    return { status: 'disabled', reason: 'RFQ_FROM_EMAIL is not configured.' };
  }
  if (!isProductionEnabled) {
    return {
      status: 'disabled',
      reason: 'Outbound production sending is disabled until ENABLE_PRODUCTION_EMAIL=true and a Resend domain is verified.',
    };
  }

  const resend = getResendClient(apiKey);
  const subject = `[Custom Client Design] ${designReference} — ${designData.design_title} (${designData.company_name})`;

  const htmlContent = `
<!DOCTYPE html>
<html lang="en">
<head><meta charset="utf-8"><title>${escapeHtml(subject)}</title></head>
<body style="font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif; background:#F7F4EF; color:#242424; padding:24px;">
  <div style="max-width:620px; margin:0 auto; background:#FFF; border:1px solid #E8DED0; border-radius:4px; overflow:hidden;">
    <div style="background:#10352C; padding:24px 28px; color:#F7F4EF;">
      <div style="font-family:monospace; font-size:12px; color:#C5A059; letter-spacing:0.1em; text-transform:uppercase;">${escapeHtml(designReference)} • Custom Client Design Brief</div>
      <h1 style="margin:6px 0 0 0; font-size:22px; font-weight:normal;">${escapeHtml(designData.design_title)}</h1>
    </div>
    <div style="padding:28px;">
      <p style="font-size:13px;"><strong>Category:</strong> ${escapeHtml(designData.product_category)}</p>
      <p style="font-size:13px;"><strong>Estimated Quantity:</strong> ${escapeHtml(designData.estimated_quantity)}</p>
      <p style="font-size:13px;"><strong>Dimensions:</strong> ${escapeHtml(designData.dimensions || 'Not specified')}</p>
      <p style="font-size:13px;"><strong>Material:</strong> ${escapeHtml(designData.material_preference || 'Not specified')}</p>
      <p style="font-size:13px;"><strong>Colour / Shade:</strong> ${escapeHtml(designData.colour_preference || 'Not specified')}</p>
      <p style="font-size:13px;"><strong>Branding:</strong> ${escapeHtml(designData.branding_requirements || 'Not specified')}</p>
      <p style="font-size:13px;"><strong>Hardware / Closure:</strong> ${escapeHtml(designData.hardware_closure || 'Not specified')}</p>
      <hr style="border:none; border-top:1px solid #E8DED0; margin:18px 0;" />
      <p style="font-size:13px;"><strong>Company:</strong> ${escapeHtml(designData.company_name)}</p>
      <p style="font-size:13px;"><strong>Contact:</strong> ${escapeHtml(designData.contact_person)} (${escapeHtml(designData.business_email)} | ${escapeHtml(designData.phone_number)})</p>
      <p style="font-size:13px;"><strong>Attached Files:</strong> ${files.length} file(s) attached</p>
      <div style="background:#F7F4EF; border:1px solid #E8DED0; padding:14px; font-size:13px; margin-top:12px;">
        <strong>Design Description &amp; Construction Brief:</strong><br /><br />
        ${escapeHtml(designData.design_description).replace(/\n/g, '<br>')}
      </div>
    </div>
  </div>
</body>
</html>`.trim();

  const textContent = `ARMANO — CUSTOM CLIENT DESIGN BRIEF (${designReference})
Title: ${designData.design_title}
Category: ${designData.product_category}
Quantity: ${designData.estimated_quantity}
Dimensions: ${designData.dimensions || 'N/A'} | Material: ${designData.material_preference || 'N/A'} | Branding: ${designData.branding_requirements || 'N/A'} | Hardware: ${designData.hardware_closure || 'N/A'}
Company: ${designData.company_name} | Contact: ${designData.contact_person} | Email: ${designData.business_email} | Phone: ${designData.phone_number}
Attachments: ${files.map((f) => f.filename).join(', ') || 'None'}
Description:
${designData.design_description}`;

  try {
    const attachments = files.map((f) => ({
      filename: f.filename,
      content: f.buffer,
    }));

    const { data, error } = await resend.emails.send({
      from: fromEmail,
      to: [recipientEmail.trim()],
      replyTo: designData.business_email,
      subject,
      html: htmlContent,
      text: textContent,
      attachments: attachments.length > 0 ? attachments : undefined,
      tags: [{ name: 'category', value: 'custom_client_design' }],
    });

    if (error) {
      console.warn('[CUSTOM_DESIGN_EMAIL_WARN]', error.message);
      return { status: 'failed', reason: error.message };
    }
    return { status: 'sent', messageId: data?.id };
  } catch (err) {
    console.warn('[CUSTOM_DESIGN_EMAIL_WARN]', err.message);
    return { status: 'failed', reason: err.message };
  }
}

/**
 * Dispatch automatic acknowledgement receipt to the buyer after RFQ persistence.
 * Respects identical Resend domain & ENABLE_PRODUCTION_EMAIL safety gates.
 */
export async function sendBuyerAcknowledgementEmail(rfqData, referenceNumber, projectReference, options = {}) {
  const apiKey = process.env.RESEND_API_KEY;
  const fromEmail = process.env.RFQ_FROM_EMAIL;
  const isProductionEnabled = process.env.ENABLE_PRODUCTION_EMAIL === 'true';
  const idempotencyKey = options.idempotencyKey || `auto-buyer:${referenceNumber}`;

  if (!options.forceRetry && hasAutomaticEmailBeenSent(idempotencyKey)) {
    return {
      status: 'duplicate_skipped',
      reason: 'Duplicate buyer confirmation prevented by idempotency key.',
    };
  }

  if ((!apiKey && !options.resendClient) || !fromEmail || fromEmail.trim() === '' || !isProductionEnabled) {
    return {
      status: 'disabled',
      reason: 'Outbound email disabled until RESEND_API_KEY, RFQ_FROM_EMAIL, and ENABLE_PRODUCTION_EMAIL=true are configured.',
    };
  }

  if (!rfqData?.business_email) {
    return { status: 'disabled', reason: 'Missing buyer email.' };
  }

  const resend = options.resendClient || new Resend(apiKey);
  const subject = sanitizeSubjectHeader(
    options.customSubject || `ARMANO Quotation Brief Received (${projectReference || referenceNumber})`
  );
  const customBodyHtml = options.customBody
    ? escapeHtml(options.customBody).replace(/\n/g, '<br>')
    : null;
  const customBodyText = options.customBody || null;

  const htmlContent = `
<!DOCTYPE html>
<html lang="en">
<head><meta charset="utf-8"><title>${escapeHtml(subject)}</title></head>
<body style="font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, Arial, sans-serif; background:#FBF9F5; color:#121316; padding:24px;">
  <div style="max-width:600px; margin:0 auto; background:#FFFFFF; border:1px solid #E8D5B5; border-radius:4px; overflow:hidden;">
    <div style="background:#0A261D; padding:24px 28px; color:#FBF9F5;">
      <div style="font-family:monospace; font-size:11px; color:#C5A059; letter-spacing:0.15em; text-transform:uppercase;">ARMANO — From Concept to Collection</div>
      <h1 style="margin:8px 0 0 0; font-size:22px; font-weight:normal;">Manufacturing Brief Recorded</h1>
    </div>
    <div style="padding:28px; font-size:14px; line-height:1.6; color:#4A4D53;">
      ${
        customBodyHtml ||
        `<p style="margin-top:0;">Dear ${escapeHtml(rfqData.contact_person)},</p>
      <p>Thank you for submitting your B2B manufacturing enquiry for <strong>${escapeHtml(rfqData.company_name)}</strong>. Our Mumbai atelier has logged your specifications for review.</p>
      <div style="background:#F3EFE6; border:1px solid #E8D5B5; padding:16px; border-radius:4px; margin:18px 0; font-size:13px;">
        <div><strong>Enquiry Reference:</strong> ${escapeHtml(referenceNumber)}</div>
        ${projectReference ? `<div><strong>Manufacturing Passport:</strong> ${escapeHtml(projectReference)}</div>` : ''}
        <div><strong>Target Product:</strong> ${escapeHtml(rfqData.product_sku)} — ${escapeHtml(rfqData.product_name)}</div>
      </div>
      <p>Our team will follow up with counter-sampling timelines and commercial quotation guidance. For urgent factory-desk assistance, call <strong>+91 8591897469</strong>.</p>
      <p style="margin-bottom:0;">Warm regards,<br><strong>ARMANO Manufacturing Desk</strong><br>Sion-Dharavi, Mumbai</p>`
      }
    </div>
  </div>
</body>
</html>`.trim();

  try {
    const { data, error } = await resend.emails.send({
      from: fromEmail,
      to: [rfqData.business_email],
      subject,
      html: htmlContent,
      text:
        customBodyText ||
        `Dear ${rfqData.contact_person},\n\nThank you for contacting ARMANO regarding ${rfqData.product_sku} (${rfqData.product_name}).\nEnquiry Reference: ${referenceNumber}\nPassport: ${projectReference || referenceNumber}\n\nOur Mumbai manufacturing desk will review your brief and follow up shortly.\n\nWarm regards,\nARMANO Manufacturing Desk (+91 8591897469)`,
      headers: { 'Idempotency-Key': idempotencyKey },
    });
    if (error) return { status: 'failed', reason: error.message };
    markAutomaticEmailSent(idempotencyKey);
    return { status: 'sent', messageId: data?.id };
  } catch (err) {
    return { status: 'failed', reason: err.message };
  }
}

/**
 * Dispatch an admin-reviewed Smart Lead email from /admin.
 */
export async function sendCustomAdminEmail({ to, subject, bodyText, referenceNumber }) {
  const apiKey = process.env.RESEND_API_KEY;
  const fromEmail = process.env.RFQ_FROM_EMAIL;
  const isProductionEnabled = process.env.ENABLE_PRODUCTION_EMAIL === 'true';

  if (!apiKey || !fromEmail || fromEmail.trim() === '' || !isProductionEnabled) {
    return {
      status: 'blocked',
      reason: 'Production email sending is disabled. Verify domain in Resend and set RESEND_API_KEY, RFQ_FROM_EMAIL, and ENABLE_PRODUCTION_EMAIL=true.',
    };
  }

  const resend = new Resend(apiKey);
  const safeSubject = sanitizeSubjectHeader(subject);
  const safeHtmlBody = escapeHtml(bodyText).replace(/\n/g, '<br>');

  const htmlContent = `
<!DOCTYPE html>
<html lang="en">
<head><meta charset="utf-8"><title>${escapeHtml(safeSubject)}</title></head>
<body style="font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, Arial, sans-serif; background:#FBF9F5; color:#121316; padding:24px;">
  <div style="max-width:600px; margin:0 auto; background:#FFFFFF; border:1px solid #E8D5B5; border-radius:4px; overflow:hidden;">
    <div style="background:#0A261D; padding:20px 28px; color:#FBF9F5;">
      <div style="font-family:monospace; font-size:11px; color:#C5A059; letter-spacing:0.15em; text-transform:uppercase;">ARMANO • ${escapeHtml(referenceNumber || 'Manufacturing Desk')}</div>
    </div>
    <div style="padding:28px; font-size:14px; line-height:1.65; color:#242424;">
      ${safeHtmlBody}
    </div>
  </div>
</body>
</html>`.trim();

  try {
    const { data, error } = await resend.emails.send({
      from: fromEmail,
      to: [to],
      replyTo: process.env.RFQ_RECIPIENT_EMAIL || fromEmail,
      subject: safeSubject,
      html: htmlContent,
      text: bodyText,
    });
    if (error) return { status: 'failed', reason: error.message };
    return { status: 'sent', messageId: data?.id };
  } catch (err) {
    return { status: 'failed', reason: err.message };
  }
}
