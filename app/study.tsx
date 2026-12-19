import { useEffect, useState } from "react";
import { Timer, Trash2, Plus, Minus } from "lucide-react";
import { db } from "./client";
import type { Course } from "./courses";

// Registros privados separados do texto do caderno por um marcador reservado.
const marker = "<!--semestre:estudo:v1-->";
type RecordItem = {
  id: string;
  course_id: string;
  title: string;
  seconds: number;
  total: number;
  done: number;
  date: string;
};
type Clock = { id: string; course: string; start: number; elapsed: number };
const display = (s: number) =>
  [Math.floor(s / 3600), Math.floor(s / 60) % 60, s % 60]
    .map((n) => String(n).padStart(2, "0"))
    .join(":");
const blank = (course: string): Clock => ({
  id: crypto.randomUUID(),
  course,
  start: 0,
  elapsed: 0,
});
export default function Study({
  uid,
  term,
  courses,
}: {
  uid: string;
  term: string;
  courses: Course[];
}) {
  const key = "semestre.timer." + uid + "." + term;
  const [clock, update] = useState<Clock>(() => {
    try {
      const stored = JSON.parse(localStorage.getItem(key) || "null");
      if (stored && courses.some((c) => c.id === stored.course)) return stored;
    } catch {}
    return blank(courses[0].id);
  });
  const [now, tick] = useState(Date.now);
  const [items, set] = useState<RecordItem[]>([]);
  const [busy, lock] = useState(false);
  const [msg, report] = useState("");
  const [loaded, ready] = useState(false);
  const [retry, reload] = useState(0);
  const [adding, show] = useState(false);
  const ids = courses.map((c) => c.id).join(",");
  useEffect(() => {
    if (!clock.start) return;
    const id = setInterval(() => tick(Date.now()), 1000);
    return () => clearInterval(id);
  }, [clock.start]);
  useEffect(() => {
    let live = true;
    db.from("notes")
      .select("id,course_id,title,markdown")
      .eq("user_id", uid)
      .in("course_id", ids.split(","))
      .like("markdown", marker + "%")
      .order("updated_at", { ascending: false })
      .then(({ data, error }) => {
        if (!live) return;
        if (error) return report("Falha ao carregar estudos.");
        const entries: RecordItem[] = [];
        for (const row of data) {
          if (!row.markdown.startsWith(marker)) continue;
          try {
            const v = JSON.parse(row.markdown.slice(marker.length));
            if (typeof v.seconds === "number" && typeof v.date === "string")
              entries.push({
                ...v,
                id: row.id,
                title: row.title,
                course_id: row.course_id,
              });
          } catch {}
        }
        set(entries);
        ready(true);
        report("");
      });
    return () => {
      live = false;
    };
  }, [uid, ids, retry]);
  const elapsed = Math.floor(
    (clock.elapsed + (clock.start ? Math.max(0, now - clock.start) : 0)) / 1000,
  );
  function change(next: Clock) {
    update(next);
    tick(Date.now());
    try {
      localStorage.setItem(key, JSON.stringify(next));
    } catch {
      report("O navegador não conseguiu guardar o cronômetro neste aparelho.");
    }
  }
  function pause() {
    const next = {
      ...clock,
      start: 0,
      elapsed:
        clock.elapsed +
        (clock.start ? Math.max(0, Date.now() - clock.start) : 0),
    };
    change(next);
    return next;
  }
  async function save(item: RecordItem, remove = false) {
    if (remove && !confirm("Excluir este registro de estudo?")) return false;
    lock(true);
    report("");
    try {
      const { id, course_id, title, ...details } = item;
      const table = db.from("notes");
      const { error } = remove
        ? await table.delete().match({ user_id: uid, id, course_id })
        : await table.upsert(
            {
              user_id: uid,
              id,
              course_id,
              title,
              markdown: marker + JSON.stringify(details),
              updated_at: new Date().toISOString(),
            },
            { onConflict: "user_id,id" },
          );
      if (error) throw error;
      set((old) => [
        ...(remove ? [] : [item]),
        ...old.filter((x) => x.id !== id),
      ]);
      return true;
    } catch {
      report("Falha ao salvar. Tente novamente.");
      return false;
    } finally {
      lock(false);
    }
  }
  const current = items.filter((i) => i.course_id === clock.course);
  const sessions = current.filter((i) => i.seconds);
  const goals = current.filter((i) => i.total);
  const date = () => new Date(Date.now() - 10800000).toISOString().slice(0, 10);
  const trash = (v: RecordItem) => (
    <button
      type="button"
      className="p-2 muted"
      aria-label={"Excluir " + v.title}
      onClick={() => save(v, true)}
    >
      <Trash2 size={16} />
    </button>
  );
  return (
    <section className="panel p-5">
      <h2>
        <Timer size={18} />
        Hora de estudar
      </h2>
      {msg && (
        <p role="alert" className="my-2 text-sm">
          {msg}{" "}
          {!loaded && (
            <button onClick={() => reload(retry + 1)}>Tentar novamente</button>
          )}
        </p>
      )}
      <fieldset disabled={busy || !loaded} className="mt-3 min-w-0">
        <select
          className="w-full"
          aria-label="Matéria de estudo"
          disabled={!!clock.start || !!clock.elapsed}
          value={clock.course}
          onChange={(e) => {
            change(blank(e.target.value));
            show(false);
          }}
        >
          {courses.map((c) => (
            <option key={c.id} value={c.id}>
              {c.name}
            </option>
          ))}
        </select>
        <div className="flex items-center justify-between gap-2 flex-wrap my-4">
          <strong className="text-3xl tabular-nums accent">
            {display(elapsed)}
          </strong>
          <button
            className="primary"
            onClick={() =>
              clock.start ? pause() : change({ ...clock, start: Date.now() })
            }
          >
            {clock.start ? "Pausar" : clock.elapsed ? "Continuar" : "Iniciar"}
          </button>
        </div>
        {(!!clock.start || !!clock.elapsed) && (
          <div className="flex justify-between items-center text-sm my-3">
            <button
              onClick={() => {
                if (confirm("Descartar tempo atual?"))
                  change(blank(clock.course));
              }}
            >
              Descartar
            </button>
            <button
              disabled={!elapsed}
              className="accent font-semibold"
              onClick={async () => {
                const paused = pause();
                if (
                  await save({
                    id: clock.id,
                    course_id: clock.course,
                    title: "Sessão de estudo",
                    date: date(),
                    total: 0,
                    done: 0,
                    seconds: Math.floor(paused.elapsed / 1000),
                  })
                )
                  change(blank(clock.course));
              }}
            >
              Salvar sessão
            </button>
          </div>
        )}
        <details className="text-sm muted">
          <summary className="cursor-pointer">
            Tempo salvo · {display(sessions.reduce((s, v) => s + v.seconds, 0))}
          </summary>
          {sessions.map((v) => (
            <div className="flex justify-between items-center" key={v.id}>
              {v.date.split("-").reverse().join("/")} · {display(v.seconds)}
              {trash(v)}
            </div>
          ))}
        </details>
        <div className="border-t mt-4 pt-4 flex items-center justify-between gap-2">
          <strong>Metas de questões</strong>
          <button
            className="text-sm accent font-semibold"
            onClick={() => show(!adding)}
          >
            {adding ? "Cancelar" : "+ Nova meta"}
          </button>
        </div>
        {adding && (
          <form
            className="my-3 space-y-3"
            onSubmit={async (e) => {
              e.preventDefault();
              const f = new FormData(e.currentTarget);
              if (
                await save({
                  id: crypto.randomUUID(),
                  course_id: clock.course,
                  title: String(f.get("name")).trim(),
                  total: Number(f.get("total")),
                  done: 0,
                  seconds: 0,
                  date: date(),
                })
              )
                show(false);
            }}
          >
            <label className="block">
              Nome da lista
              <input
                name="name"
                required
                pattern={".*\\S.*"}
                placeholder="Ex. Lista de vetores"
                maxLength={100}
              />
            </label>
            <label className="block">
              Total de questões
              <input name="total" type="number" required min="1" max="100000" />
            </label>
            <button className="primary">Criar meta</button>
          </form>
        )}
        {!adding && !goals.length && (
          <p className="muted text-sm mt-2">
            Crie uma meta para acompanhar uma lista.
          </p>
        )}
        {goals.map((v) => (
          <div className="mt-3 text-sm" key={v.id}>
            <p className="break-words font-semibold">{v.title}</p>
            <progress value={v.done} max={v.total} className="w-full" />
            <div className="flex items-center gap-2">
              <span className="mr-auto">
                {v.done} de {v.total}
                {v.done === v.total ? " · Concluída" : ""}
              </span>
              {[-1, 1].map((n) => (
                <button
                  className="border p-2 rounded-lg"
                  key={n}
                  aria-label={n === 1 ? "Somar questão" : "Retirar questão"}
                  disabled={v.done + n < 0 || v.done + n > v.total}
                  onClick={() => save({ ...v, done: v.done + n })}
                >
                  {n === 1 ? <Plus size={16} /> : <Minus size={16} />}
                </button>
              ))}
              {trash(v)}
            </div>
          </div>
        ))}
      </fieldset>
    </section>
  );
}
