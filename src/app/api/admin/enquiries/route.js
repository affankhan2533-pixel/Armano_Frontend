import { NextResponse } from 'next/server';
import { requireAdminRole } from '@/lib/server/adminAuth';
import { getMongoDb } from '@/lib/server/mongodb';
import { listPassports } from '@/lib/server/repositories';

export const dynamic = 'force-dynamic';
export const runtime = 'nodejs';

export async function GET(request) {
  const { errorResponse } = await requireAdminRole(['super_admin', 'admin', 'operations'], request);
  if (errorResponse) return errorResponse;

  const db = await getMongoDb();
  if (!db) {
    return NextResponse.json({ success: false, error: 'Database not configured', provider: 'none' }, { status: 503 });
  }

  try {
    const { searchParams } = new URL(request.url);
    const status = searchParams.get('status') || 'all';
    const q = (searchParams.get('q') || '').trim();
    const sort = searchParams.get('sort') || 'newest';
    const page = searchParams.get('page') || 1;
    const limit = searchParams.get('limit') || 50;

    const result = await listPassports(db, { status, q, sort, page, limit });
    return NextResponse.json({ success: true, provider: 'mongodb', ...result });
  } catch (err) {
    console.error('[ADMIN_ENQUIRIES_GET]', err.message);
    return NextResponse.json({ success: false, error: 'Failed to load enquiries.' }, { status: 500 });
  }
}
