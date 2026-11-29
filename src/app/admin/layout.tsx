import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { isAdmin } from "@/lib/auth/admin-check";
import { AdminShell } from "@/components/admin/admin-shell";

export const metadata: Metadata = {
  title: "ZIVEXO Company Admin",
  robots: {
    index: false,
    follow: false,
    nocache: true,
  },
};

export default async function AdminLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const supabase = await createClient();
  const {
    data: { user },
    error,
  } = await supabase.auth.getUser();

  if (error || !user) {
    redirect("/login");
  }

  if (!isAdmin(user.email)) {
    redirect("/dashboard");
  }

  return <AdminShell>{children}</AdminShell>;
}
