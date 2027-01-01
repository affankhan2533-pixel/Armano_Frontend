import { NextResponse } from 'next/server';
import { getMongoDb } from '@/lib/server/mongodb';
import { DEFAULT_RFQ_DROPDOWN_OPTIONS, getBusinessSettings } from '@/lib/server/repositories';

export const dynamic = 'force-dynamic';
export const runtime = 'nodejs';

export async function GET() {
  const db = await getMongoDb();
  if (!db) {
    return NextResponse.json({ success: true, options: DEFAULT_RFQ_DROPDOWN_OPTIONS });
  }
  const settings = await getBusinessSettings(db);
  return NextResponse.json({
    success: true,
    options: settings.rfq_dropdown_options || DEFAULT_RFQ_DROPDOWN_OPTIONS,
  });
}
