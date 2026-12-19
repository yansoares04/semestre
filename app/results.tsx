import { useEffect, useState } from "react";
import { Calculator, Trash2, Clock, Plus, Pencil } from "lucide-react";
import { db } from "./client";
import type { Course } from "./courses";

type Grade = { id: string; title: string; score: string; weight: string };
type Absence = {
  id: string;
  class_date: string;
  absent_minutes: number;
  reason: string;
};
const fresh = (n: number): Grade => ({
  id: crypto.randomUUID(),
  title: "Prova " + n,
  weight: "1",
  score: "",
});
const hours = (m: number) =>
  Math.floor(m / 60) + "h" + (m % 60 ? String(m % 60).padStart(2, "0") : "");
const decimal = (v: number) => v.toFixed(2).replace(".", ",");
// Contas em centésimos de nota e milésimos de peso para arredondar a meta sempre para cima.
function summary(rows: Grade[], goal: string) {
  let points = 0,
    done = 0,
    left = 0,
    count = 0;
  for (const r of rows) {
    const w = Math.round(+r.weight * 1000);
    if (w <= 0 || +r.score < 0 || +r.score > 10)
      return { average: "—", message: "Confira as notas e os pesos." };
    if (r.score === "") left += w;
    else {
      done += w;
      points += Math.round(+r.score * 100) * w;
      count++;
    }
  }
  const average = done ? decimal(Math.round(points / done) / 100) : "—";
  const gap = Math.round(+goal * 100) * (done + left) - points;
  const required = decimal(Math.ceil(gap / left) / 100);
  const message = !rows.length
    ? "Adicione uma avaliação para simular."
    : goal === "" || +goal < 0 || +goal > 10
      ? "Informe uma meta de 0 a 10."
      : !left
        ? gap <= 0
          ? "Meta atingida."
          : "Média abaixo da meta."
        : gap <= 0
          ? "Meta garantida mesmo com zero nas restantes."
          : gap > 1000 * left
            ? "Mesmo com nota 10 nas restantes, a média fica abaixo da meta."
            : rows.length - count === 1
              ? "Você precisa de " + required + " na última avaliação."
              : "Você precisa de média ponderada " +
                required +
                " nas " +
                (rows.length - count) +
                " avaliações restantes.";
  return { average, message };
}

