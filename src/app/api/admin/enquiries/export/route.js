import { NextResponse } from 'next/server';
import { requireAdminRole, logAdminAuditEvent } from '@/lib/server/adminAuth';
import { getSupabaseServiceClient } from '@/lib/server/supabase';
import { sanitizeCsvCell } from '@/lib/server/csv';

export const dynamic = 'force-dynamic';
export const runtime = 'nodejs';

export async function GET(request) {
  // Strictly restricted to super_admin only (bulk customer CSV export)
  const { admin, errorResponse } = await requireAdminRole(['super_admin'], request);
  if (errorResponse) return errorResponse;

  const supabase = getSupabaseServiceClient();
  if (!supabase) {
    return NextResponse.json({ success: false, error: 'Database not configured' }, { status: 503 });
  }

  // Select only authorized commercial export columns (exclude internal UUIDs, revision history, spec URLs)
  const { data, error } = await supabase
    .from('manufacturing_projects')
    .select(
      'project_reference, created_at, company_name, contact_person, business_email, phone_number, division, product_sku, product_name, estimated_quantity, enquiry_status, sample_approval_status, quotation_status, assigned_admin_name'
    )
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
    headers.map(sanitizeCsvCell).join(','),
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
        .map(sanitizeCsvCell)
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
