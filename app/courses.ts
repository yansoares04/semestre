import { db } from "./client";

export type Slot = {
  id: string;
  weekday: number;
  starts_at: string;
  ends_at: string;
};
export type Course = {
  id: string;
  name: string;
  code: string;
  professor: string;
  room: string;
  color: string;
  workload_hours: number;
  exam_count: number | null;
  passing_grade: number | null;
  absence_limit_pct: number;
  class_schedules: Slot[];
};
export const days = [
  "Segunda",
  "Terça",
  "Quarta",
  "Quinta",
  "Sexta",
  "Sábado",
  "Domingo",
];
export const colors = [
  "#087154",
  "#4464c8",
  "#9650bd",
  "#cf5530",
  "#b43167",
  "#077e96",
];
export const duration = (s: Slot) =>
  s.starts_at.slice(0, 5) + " – " + s.ends_at.slice(0, 5);
export function blank(): Course {
  return {
    id: crypto.randomUUID(),
    name: "",
    code: "",
    professor: "",
    room: "",
    color: colors[0],
    workload_hours: 60,
    exam_count: 3,
    passing_grade: 7,
    absence_limit_pct: 25,
    class_schedules: [],
  };
}
export async function readCourses(uid: string, term: string) {
  const { data, error } = await db
    .from("courses")
    .select(
      "id,name,code,professor,room,color,workload_hours,exam_count,passing_grade,absence_limit_pct,class_schedules(id,weekday,starts_at,ends_at)",
    )
    .eq("user_id", uid)
    .eq("term_id", term)
    .order("name");
  if (error) throw error;
  return (data as Course[]).map((c) => ({
    ...c,
    code: c.code ?? "",
    professor: c.professor ?? "",
    room: c.room ?? "",
    class_schedules: c.class_schedules
      .map((s) => ({
        ...s,
        starts_at: s.starts_at.slice(0, 5),
        ends_at: s.ends_at.slice(0, 5),
      }))
      .sort(
        (a, b) =>
          a.weekday - b.weekday || a.starts_at.localeCompare(b.starts_at),
      ),
  }));
}

// IDs estáveis permitem repetir o envio se a conexão cair entre as duas tabelas.
export async function writeCourse(
  uid: string,
  term: string,
  c: Course,
  previous?: Course,
) {
  const { class_schedules, ...fields } = c;
  const { error } = await db
    .from("courses")
    .upsert(
      { ...fields, name: c.name.trim(), user_id: uid, term_id: term },
      { onConflict: "user_id,id" },
    );
  if (error) throw error;
  if (class_schedules.length) {
    const rows = class_schedules.map((s) => ({
      ...s,
      user_id: uid,
      course_id: c.id,
    }));
    const result = await db
      .from("class_schedules")
      .upsert(rows, { onConflict: "user_id,id" });
    if (result.error) throw result.error;
  }
  // Só remove os encontros retirados explicitamente após salvar os demais.
  const removed = previous?.class_schedules.filter(
    (s) => !class_schedules.some((x) => x.id === s.id),
  );
  if (removed?.length) {
    const result = await db
      .from("class_schedules")
      .delete()
      .eq("user_id", uid)
      .eq("course_id", c.id)
      .in(
        "id",
        removed.map((s) => s.id),
      );
    if (result.error) throw result.error;
  }
}
export async function deleteCourse(uid: string, term: string, id: string) {
  const { error } = await db
    .from("courses")
    .delete()
    .eq("user_id", uid)
    .eq("term_id", term)
    .eq("id", id)
    .select("id")
    .single();
  if (error) throw error;
}
