import DeletedUsersPageClient from "@/components/DeletedUsers";
import { getCurrentUser } from "@/lib/getuser";
import { redirect } from "next/navigation";
import { UserRole } from "@/types/role";

export default async function DeletedUsersPage() {
  const user = await getCurrentUser();

  if (!user?.userId) {
    redirect("/login");
  }

  const allowedRoles: UserRole[] = ["super-admin", "admin", "hr"];

  if (!allowedRoles.includes(user.role as UserRole)) {
    redirect("/unauthorized");
  }

  return <DeletedUsersPageClient canRestore={user.role === "admin" || user.role === "super-admin"} />;
}
