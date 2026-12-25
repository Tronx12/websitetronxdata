import AdminUsersPage from "@/components/Users";
import { getCurrentUser } from "@/lib/getuser";
import { redirect } from "next/navigation";

export default async function SuperAdminUsersPage() {
  const user = await getCurrentUser();

  if (!user?.userId) {
    redirect("/login");
  }

  if (user.role !== "super-admin") {
    redirect("/unauthorized");
  }

  return <AdminUsersPage canDelete={true} />;
}
