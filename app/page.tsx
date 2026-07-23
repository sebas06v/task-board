import { redirect } from "next/navigation";
import { getCurrentUser } from "@/lib/current-user";
import { AppShell } from "@/components/AppShell";

export default async function Home() {
  const user = await getCurrentUser();
  // Belt-and-suspenders: middleware already redirects unauthenticated page
  // requests to /login, but guard here too in case middleware is bypassed.
  if (!user) redirect("/login");

  return <AppShell user={user} />;
}
