import { NextResponse } from 'next/server';
import { getMongoDb } from '@/lib/server/mongodb';
import { listCategories } from '@/lib/server/repositories';
import { categories as seedCategories } from '@/data/categories';

export const dynamic = 'force-dynamic';
export const runtime = 'nodejs';

export async function GET() {
  const db = await getMongoDb();
  if (db) {
    const categories = await listCategories(db, { publishedOnly: true });
    if (categories.length > 0) {
      return NextResponse.json({ success: true, categories, source: 'mongodb' });
    }
  }
  return NextResponse.json({ success: true, categories: seedCategories, source: 'seed' });
}
