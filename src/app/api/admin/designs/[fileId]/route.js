import { NextResponse } from 'next/server';
import { getAuthenticatedAdmin, hasAdminRole } from '@/lib/server/adminAuth';
import { getMongoDb } from '@/lib/server/mongodb';
import { getCustomDesignFile } from '@/lib/server/repositories';
import { isValidIdParam } from '@/lib/server/validation';

export const dynamic = 'force-dynamic';
export const runtime = 'nodejs';

export async function GET(_request, { params }) {
  const admin = await getAuthenticatedAdmin();
  if (!admin) {
    return NextResponse.json({ success: false, error: 'Unauthorized' }, { status: 401 });
  }
  if (!hasAdminRole(admin, ['super_admin', 'admin', 'operations'])) {
    return NextResponse.json({ success: false, error: 'Forbidden' }, { status: 403 });
  }

  const { fileId } = await params;
  if (!isValidIdParam(fileId)) {
    return NextResponse.json({ success: false, error: 'Invalid file ID' }, { status: 400 });
  }

  const db = await getMongoDb();
  if (!db) {
    return NextResponse.json({ success: false, error: 'Database not configured' }, { status: 503 });
  }

  const file = await getCustomDesignFile(db, fileId);
  if (!file || !file.content) {
    return NextResponse.json({ success: false, error: 'File not found' }, { status: 404 });
  }

  const buffer = Buffer.isBuffer(file.content)
    ? file.content
    : file.content.buffer
    ? Buffer.from(file.content.buffer)
    : Buffer.from(file.content);

  return new NextResponse(buffer, {
    status: 200,
    headers: {
      'Content-Type': file.mime_type || 'application/octet-stream',
      'Content-Disposition': `attachment; filename="${file.filename || 'design-file'}"`,
      'X-Content-Type-Options': 'nosniff',
      'Cache-Control': 'private, no-store',
    },
  });
}
