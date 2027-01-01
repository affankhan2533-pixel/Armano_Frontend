import { NextResponse } from 'next/server';
import { checkMongoHealth } from '@/lib/server/mongodb';

export const dynamic = 'force-dynamic';
export const runtime = 'nodejs';

export async function GET() {
  const dbHealth = await checkMongoHealth();
  return NextResponse.json(
    {
      status: dbHealth.ok ? 'ok' : 'degraded',
      service: 'armano-b2b-platform',
      timestamp: new Date().toISOString(),
      database: dbHealth,
    },
    { status: dbHealth.ok ? 200 : 503 }
  );
}
