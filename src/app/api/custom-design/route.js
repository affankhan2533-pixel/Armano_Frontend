import crypto from 'crypto';
import { NextResponse } from 'next/server';
import { getMongoDb } from '@/lib/server/mongodb';
import {
  createCustomDesignWithPassport,
  getBusinessSettings,
  updateCustomDesignEmailStatus,
} from '@/lib/server/repositories';
import { checkRateLimit, extractClientIp } from '@/lib/server/rateLimiter';
import { verifyTurnstileToken } from '@/lib/server/turnstile';
import { sendCustomDesignEmail } from '@/lib/server/email';
import {
  validateCustomDesignPayload,
  validateDesignFileBuffer,
} from '@/lib/server/validation';
import { verifySameOrigin } from '@/lib/server/adminAuth';

export const dynamic = 'force-dynamic';
export const runtime = 'nodejs';

const MAX_FILES = 3;
const MAX_TOTAL_BYTES = 12 * 1024 * 1024; // 12 MB total across up to 3 files

function generateDesignReference() {
  const dateStr = new Date().toISOString().slice(0, 10).replace(/-/g, '');
  const randomHex = crypto.randomBytes(4).toString('hex').toUpperCase();
  return `DES-${dateStr}-${randomHex}`;
}

export async function POST(request) {
  try {
    if (!verifySameOrigin(request)) {
      return NextResponse.json(
        { success: false, error: 'Cross-origin request rejected.', code: 'FORBIDDEN_ORIGIN' },
        { status: 403 }
      );
    }

    const contentLength = request.headers.get('content-length');
    if (contentLength && parseInt(contentLength, 10) > MAX_TOTAL_BYTES + 256 * 1024) {
      return NextResponse.json(
        { success: false, error: 'Total upload size exceeds the 12 MB limit.', code: 'PAYLOAD_TOO_LARGE' },
        { status: 413 }
      );
    }

    const rateLimit = await checkRateLimit(request, {
      namespace: 'custom_design',
      maxRequests: 5,
      windowSeconds: 600,
    });
    if (!rateLimit.allowed) {
      return NextResponse.json(
        {
          success: false,
          error: 'Submission limit reached. Please wait before submitting another design, or call +91 8591897469.',
          code: 'RATE_LIMITED',
          retryAfter: rateLimit.resetInSeconds,
        },
        { status: 429, headers: { 'Retry-After': String(rateLimit.resetInSeconds) } }
      );
    }

    const contentType = (request.headers.get('content-type') || '').toLowerCase();
    let rawBody = {};
    const validFiles = [];

    if (contentType.includes('multipart/form-data')) {
      let formData;
      try {
        formData = await request.formData();
      } catch {
        return NextResponse.json(
          { success: false, error: 'Malformed multipart form upload.', code: 'INVALID_FORM_DATA' },
          { status: 400 }
        );
      }

      for (const [key, value] of formData.entries()) {
        if (key === 'files' || key === 'design_files') {
          if (value && typeof value === 'object' && typeof value.arrayBuffer === 'function' && value.size > 0) {
            if (validFiles.length >= MAX_FILES) {
              return NextResponse.json(
                { success: false, error: `Maximum ${MAX_FILES} design files allowed per submission.`, code: 'TOO_MANY_FILES' },
                { status: 400 }
              );
            }
            const buf = Buffer.from(await value.arrayBuffer());
            const check = validateDesignFileBuffer(value.name, value.type, buf);
            if (!check.valid) {
              return NextResponse.json(
                { success: false, error: check.reason, code: 'INVALID_FILE' },
                { status: 400 }
              );
            }
            validFiles.push({
              filename: check.safeName,
              mimeType: check.mimeType,
              sizeBytes: buf.length,
              buffer: buf,
            });
          }
        } else {
          rawBody[key] = typeof value === 'string' ? value : '';
        }
      }
    } else {
      try {
        rawBody = await request.json();
      } catch {
        return NextResponse.json(
          { success: false, error: 'Malformed JSON payload.', code: 'INVALID_JSON' },
          { status: 400 }
        );
      }
    }

    const totalFileBytes = validFiles.reduce((acc, f) => acc + f.sizeBytes, 0);
    if (totalFileBytes > MAX_TOTAL_BYTES) {
      return NextResponse.json(
        { success: false, error: 'Combined design attachments exceed 12 MB.', code: 'PAYLOAD_TOO_LARGE' },
        { status: 413 }
      );
    }

    const turnstileToken = rawBody.turnstile_token || rawBody['cf-turnstile-response'];
    const turnstileResult = await verifyTurnstileToken(turnstileToken, extractClientIp(request));
    if (!turnstileResult.success) {
      return NextResponse.json(
        { success: false, error: turnstileResult.error || 'Security verification failed.', code: 'SECURITY_CHALLENGE_FAILED' },
        { status: 400 }
      );
    }

    const validation = validateCustomDesignPayload(rawBody);
    if (validation.isBot) {
      return NextResponse.json({
        success: true,
        reference: generateDesignReference(),
        message: 'Design inquiry received.',
      });
    }

    if (!validation.valid) {
      return NextResponse.json(
        {
          success: false,
          error: 'Please review the highlighted fields before submitting.',
          errors: validation.errors,
          code: 'VALIDATION_ERROR',
        },
        { status: 400 }
      );
    }

    const designData = validation.data;
    const designReference = generateDesignReference();
    const projectReference = designReference.replace('DES-', 'AR-DES-');

    const db = await getMongoDb();
    if (!db && process.env.NODE_ENV === 'production') {
      return NextResponse.json(
        { success: false, error: 'Database infrastructure is not configured.', code: 'DATABASE_UNCONFIGURED' },
        { status: 503 }
      );
    }

    if (db) {
      await createCustomDesignWithPassport(db, designData, validFiles, designReference, projectReference);
    }

    const settings = db ? await getBusinessSettings(db).catch(() => null) : null;
    const emailResult = await sendCustomDesignEmail(designData, validFiles, designReference, settings);

    if (db) {
      await updateCustomDesignEmailStatus(db, designReference, emailResult.status).catch((err) => {
        console.warn('[CUSTOM_DESIGN_EMAIL_STATUS_WARN]', err.message);
      });
    }

    return NextResponse.json({
      success: true,
      reference: designReference,
      projectReference,
      attachmentCount: validFiles.length,
      emailStatus: emailResult.status,
      message:
        'Your custom design brief and files have been securely recorded for our Mumbai manufacturing desk and queued for review.',
    });
  } catch (err) {
    console.error('[CUSTOM_DESIGN_POST_ERROR]', err.message);
    return NextResponse.json(
      { success: false, error: 'Failed to submit custom design brief.', code: 'INTERNAL_ERROR' },
      { status: 500 }
    );
  }
}

export async function GET() {
  return NextResponse.json(
    { success: false, error: 'Method Not Allowed. Submit custom designs via POST.', code: 'METHOD_NOT_ALLOWED' },
    { status: 405, headers: { Allow: 'POST' } }
  );
}
