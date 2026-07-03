import {
  AdminEmptyState,
  AdminShell,
  AdminStatusPanel,
} from "@/components/admin/AdminShell";
import { requireAdminPage } from "@/lib/auth/admin";

export default async function AdminPage() {
  const session = await requireAdminPage();

  return (
    <AdminShell sessionEmail={session.email}>
      <AdminEmptyState />
      <AdminStatusPanel />
    </AdminShell>
  );
}
