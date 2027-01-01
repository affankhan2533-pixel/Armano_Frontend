import { NextResponse } from 'next/server';
import { getAuthenticatedAdmin, hasAdminRole } from '@/lib/server/adminAuth';
import { getMongoDb } from '@/lib/server/mongodb';
import { getOverviewStats } from '@/lib/server/repositories';
import { products as fallbackProducts } from '@/data/products';

export const dynamic = 'force-dynamic';
export const runtime = 'nodejs';

export async function GET() {
  const admin = await getAuthenticatedAdmin();
  if (!admin) {
    return NextResponse.json({ success: false, error: 'Unauthorized' }, { status: 401 });
  }
  if (!hasAdminRole(admin, ['super_admin', 'admin', 'operations'])) {
    return NextResponse.json({ success: false, error: 'Forbidden' }, { status: 403 });
  }

  const db = await getMongoDb();
  if (!db) {
    return NextResponse.json({ success: false, error: 'Database not configured' }, { status: 503 });
  }

  try {
    const overview = await getOverviewStats(db, fallbackProducts.length);
    return NextResponse.json({ success: true, overview });
  } catch (err) {
    console.error('[ADMIN_OVERVIEW_ERROR]', err.message);
    return NextResponse.json({ success: false, error: 'Failed to load dashboard overview.' }, { status: 500 });
  }
}
