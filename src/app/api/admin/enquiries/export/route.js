import { NextResponse } from 'next/server';
import { getAuthenticatedAdmin, logAdminAuditEvent } from '@/lib/server/adminAuth';
import { getSupabaseServiceClient } from '@/lib/server/supabase';

export const dynamic = 'force-dynamic';
export const runtime = 'nodejs';

function csvCell(val) {
  const str = String(val ?? '').replace(/"/g, '""');
  return `"${str}"`;
}

export async function GET(request) {
  const admin = await getAuthenticatedAdmin();
  if (!admin) {
    return NextResponse.json({ success: false, error: 'Unauthorized' }, { status: 401 });
  }

  const supabase = getSupabaseServiceClient();
  if (!supabase) {
    return NextResponse.json({ success: false, error: 'Database not configured' }, { status: 503 });
  }

  const { data, error } = await supabase
    .from('manufacturing_projects')
    .select('*')
    .order('created_at', { ascending: false })
    .limit(1000);

  if (error) {
    return NextResponse.json({ success: false, error: 'Export failed.' }, { status: 500 });
  }

  const headers = [
    'Project Reference',
    'Created At',
    'Company',
    'Contact Person',
    'Business Email',
    'Phone',
    'Division',
    'SKU',
    'Product Name',
    'Quantity',
    'Enquiry Status',
    'Sample Status',
    'Quotation Status',
    'Assigned Admin',
  ];

  const lines = [
    headers.map(csvCell).join(','),
    ...(data || []).map((row) =>
      [
        row.project_reference,
        row.created_at,
        row.company_name,
        row.contact_person,
        row.business_email,
        row.phone_number,
        row.division,
        row.product_sku,
        row.product_name,
        row.estimated_quantity,
        row.enquiry_status,
        row.sample_approval_status,
        row.quotation_status,
        row.assigned_admin_name || '',
      ]
        .map(csvCell)
        .join(',')
    ),
  ];

  await logAdminAuditEvent({
    adminId: admin.id,
    adminEmail: admin.email,
    action: 'EXPORT_CSV',
    resourceType: 'manufacturing_projects',
    details: { rowCount: (data || []).length },
    request,
  });

  return new NextResponse(lines.join('\r\n'), {
    status: 200,
    headers: {
      'Content-Type': 'text/csv; charset=utf-8',
      'Content-Disposition': `attachment; filename="armano-enquiries-${new Date().toISOString().slice(0, 10)}.csv"`,
    },
  });
}
