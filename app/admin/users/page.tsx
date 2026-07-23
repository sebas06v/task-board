import { redirect } from "next/navigation";
import { getCurrentUser } from "@/lib/current-user";
import { UsersAdmin } from "@/components/admin/UsersAdmin";

export default async function AdminUsersPage() {
  const user = await getCurrentUser();
  // Middleware already gates /admin to admins, but re-check at the data layer.
  if (!user) redirect("/login");
  if (user.systemRole !== "ADMIN") redirect("/");

  return <UsersAdmin currentUserId={user.id} />;
}
