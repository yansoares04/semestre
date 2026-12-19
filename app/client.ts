import { createClient } from "@supabase/supabase-js";

// Chave publicável. As políticas do Supabase validam a conta em cada consulta.
export const db = createClient(
  "https://ewirfbqhcxpbrjnjbfme.supabase.co",
  "sb_publishable_vUyNic7bXzrr0NVRphsTnA_KZry-49w",
  { auth: { detectSessionInUrl: false } },
);

export type Term = {
  id: string;
  name: string;
  active: boolean;
  starts_on: string | null;
  ends_on: string | null;
};

export async function loadTerms(uid: string) {
  const profile = await db
    .from("profiles")
    .select("user_id")
    .eq("user_id", uid)
    .maybeSingle();
  if (profile.error) throw profile.error;
  if (!profile.data) throw new Error("sem-perfil");
  const { data, error } = await db
    .from("terms")
    .select("id,name,active,starts_on,ends_on")
    .eq("user_id", uid)
    .order("name", { ascending: false });
  if (error) throw error;
  return data as Term[];
}

// A troca é um único upsert. Se ocorrer conflito, toda a operação é revertida.
// Apenas nome, dono e status são enviados, preservando IDs e datas.
export async function saveTerm(
  uid: string,
  terms: Term[],
  name: string,
  activate: boolean,
) {
  const current = terms.find((t) => t.active);
  const row = { user_id: uid, name, active: activate || !current };
  const table = db.from("terms");
  const { error } =
    current && activate
      ? await table.upsert(
          [{ user_id: uid, name: current.name, active: false }, row],
          { onConflict: "user_id,name" },
        )
      : terms.some((t) => t.name === name)
        ? await table.upsert(row, { onConflict: "user_id,name" })
        : await table.insert(row);
  if (error) throw error;
}
