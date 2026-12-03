import { NextResponse } from 'next/server';
import { getSupabaseServiceClient } from '@/lib/server/supabase';
import { CURRENT_PRIVACY_POLICY_VERSION } from '@/lib/server/validation';

export const dynamic = 'force-dynamic';
export const runtime = 'nodejs';

export async function POST(request) {
  try {
    const body = await request.json().catch(() => null);
    if (!body) {
      return NextResponse.json({ ok: false }, { status: 400 });
    }

    const supabase = getSupabaseServiceClient();
    if (supabase) {
      await supabase.from('consent_records').insert({
        consent_type: 'cookie_preferences',
        essential_accepted: true,
        analytics_accepted: Boolean(body.analytics_accepted),
        policy_version: CURRENT_PRIVACY_POLICY_VERSION,
      });
    }

    return NextResponse.json({ ok: true });
  } catch {
    return NextResponse.json({ ok: false }, { status: 200 });
  }
}
