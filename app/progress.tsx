import { useState, useEffect } from "react";
import { TrendingUp, CalendarRange } from "lucide-react";
import { db, Term } from "./client";
import { Course } from "./courses";

const fmt = (n: number) =>
  n.toLocaleString("pt-BR", {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  });
export function Period({
  today,
  start,
  end,
}: {
  today: string;
  start?: string | null;
  end?: string | null;
}) {
  const diff = (a: string, b: string) =>
    (Date.parse(a) - Date.parse(b)) / 86400000;
  const complete = start && end;
  const percent = complete
    ? Math.max(
        0,
        Math.min(
          100,
          Math.floor((100 * diff(today, start)) / (diff(end, start) || 1)),
        ),
      )
    : 0;
  const days = complete ? diff(end, today) : 0;
  return (
    <a href="#calendario" className="block mt-4 text-sm text-white max-w-sm">
      <span className="flex gap-2 items-center">
        <CalendarRange size={16} />
        {!complete
          ? "Definir datas do semestre →"
          : today < start
            ? diff(start, today) === 1
              ? "Começa amanhã"
              : "Começa em " + diff(start, today) + " dias"
            : days < 0
              ? "Período encerrado"
              : days === 0
                ? "Último dia de aula"
                : days === 1
                  ? "Falta 1 dia"
                  : "Faltam " + days + " dias"}
        {complete && <b className="ml-auto">{days <= 0 ? 100 : percent}%</b>}
      </span>
      {complete && (
        <progress
          max={100}
          value={days <= 0 ? 100 : percent}
          className="mt-2 w-full"
        />
      )}
    </a>
  );
}

type Summary = {
  id: string;
  name: string;
  term_id: string;
  workload_hours: number;
  absence_limit_pct: number;
  exam_count: number | null;
  grades: {
    score: number | null;
    weight: number;
    is_final: boolean;
    created_at: string;
  }[];
  attendance: { absent_minutes: number }[];
};
function stats(c: Summary) {
  const regular = c.grades.filter((g) => !g.is_final);
  const done = regular
    .filter((g) => g.score !== null)
    .sort((a, b) => a.created_at.localeCompare(b.created_at));
  const weight = done.reduce((s, g) => s + g.weight, 0);
  const average = weight
    ? done.reduce((s, g) => s + g.score! * g.weight, 0) / weight
    : null;
  const finished =
    average !== null &&
    done.length === regular.length &&
    done.length >= (c.exam_count || 1);
  const used = c.attendance.reduce((s, x) => s + x.absent_minutes, 0);
  const pct = (100 * used) / (60 * c.workload_hours);
  return { ...c, done, average, finished, pct };
}
export function Performance({
  uid,
  terms,
  courses,
}: {
  uid: string;
  terms: Term[];
  courses?: Course[];
}) {
  const [rows, set] = useState<Summary[]>([]);
  const [status, state] = useState("loading");
  const [retry, reload] = useState(0);
  const ids = terms.map((t) => t.id).join(",");
  useEffect(() => {
    let live = true;
    state("loading");
    db.from("courses")
      .select(
        "id,name,term_id,workload_hours,absence_limit_pct,exam_count,grades(score,weight,is_final,created_at),attendance(absent_minutes)",
      )
      .eq("user_id", uid)
      .in("term_id", ids.split(","))
      .order("name")
      .then(({ data, error }) => {
        if (!live) return;
        if (error) state("error");
        else {
          set(data);
          state("ready");
        }
      });
    return () => {
      live = false;
    };
  }, [uid, ids, retry]);
  if (status === "loading")
    return <p className="muted text-sm">Carregando desempenho…</p>;
  if (status === "error")
    return (
      <button onClick={() => reload(retry + 1)}>Recarregar desempenho</button>
    );
  const all = rows.map(stats);
  function ira(groups: typeof all) {
    const done = groups.filter((c) => c.finished);
    const h = done.reduce((s, c) => s + c.workload_hours, 0);
    return h
      ? fmt(done.reduce((s, c) => s + c.average! * c.workload_hours, 0) / h)
      : "—";
  }
  if (!courses)
    return (
      <div className="mt-3 text-sm">
        <p>
          IRA estimado · <strong className="accent text-lg">{ira(all)}</strong>
        </p>
        <p className="muted mt-1">
          Estimativa pelas médias das matérias com todas as notas lançadas,
          ponderadas pela carga horária. Não considera prova final nem ajustes
          do SIGAA.
        </p>
        {terms.map((t) => (
          <details key={t.id} className="mt-3 border-t pt-3">
            <summary className="cursor-pointer">
              {t.name} · Média estimada{" "}
              {ira(all.filter((c) => c.term_id === t.id))}
            </summary>
            {all
              .filter((c) => c.term_id === t.id)
              .map((c) => (
                <p key={c.id} className="mt-2 break-words">
                  {c.name} · {c.finished ? fmt(c.average!) : "Em andamento"}
                </p>
              ))}
          </details>
        ))}
      </div>
    );
  return (
    <section className="panel p-5">
      <div className="flex items-center justify-between flex-wrap gap-2">
        <h2>
          <TrendingUp size={18} />
          Desempenho
        </h2>
        <a href="#periodos" className="accent text-sm font-semibold">
          Histórico e IRA →
        </a>
      </div>
      {all.map((c) => (
        <a
          key={c.id}
          className="metricRow"
          href={"#materia/" + c.id + "/notas"}
        >
          <div className="min-w-0 break-words">
            <strong>{c.name}</strong>
            <p className="muted text-xs mt-1">
              {c.done.length
                ? "Notas lançadas · " +
                  c.done.map((g) => fmt(g.score!)).join(" → ")
                : "Sem notas lançadas"}
            </p>
          </div>
          <div>
            <span className="muted text-xs block">Média</span>
            <strong>{c.average === null ? "—" : fmt(c.average)}</strong>
          </div>
          <div>
            <span className="muted text-xs block">Faltas / limite</span>
            <strong
              className={
                c.pct >= c.absence_limit_pct * 0.8
                  ? "text-orange-600"
                  : "accent"
              }
            >
              {+c.pct.toFixed(2)}% / {c.absence_limit_pct}%
            </strong>
          </div>
        </a>
      ))}
    </section>
  );
}
