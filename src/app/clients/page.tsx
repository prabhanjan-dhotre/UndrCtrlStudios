// S12 Clients — list + create/edit. BK-09 duplicate warning, BK-10 GSTIN/PAN validation,
// AU-06 masked PAN with logged reveals. Module access itself is RLS-gated (private.has_module);
// this page additionally resolves the PAN field-visibility overlay for the signed-in viewer.
import { supabaseServer } from "@/lib/supabase/server";
import { myFieldVisibility } from "@/lib/field-visibility";
import { maskPan } from "@/lib/gstin";
import { ClientsClient } from "./clients-client";

export default async function ClientsPage() {
  const supabase = await supabaseServer();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) return null;

  const panVisibility = await myFieldVisibility(supabase, user.id, "clients.pan");

  const { data: myProfiles } = await supabase.from("user_profiles").select("profile_id").eq("user_id", user.id);
  const myProfileIds = (myProfiles ?? []).map((p) => p.profile_id);
  const { data: perms } = myProfileIds.length
    ? await supabase.from("profile_permissions").select("can_create").eq("module", "clients").in("profile_id", myProfileIds)
    : { data: [] };
  const canCreate = (perms ?? []).some((p) => p.can_create);

  const { data: rows } = await supabase
    .from("clients")
    .select("id, client_type, company_name, contact_name, mobile, email, address, pan, gstin, active, created_at")
    .order("created_at", { ascending: false });

  const clients = (rows ?? []).map((c) => ({
    ...c,
    pan: panVisibility === "hidden" ? null : panVisibility === "masked" ? (c.pan ? maskPan(c.pan) : null) : c.pan,
    panMasked: panVisibility === "masked" && Boolean(c.pan),
    panHidden: panVisibility === "hidden",
  }));

  return <ClientsClient initialClients={clients} canCreate={canCreate} panVisibility={panVisibility} />;
}
