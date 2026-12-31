import { NextResponse } from 'next/server';
import { getAuthenticatedAdmin } from '@/lib/server/adminAuth';
import { listEnquiries } from '@/lib/server/adminRepository';

export const dynamic = 'force-dynamic';
export const runtime = 'nodejs';

export async function GET(request) {
  const admin = await getAuthenticatedAdmin();
  if (!admin) {
    return NextResponse.json({ success: false, error: 'Unauthorized' }, { status: 401 });
  }

  try {
    const { searchParams } = new URL(request.url);
    const status = searchParams.get('status') || '';
    const search = (searchParams.get('q') || '').trim();
    const sort = searchParams.get('sort') || 'newest';

    const { provider, enquiries } = await listEnquiries({ status, search, sort, limit: 250 });
    if (provider === 'none' || enquiries === null) {
      return NextResponse.json(
        { success: false, error: 'Database not configured', provider: 'none' },
        { status: 503 }
      );
    }

    return NextResponse.json({ success: true, enquiries, provider });
  } catch (err) {
    console.error('[ADMIN_ENQUIRIES_GET]', err.message);
    return NextResponse.json({ success: false, error: 'Failed to load enquiries.' }, { status: 500 });
  }
}
