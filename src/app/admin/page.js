import { getAuthenticatedAdmin } from '@/lib/server/adminAuth';
import { AdminDashboardClient } from '@/components/admin/AdminDashboardClient';

export const dynamic = 'force-dynamic';

export const metadata = {
  title: 'Admin Desk | ARMANO Manufacturing',
  robots: { index: false, follow: false },
};

export default async function AdminPage() {
  const admin = await getAuthenticatedAdmin();

  return (
    <AdminDashboardClient
      initialAdmin={
        admin
          ? {
              id: admin.id,
              email: admin.email,
              full_name: admin.full_name,
              role: admin.role,
            }
          : null
      }
    />
  );
}
