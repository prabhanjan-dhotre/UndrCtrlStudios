import type { ReactNode } from "react";
import { supabaseServer } from "@/lib/supabase/server";
import { NotificationBell } from "@/components/notification-bell";

export const metadata = {
  title: "UndrCtrl Studios",
  description: "Booking, shoot timer, billing and asset management",
};

// Design tokens come from the approved canvas (Claude Design); the full app chrome
// lands with M2 screens. viewport ensures correct phone rendering (6-7in, Safari/Chrome).
export const viewport = { width: "device-width", initialScale: 1 };

export default async function RootLayout({ children }: { children: ReactNode }) {
  const supabase = await supabaseServer();
  const { data: { user } } = await supabase.auth.getUser();
  const { data: notifications } = user
    ? await supabase.from("notifications").select("id, category, title, body, link, read_at, created_at").eq("user_id", user.id).order("created_at", { ascending: false }).limit(30)
    : { data: null };

  return (
    <html lang="en">
      <body style={{ margin: 0, fontFamily: "Inter, system-ui, sans-serif", background: "#F7F6F3", color: "#3E3532" }}>
        {user ? <NotificationBell initial={notifications ?? []} /> : null}
        {children}
      </body>
    </html>
  );
}
