import crypto from 'crypto';
import { NextResponse } from 'next/server';
import { validateRfqPayload } from '@/lib/server/validation';
import { checkRfqRateLimit, extractClientIp } from '@/lib/server/rateLimiter';
import { verifyTurnstileToken } from '@/lib/server/turnstile';
import { getMongoDb } from '@/lib/server/mongodb';
import {
  countProducts,
  createRfqWithPassport,
  getBusinessSettings,
  insertCommunicationLogsIfAbsent,
  listProducts,
  updateRfqEmailStatus,
} from '@/lib/server/repositories';
import { sendRfqNotificationEmail, sendBuyerAcknowledgementEmail } from '@/lib/server/email';
import { loadEmailAutomationSettings, renderEmailTemplate } from '@/lib/server/emailAutomation';
import { resolveProductContext, buildSmartLeadDrafts } from '@/lib/server/smartLead';
import { verifySameOrigin } from '@/lib/server/adminAuth';

export const dynamic = 'force-dynamic';
export const runtime = 'nodejs';

const MAX_PAYLOAD_BYTES = 64 * 1024;

function generateReferenceNumber() {
  const dateStr = new Date().toISOString().slice(0, 10).replace(/-/g, '');
  const randomHex = crypto.randomBytes(4).toString('hex').toUpperCase();
  return `RFQ-${dateStr}-${randomHex}`;
}