export default function Results({
  uid,
  course,
  today,
}: {
  uid: string;
  course: Course;
  today: string;
}) {
  const [rows, setRows] = useState<Grade[]>([]);
  const [abs, setAbs] = useState<Absence[]>([]);
  const [status, setStatus] = useState("loading");
  const [retry, refresh] = useState(0);
  const [goal, target] = useState(String(course.passing_grade ?? 7));
  const [busy, lock] = useState(false);
  const [notice, say] = useState("");
  const [warning, warn] = useState("");
  const [dirty, mark] = useState(false);
  const [entry, edit] = useState<Absence | null>(null);
  const course_id = course.id;
  const owner = { user_id: uid, course_id };
  useEffect(() => {
    let live = true;
    async function load() {
      const [g, a] = await Promise.all([
        db
          .from("grades")
          .select("id,title,score,weight")
          .match({ user_id: uid, course_id, is_final: false })
          .order("created_at")
          .order("title"),
        db
          .from("attendance")
          .select("id,class_date,absent_minutes,reason")
          .match({ user_id: uid, course_id })
          .order("class_date", { ascending: false }),
      ]);
      if (!live) return;
      if (g.error || a.error) {
        setStatus("error");
        return;
      }
      const grades: Grade[] = g.data.map((r) => ({
        ...r,
        score: String(r.score ?? ""),
        weight: String(r.weight),
      }));
      const n = course.exam_count ?? 0;
      while (grades.length < Math.min(n, 100))
        grades.push(fresh(grades.length + 1));
      setRows(grades);
      setAbs(a.data);
      setStatus("ready");
    }
    load().catch(() => {
      if (live) setStatus("error");
    });
    return () => {
      live = false;
    };
  }, [uid, course_id, course.exam_count, retry]);
  if (status === "loading") return <p>Carregando notas e faltas…</p>;
  if (status === "error")
    return (
      <button
        onClick={() => {
          setStatus("loading");
          refresh(retry + 1);
        }}
      >
        Falha ao carregar. Tentar novamente
      </button>
    );
  const { average, message } = summary(rows, goal);
  const limit = Math.floor(
    course.workload_hours * course.absence_limit_pct * 0.6 + 1e-8,
  );
  const used = abs.reduce((s, r) => s + r.absent_minutes, 0);
  function change(next: Grade[]) {
    mark(true);
    say("");
    setRows(next);
  }
  async function save() {
    if (rows.some((r) => !r.title.trim()))
      return say("Preencha o nome de cada avaliação.");
    lock(true);
    try {
      const { error } = await db.from("grades").upsert(
        rows.map((r) => ({
          ...owner,
          ...r,
          title: r.title.trim(),
          score: r.score === "" ? null : +r.score,
          weight: +r.weight,
          is_final: false,
        })),
        { onConflict: "user_id,id" },
      );
      if (error) throw error;
      say("Notas salvas.");
      mark(false);
    } catch {
      say("Não foi possível salvar. Tente novamente.");
    } finally {
      lock(false);
    }
  }
  async function remove(r: Grade | Absence) {
    const grade = "weight" in r;
    if (
      !confirm(
        grade
          ? "Excluir esta avaliação e sua nota?"
          : "Excluir este registro de falta?",
      )
    )
      return;
    lock(true);
    try {
      const { error } = await db
        .from(grade ? "grades" : "attendance")
        .delete()
        .match({ ...owner, id: r.id });
      if (error) throw error;
      if (grade) {
        setRows(rows.filter((x) => x.id !== r.id));
        say("Avaliação removida.");
      } else {
        setAbs(abs.filter((x) => x.id !== r.id));
        warn("");
      }
    } catch {
      (grade ? say : warn)("Falha ao excluir. Tente novamente.");
    } finally {
      lock(false);
    }
  }
  async function record(form: HTMLFormElement) {
    if (!entry) return;
    const data = new FormData(form);
    const minutes =
      Number(data.get("hours")) * 60 + Number(data.get("minutes"));
    const row = {
      id: entry.id,
      class_date: String(data.get("day")),
      absent_minutes: minutes,
      reason: String(data.get("reason")).trim(),
    };
    if (
      !minutes ||
      minutes > 1440 ||
      abs
        .filter((x) => x.id !== row.id && x.class_date === row.class_date)
        .reduce((s, x) => s + x.absent_minutes, minutes) > 1440
    )
      return warn(
        "Informe uma duração positiva e respeite o limite de 24h por dia.",
      );
    lock(true);
    try {
      const { error } = await db
        .from("attendance")
        .upsert({ ...owner, ...row }, { onConflict: "user_id,id" });
      if (error) throw error;
      setAbs(
        [...abs.filter((x) => x.id !== row.id), row].sort((a, b) =>
          b.class_date.localeCompare(a.class_date),
        ),
      );
      edit(null);
      warn("Falta salva.");
    } catch {
      warn("Falha ao salvar a falta. Tente novamente.");
    } finally {
      lock(false);
    }
  }
  return (
    <div className="results space-y-5">
      <div className="grid gap-4 md:grid-cols-2">
        <article className="panel p-5">
          <h2>
            <Calculator size={18} />
            Simulador de média
          </h2>
          <div className="flex items-end gap-6 my-3">
            <div>
              <span className="muted text-sm">Média parcial</span>
              <strong className="block text-3xl accent">{average}</strong>
            </div>
            <label className="w-24">
              Meta
              <input
                type="number"
                step=".01"
                min="0"
                max="10"
                value={goal}
                onChange={(e) => target(e.target.value)}
              />
            </label>
          </div>
          <p className="font-semibold" aria-live="polite">
            {message}
          </p>
          <p className="muted mt-2 text-xs">
            A simulação é temporária. Para fixar a meta, use Editar matéria.
          </p>
        </article>
        <article className="panel p-5">
          <h2>
            <Clock size={18} />
            Faltas
          </h2>
          <p className="mt-3 muted text-sm">
            {course.workload_hours}h de aula · limite de{" "}
            {course.absence_limit_pct}%
          </p>
          <p className="mt-1">
            <strong className="text-3xl">{hours(used)}</strong> de{" "}
            {hours(limit)}
          </p>
          <div
            className="my-4 h-2 rounded-full overflow-hidden"
            style={{ background: "var(--line)" }}
          >
            <div
              className="h-full"
              style={{
                width: Math.min(100, (100 * used) / (limit || 1)) + "%",
                background:
                  used > limit
                    ? "#dc5050"
                    : used >= limit * 0.8
                      ? "#db8713"
                      : "#109873",
              }}
            />
          </div>
          <strong className={used > limit ? "text-red-500" : ""}>
            {used > limit
              ? "Limite excedido em " + hours(used - limit)
              : used === limit
                ? "Limite atingido"
                : hours(limit - used) + " disponíveis até o limite"}
          </strong>
        </article>
      </div>
      <form
        className="panel p-4 sm:p-6"
        onSubmit={(e) => {
          e.preventDefault();
          save();
        }}
      >
        <fieldset disabled={busy}>
          <h2>Avaliações</h2>
          <p className="muted text-sm my-2">
            Deixe a nota em branco se a avaliação estiver pendente. Pesos iguais
            dão a média simples.
          </p>
          {rows.map((r, i) => (
            <div key={r.id} className="gradeLine">
              {(["title", "score", "weight"] as const).map((k, j) => (
                <label key={k}>
                  {["Avaliação", "Nota", "Peso"][j]}
                  <input
                    required={j !== 1}
                    {...(j
                      ? {
                          type: "number",
                          min: j === 1 ? 0 : 0.001,
                          max: j === 1 ? 10 : 99999,
                          step: j === 1 ? ".01" : ".001",
                          placeholder: "—",
                        }
                      : {})}
                    value={r[k]}
                    onChange={(e) =>
                      change(
                        rows.map((x, n) =>
                          i === n ? { ...r, [k]: e.target.value } : x,
                        ),
                      )
                    }
                  />
                </label>
              ))}
              <button
                type="button"
                aria-label={"Excluir " + r.title}
                onClick={() => remove(r)}
              >
                <Trash2 size={17} />
              </button>
            </div>
          ))}
          {rows.length < (course.exam_count ?? 0) && (
            <p className="my-3">
              Há {course.exam_count} provas previstas. Ajuste a quantidade em
              Editar matéria para evitar que as linhas em branco voltem.
            </p>
          )}
          <div className="flex flex-wrap items-center justify-between gap-4 mt-5">
            <button
              type="button"
              className="accent flex items-center gap-1 font-semibold"
              onClick={() => change([...rows, fresh(rows.length + 1)])}
            >
              <Plus size={16} />
              Adicionar avaliação
            </button>
            <button className="primary" disabled={!rows.length}>
              Salvar notas
            </button>
          </div>
          <p role="status" className="text-sm mt-2">
            {notice} {dirty && "Salve suas alterações antes de sair."}
          </p>
        </fieldset>
      </form>
      <article className="panel p-4 sm:p-6">
        <div className="flex flex-wrap gap-3 justify-between">
          <h2>Histórico de faltas</h2>
          {!entry && (
            <button
              className="primary"
              disabled={busy}
              onClick={() => {
                warn("");
                edit({
                  id: crypto.randomUUID(),
                  class_date: today,
                  absent_minutes: 60,
                  reason: "",
                });
              }}
            >
              Registrar falta
            </button>
          )}
        </div>
        {entry && (
          <form
            key={entry.id}
            onSubmit={(e) => {
              e.preventDefault();
              record(e.currentTarget);
            }}
          >
            <fieldset
              disabled={busy}
              className="grid grid-cols-2 gap-3 mt-4 sm:grid-cols-4"
            >
              <label className="col-span-2">
                Data da aula
                <input
                  required
                  name="day"
                  type="date"
                  defaultValue={entry.class_date}
                />
              </label>
              <label>
                Horas
                <input
                  required
                  name="hours"
                  type="number"
                  min="0"
                  max="24"
                  defaultValue={Math.floor(entry.absent_minutes / 60)}
                />
              </label>
              <label>
                Minutos
                <input
                  required
                  name="minutes"
                  type="number"
                  min="0"
                  max="59"
                  defaultValue={entry.absent_minutes % 60}
                />
              </label>
              <label className="col-span-full">
                Observação (opcional)
                <input name="reason" defaultValue={entry.reason ?? ""} />
              </label>
              <button
                type="button"
                onClick={() => {
                  edit(null);
                  warn("");
                }}
              >
                Cancelar
              </button>
              <button className="primary">Salvar falta</button>
            </fieldset>
          </form>
        )}
        <p role="status" className="my-3 text-sm muted">
          {warning ||
            (!abs.length && !entry ? "Nenhuma falta registrada." : "")}
        </p>
        {abs.map((a) => (
          <div key={a.id} className="flex gap-4 items-center py-3 border-t">
            <div className="flex-1 min-w-0 break-words">
              <strong>
                {a.class_date.split("-").reverse().join("/")} ·{" "}
                {hours(a.absent_minutes)}
              </strong>
              <p className="muted">{a.reason}</p>
            </div>
            <button
              disabled={busy || !!entry}
              aria-label="Editar falta"
              onClick={() => {
                warn("");
                edit(a);
              }}
            >
              <Pencil size={17} />
            </button>
            <button
              disabled={busy || !!entry}
              aria-label="Excluir falta"
              onClick={() => remove(a)}
            >
              <Trash2 size={17} />
            </button>
          </div>
        ))}
      </article>
    </div>
  );
}
