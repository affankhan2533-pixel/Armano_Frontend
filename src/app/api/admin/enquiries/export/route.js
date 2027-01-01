import { NextResponse } from 'next/server';
import { requireAdminRole, logAdminAuditEvent } from '@/lib/server/adminAuth';
import { getMongoDb } from '@/lib/server/mongodb';
import { exportPassports } from '@/lib/server/repositories';
import { sanitizeCsvCell } from '@/lib/server/csv';

export const dynamic = 'force-dynamic';
export const runtime = 'nodejs';

export async function GET(request) {
  const { admin, errorResponse } = await requireAdminRole(['super_admin'], request);
  if (errorResponse) return errorResponse;

  const db = await getMongoDb();
  if (!db) {
    return NextResponse.json({ success: false, error: 'Database not configured' }, { status: 503 });
  }

  try {
    const { searchParams } = new URL(request.url);
    const status = searchParams.get('status') || 'all';
    const q = searchParams.get('q') || '';
    const rows = await exportPassports(db, { status, q });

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
      ...rows.map((row) =>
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
      details: { rowCount: rows.length },
      request,
    });

    return new NextResponse(lines.join('\r\n'), {
      status: 200,
      headers: {
        'Content-Type': 'text/csv; charset=utf-8',
        'Content-Disposition': `attachment; filename="armano-enquiries-${new Date().toISOString().slice(0, 10)}.csv"`,
        'X-Content-Type-Options': 'nosniff',
        'Cache-Control': 'no-store',
      },
    });
  } catch (err) {
    console.error('[ADMIN_EXPORT_ERROR]', err.message);
    return NextResponse.json({ success: false, error: 'Export failed.' }, { status: 500 });
  }
}