export async function POST(request) {
  try {
    const contentLength = request.headers.get('content-length');
    if (contentLength && parseInt(contentLength, 10) > MAX_PAYLOAD_BYTES) {
      return NextResponse.json(
        {
          success: false,
          error: 'Request payload exceeds maximum allowed size (64 KB).',
          code: 'PAYLOAD_TOO_LARGE',
        },
        { status: 413 }
      );
    }

    if (!verifySameOrigin(request)) {
      return NextResponse.json(
        { success: false, error: 'Cross-origin request rejected.', code: 'FORBIDDEN_ORIGIN' },
        { status: 403 }
      );
    }

    const rateLimit = await checkRfqRateLimit(request);
    if (!rateLimit.allowed) {
      return NextResponse.json(
        {
          success: false,
          error:
            'Quotation request limit reached. Please wait before submitting again, or contact our Mumbai workshop desk directly at +91 8591897469.',
          code: 'RATE_LIMITED',
          retryAfter: rateLimit.resetInSeconds,
        },
        {
          status: 429,
          headers: { 'Retry-After': String(rateLimit.resetInSeconds) },
        }
      );
    }

    let rawText;
    try {
      rawText = await request.text();
    } catch {
      return NextResponse.json(
        { success: false, error: 'Unable to read request body.', code: 'INVALID_JSON' },
        { status: 400 }
      );
    }

    if (Buffer.byteLength(rawText || '', 'utf8') > MAX_PAYLOAD_BYTES) {
      return NextResponse.json(
        {
          success: false,
          error: 'Request payload exceeds maximum allowed size (64 KB).',
          code: 'PAYLOAD_TOO_LARGE',
        },
        { status: 413 }
      );
    }

    let body;
    try {
      body = rawText ? JSON.parse(rawText) : {};
    } catch {
      return NextResponse.json(
        { success: false, error: 'Malformed JSON payload.', code: 'INVALID_JSON' },
        { status: 400 }
      );
    }

    const turnstileToken = body.turnstile_token || body['cf-turnstile-response'];
    const clientIp = extractClientIp(request);
    const turnstileResult = await verifyTurnstileToken(turnstileToken, clientIp);

    if (!turnstileResult.success) {
      return NextResponse.json(
        {
          success: false,
          error: turnstileResult.error || 'Security verification failed. Please try again.',
          code: 'SECURITY_CHALLENGE_FAILED',
        },
        { status: 400 }
      );
    }

    const db = await getMongoDb();
    if (!db && process.env.NODE_ENV === 'production') {
      console.error('[RFQ_ERROR] MONGODB_URI is not configured in production.');
      return NextResponse.json(
        {
          success: false,
          error:
            'Procurement database infrastructure is currently unconfigured. Please connect directly with our Mumbai factory desk at +91 8591897469.',
          code: 'DATABASE_UNCONFIGURED',
        },
        { status: 503 }
      );
    }

    let catalogueProducts = null;
    if (db) {
      const totalDbProducts = await countProducts(db);
      if (totalDbProducts > 0) {
        catalogueProducts = await listProducts(db, { publishedOnly: true });
      }
    }

    const validation = validateRfqPayload(body, catalogueProducts);

    if (validation.isBot) {
      return NextResponse.json(
        {
          success: true,
          reference: generateReferenceNumber(),
          message: 'Quotation request recorded.',
        },
        { status: 200 }
      );
    }

    if (!validation.valid) {
      return NextResponse.json(
        {
          success: false,
          error: 'Please correct the highlighted fields before submitting.',
          errors: validation.errors,
          code: 'VALIDATION_ERROR',
        },
        { status: 400 }
      );
    }

    const rfqData = validation.data;
    const { productUrl, productImage } = resolveProductContext(rfqData.product_sku);

    let referenceNumber = generateReferenceNumber();
    let projectReference = referenceNumber.replace('RFQ-', 'AR-PRJ-');
    let createdProjectId = null;

    if (!db) {
      console.warn('[RFQ_DEV_NOTICE] MongoDB not configured in local environment. Simulating persistence:', referenceNumber);
    } else {
      for (let attempt = 0; attempt < 3; attempt++) {
        try {
          const { emailBody, whatsappDraft } = buildSmartLeadDrafts(
            rfqData,
            referenceNumber,
            projectReference
          );
          const created = await createRfqWithPassport(
            db,
            {
              ...rfqData,
              product_url: productUrl,
              product_image: productImage,
              email_draft: emailBody,
              whatsapp_draft: whatsappDraft,
            },
            referenceNumber,
            projectReference
          );
          createdProjectId = created?.passport?.id || null;
          break;
        } catch (err) {
          if (err?.code === 11000 && attempt < 2) {
            referenceNumber = generateReferenceNumber();
            projectReference = referenceNumber.replace('RFQ-', 'AR-PRJ-');
            continue;
          }
          console.error('[RFQ_PERSISTENCE_ERROR]', err.message);
          return NextResponse.json(
            {
              success: false,
              error:
                'We were unable to record your quotation draft at this time. Please call our factory desk directly at +91 8591897469.',
              code: 'PERSISTENCE_FAILED',
            },
            { status: 500 }
          );
        }
      }
    }

    const [settings, emailAutomation] = await Promise.all([
      db ? getBusinessSettings(db).catch(() => null) : Promise.resolve(null),
      loadEmailAutomationSettings(db),
    ]);

    const templateVars = {
      contact_name: rfqData.contact_person,
      company_name: rfqData.company_name,
      reference: referenceNumber,
      sku: rfqData.product_sku,
      product_name: rfqData.product_name,
    };

    const [emailResult, buyerEmailResult] = await Promise.all([
      emailAutomation.admin_alert.enabled
        ? sendRfqNotificationEmail(rfqData, referenceNumber, {
            settings,
            customSubject: renderEmailTemplate(emailAutomation.admin_alert.subject, templateVars),
          })
        : Promise.resolve({
            status: 'disabled',
            reason: 'Admin notification email is disabled in Email Automation Settings.',
          }),
      emailAutomation.confirmation.enabled
        ? sendBuyerAcknowledgementEmail(rfqData, referenceNumber, projectReference, {
            customSubject: renderEmailTemplate(emailAutomation.confirmation.subject, templateVars),
            customBody: renderEmailTemplate(emailAutomation.confirmation.body, templateVars),
          })
        : Promise.resolve({
            status: 'disabled',
            reason: 'Buyer confirmation email is disabled in Email Automation Settings.',
          }),
    ]);

    if (db) {
      await updateRfqEmailStatus(db, referenceNumber, emailResult.status).catch((err) => {
        console.warn('[EMAIL_STATUS_UPDATE_WARNING]', err.message);
      });

      if (createdProjectId) {
        const mapStatus = (st) => (st === 'sent' ? 'sent' : st === 'disabled' ? 'blocked' : 'failed');
        await insertCommunicationLogsIfAbsent(db, [
          {
            project_id: createdProjectId,
            channel: 'email',
            recipient: settings?.contact_email || process.env.RFQ_RECIPIENT_EMAIL || 'unconfigured-admin-inbox',
            subject: `[New RFQ Draft] ${referenceNumber} — ${rfqData.product_sku}`,
            message_body: emailResult.reason || 'Automatic admin notification dispatched.',
            status: mapStatus(emailResult.status),
            provider_message_id: emailResult.messageId || null,
            sent_by_admin_name: 'System (Auto Notification)',
            idempotency_key: `auto-admin:${referenceNumber}`,
          },
          {
            project_id: createdProjectId,
            channel: 'email',
            recipient: rfqData.business_email,
            subject: `ARMANO Quotation Brief Received (${projectReference})`,
            message_body: buyerEmailResult.reason || 'Automatic buyer confirmation dispatched.',
            status: mapStatus(buyerEmailResult.status),
            provider_message_id: buyerEmailResult.messageId || null,
            sent_by_admin_name: 'System (Auto Confirmation)',
            idempotency_key: `auto-buyer:${referenceNumber}`,
          },
        ]).catch((err) => {
          console.warn('[COMM_LOG_INSERT_WARN]', err.message);
        });
      }
    }

    return NextResponse.json(
      {
        success: true,
        reference: referenceNumber,
        projectReference,
        productSku: rfqData.product_sku,
        productName: rfqData.product_name,
        message:
          'Your commercial quotation draft and Manufacturing Passport have been securely recorded. Our Mumbai manufacturing desk will review specifications and follow up with counter-sampling guidance.',
      },
      { status: 200 }
    );
  } catch (unexpectedError) {
    console.error('[RFQ_UNEXPECTED_ERROR]', unexpectedError.message);
    return NextResponse.json(
      {
        success: false,
        error: 'An internal server error occurred while processing your request. Please try again or call our workshop directly.',
        code: 'INTERNAL_ERROR',
      },
      { status: 500 }
    );
  }
}

export async function GET() {
  return NextResponse.json(
    { success: false, error: 'Method Not Allowed. Enquiries must be submitted via POST.', code: 'METHOD_NOT_ALLOWED' },
    { status: 405, headers: { Allow: 'POST' } }
  );
}
