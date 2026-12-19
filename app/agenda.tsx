import { useEffect, useState, useRef, FormEvent } from "react";
import {
  ChevronLeft,
  ChevronRight,
  Plus,
  Pencil,
  Trash2,
  X,
} from "lucide-react";
import { db } from "./client";
import { Course, days, duration } from "./courses";

const types = {
  prova: "Prova",
  trabalho: "Trabalho",
  tarefa: "Tarefa",
  outro: "Outro",
};
type Entry = {
  id: string;
  course_id: string;
  title: string;
  kind: keyof typeof types;
  priority: string;
  done: boolean;
  starts_at: string;
  description: string | null;
};
type Props = {
  datesRange?: { starts_on?: string | null; ends_on?: string | null };
  uid: string;
  courses: Course[];
  mode: "subject" | "general" | "home";
};
const dayMs = 86400000;
// Calendário civil de Fortaleza (UTC−3). Navegação por datas sem depender do PC.
const local = (time: string | number) =>
  new Date(new Date(time).getTime() - 3 * 3600000).toISOString();
const asDate = (d: string) => new Date(d + "T12:00:00Z");
const plus = (d: string, n: number) =>
  new Date(+asDate(d) + n * dayMs).toISOString().slice(0, 10);
const weekday = (d: string) => (asDate(d).getUTCDay() + 6) % 7;
const br = (d: string) => d.split("-").reverse().join("/");
const dayOf = (item: Entry) => local(item.starts_at).slice(0, 10);
const hour = (item: Entry) => local(item.starts_at).slice(11, 16);
const order = (a: Entry, b: Entry) =>
  Date.parse(a.starts_at) - Date.parse(b.starts_at);
const monthOf = (d: string) => d.slice(0, 7) + "-01";

export default function Agenda({ uid, courses, mode, datesRange }: Props) {
  const today = local(Date.now()).slice(0, 10);
  const [date, pick] = useState(
    datesRange?.starts_on && datesRange.starts_on > today
      ? datesRange.starts_on
      : today,
  );
  const [view, switchView] = useState(mode === "general" ? "Mês" : "Lista");
  const [events, setEvents] = useState<Entry[]>([]);
  const [loading, setLoading] = useState(true);
  const [filter, filterBy] = useState("");
  const [classes, toggleClasses] = useState(true);
  const [draft, edit] = useState<Entry | null>(null);
  const [error, report] = useState("");
  const [busy, wait] = useState(false);
  const [retry, reload] = useState(0);
  const dialog = useRef<HTMLDialogElement>(null);
  const ids = courses.map((c) => c.id).join(",");
  const course = (id: string) => courses.find((c) => c.id === id);
  const general = mode === "general";
  useEffect(() => {
    if (!ids) {
      setLoading(false);
      return;
    }
    let live = true;
    setLoading(true);
    db.from("events")
      .select("id,course_id,title,kind,priority,done,starts_at,description")
      .eq("user_id", uid)
      .in("course_id", ids.split(","))
      .order("starts_at")
      .then(({ data, error }) => {
        if (!live) return;
        if (error) report("Não foi possível carregar a agenda.");
        else setEvents(data);
        setLoading(false);
      });
    return () => {
      live = false;
    };
  }, [uid, ids, retry]);
  useEffect(() => {
    if (draft) dialog.current?.showModal();
    else dialog.current?.close();
  }, [draft]);
  function start(d = date) {
    report("");
    edit({
      id: crypto.randomUUID(),
      title: "",
      description: "",
      priority: "normal",
      kind: "prova",
      course_id: filter || courses[0].id,
      starts_at: d + "T18:00:00-03:00",
      done: false,
    });
  }
  async function change(item: Entry, remove = false) {
    if (remove && !confirm("Excluir “" + item.title + "” da agenda?")) return;
    const before = events;
    if (!draft && !remove)
      setEvents((old) => old.map((e) => (e.id === item.id ? item : e)));
    wait(true);
    report("");
    try {
      const table = db.from("events");
      const { error } = remove
        ? await table
            .delete()
            .eq("id", item.id)
            .eq("user_id", uid)
            .select("id")
            .single()
        : await table.upsert(
            { ...item, user_id: uid },
            { onConflict: "user_id,id" },
          );
      if (error) throw error;
      setEvents((old) =>
        [
          ...old.filter((e) => e.id !== item.id),
          ...(remove ? [] : [item]),
        ].sort(order),
      );
      if (draft) {
        pick(dayOf(item));
        if (filter) filterBy(item.course_id);
        edit(null);
      }
    } catch {
      setEvents(before);
      report(
        "Não foi possível salvar a alteração. Confira a conexão e tente novamente.",
      );
    } finally {
      wait(false);
    }
  }
  function submit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    if (!draft) return;
    const fields = new FormData(e.currentTarget);
    const get = (key: string) => String(fields.get(key) ?? "").trim();
    if (!get("title")) return report("Preencha o título.");
    change({
      ...draft,
      title: get("title"),
      description: get("description"),
      kind: get("kind") as Entry["kind"],
      course_id: get("course"),
      priority: get("priority"),
      done: fields.has("done"),
      starts_at: get("day") + "T" + get("time") + ":00-03:00",
    });
  }
  if (!courses.length)
    return (
      <p>
        Primeiro,{" "}
        <a className="accent underline" href="#nova">
          cadastre uma matéria
        </a>
        .
      </p>
    );
  const month = monthOf(date);
  const from =
    view === "Semana"
      ? plus(date, -weekday(date))
      : plus(month, -weekday(month));
  const last = new Date(
    Date.UTC(+date.slice(0, 4), +date.slice(5, 7), 0),
  ).getUTCDate();
  const dates = Array.from(
    {
      length:
        view === "Semana" ? 7 : Math.ceil((last + weekday(month)) / 7) * 7,
    },
    (_, i) => plus(from, i),
  );
  const visible = events.filter((e) => !filter || e.course_id === filter);
  const onDay = (d: string) => visible.filter((e) => dayOf(e) === d);
  const schedule = (d: string) =>
    classes &&
    (!datesRange?.starts_on || d >= datesRange.starts_on) &&
    (!datesRange?.ends_on || d <= datesRange.ends_on)
      ? courses
          .filter((c) => !filter || c.id === filter)
          .flatMap((c) =>
            c.class_schedules
              .filter((s) => s.weekday === weekday(d) + 1)
              .map((s) => ({ s, c })),
          )
          .sort((a, b) => a.s.starts_at.localeCompare(b.s.starts_at))
      : [];
  const navigate = (n: number) =>
    pick(
      view === "Semana"
        ? plus(date, 7 * n)
        : new Date(Date.UTC(+date.slice(0, 4), +date.slice(5, 7) - 1 + n, 1))
            .toISOString()
            .slice(0, 10),
    );
  const alert = error && (
    <p role="alert">
      {error}{" "}
      {!draft && (
        <button
          className="underline"
          onClick={() => {
            report("");
            reload(retry + 1);
          }}
        >
          Recarregar
        </button>
      )}
    </p>
  );
  const add = (
    <button className="primary" onClick={() => start()}>
      <Plus size={16} />
      Novo evento
    </button>
  );
  function remaining(e: Entry) {
    const delta = Date.parse(e.starts_at) - Date.now();
    const days = (+asDate(dayOf(e)) - +asDate(today)) / dayMs;
    if (delta < 0) return "Vencido";
    if (days > 1) return "Em " + days + " dias";
    if (days === 1) return "Amanhã";
    const minutes = Math.ceil(delta / 60000);
    return minutes >= 60
      ? "Em " + Math.floor(minutes / 60) + "h " + (minutes % 60) + "min"
      : "Em " + minutes + " min";
  }
  function rows(list: Entry[]) {
    if (loading) return <p>Carregando agenda…</p>;
    if (!list.length)
      return <p className="muted text-sm">Nenhum evento neste filtro.</p>;
    return list.map((e) => (
      <article key={e.id} className="entry">
        <input
          type="checkbox"
          className="size-5 accent-emerald-700"
          aria-label={"Concluído: " + e.title}
          checked={e.done}
          disabled={busy}
          onChange={() => change({ ...e, done: !e.done })}
        />
        <div
          className="min-w-0 pl-3 border-l-4"
          style={{ borderColor: course(e.course_id)?.color }}
        >
          <p className="text-xs muted">
            {br(dayOf(e))} · {hour(e)} · {types[e.kind]} · Prioridade{" "}
            {e.priority}
          </p>
          <strong className={e.done ? "line-through muted" : ""}>
            {e.title}
          </strong>
          <p className="text-sm">{course(e.course_id)?.name}</p>
          {e.description && (
            <p className="muted text-sm whitespace-pre-wrap">{e.description}</p>
          )}
        </div>
        {mode === "home" ? (
          <a
            href="#calendario"
            className={
              "dueTag " + (Date.parse(e.starts_at) < Date.now() ? "late" : "")
            }
          >
            {remaining(e)}
          </a>
        ) : (
          <div className="flex flex-wrap">
            <button
              disabled={busy}
              aria-label={"Editar " + e.title}
              className="p-2"
              onClick={() => {
                report("");
                edit(e);
              }}
            >
              <Pencil size={16} />
            </button>
            <button
              disabled={busy}
              className="p-2 muted"
              aria-label={"Excluir " + e.title}
              onClick={() => change(e, true)}
            >
              <Trash2 size={16} />
            </button>
          </div>
        )}
      </article>
    ));
  }
  if (mode === "home") {
    const pending = events.filter((e) => !e.done);
    const upcoming = pending.filter(
      (e) => Date.parse(e.starts_at) >= Date.now(),
    );
    const late = pending.filter((e) => Date.parse(e.starts_at) < Date.now());
    const exams = upcoming.filter((e) => e.kind === "prova");
    const soon = upcoming.filter(
      (e) => dayOf(e) < plus(today, 7) && e.kind !== "prova",
    );
    return (
      <section className="panel p-5 min-w-0">
        <div className="flex justify-between items-center gap-2 flex-wrap mb-3">
          <h2>Próximas provas</h2>
          <a href="#calendario" className="accent text-sm font-semibold">
            Ver calendário →
          </a>
        </div>
        {alert}
        {loading || exams.length ? (
          rows(exams.slice(0, 3))
        ) : (
          <p className="muted text-sm">Nenhuma prova marcada.</p>
        )}
        <h2 className="mt-5 mb-2">Prazos nos próximos 7 dias</h2>
        {!loading &&
          (soon.length ? (
            rows(soon)
          ) : (
            <p className="muted text-sm">Nenhuma entrega pendente.</p>
          ))}
        {!!late.length && (
          <details className="mt-4">
            <summary className="cursor-pointer font-semibold text-orange-600 text-sm">
              {late.length === 1
                ? "1 pendência em atraso"
                : late.length + " pendências em atraso"}
            </summary>
            {rows(late)}
          </details>
        )}
      </section>
    );
  }
  return (
    <>
      <div className="toolbar justify-between mb-4">
        {general ? (
          <h1 style={{ margin: 0 }}>Calendário</h1>
        ) : (
          <h2>Eventos da matéria</h2>
        )}
        {add}
      </div>
      {!draft && alert}
      {general && (
        <>
          <div className="toolbar justify-between mb-4">
            <div className="toolbar">
              {["Mês", "Semana", "Lista"].map((v) => (
                <button
                  key={v}
                  className="outlineBtn"
                  aria-pressed={v === view}
                  onClick={() => switchView(v)}
                >
                  {v}
                </button>
              ))}
            </div>
            <select
              style={{ width: "auto", maxWidth: "100%", margin: 0 }}
              value={filter}
              onChange={(e) => filterBy(e.target.value)}
              aria-label="Filtrar por matéria"
            >
              <option value="">Todas as matérias</option>
              {courses.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.name}
                </option>
              ))}
            </select>
          </div>
        </>
      )}
      {view !== "Lista" && (
        <section className="panel overflow-hidden mb-5">
          <div className="toolbar p-4 justify-between">
            <div className="toolbar">
              <button
                aria-label="Anterior"
                className="outlineBtn"
                onClick={() => navigate(-1)}
              >
                <ChevronLeft size={16} />
              </button>
              <h2 className="first-letter:uppercase text-base">
                {view === "Semana"
                  ? br(from) + " – " + br(dates[6])
                  : asDate(date).toLocaleDateString("pt-BR", {
                      month: "long",
                      year: "numeric",
                      timeZone: "UTC",
                    })}
              </h2>
              <button
                aria-label="Próximo"
                className="outlineBtn"
                onClick={() => navigate(1)}
              >
                <ChevronRight size={16} />
              </button>
            </div>
            <button
              className="accent text-sm font-bold"
              onClick={() => pick(today)}
            >
              Hoje
            </button>
            <label className="flex gap-2 items-center">
              <input
                type="checkbox"
                checked={classes}
                onChange={() => toggleClasses(!classes)}
              />
              Mostrar aulas
            </label>
          </div>
          <p className="sm:hidden px-4 mb-2 muted text-xs">
            Toque em um dia para ver os detalhes abaixo. Traços indicam eventos
            e pontos indicam aulas.
          </p>
          <div className="month">
            {days.map((d) => (
              <strong className="text-center text-xs muted py-2" key={d}>
                {d.slice(0, 3)}
              </strong>
            ))}
            {dates.map((d) => {
              const items = onDay(d),
                slots = schedule(d);
              return (
                <button
                  key={d}
                  className={
                    "date " +
                    (view === "Mês" && monthOf(d) !== month ? "outside" : "")
                  }
                  aria-label={br(d) + ", " + items.length + " eventos"}
                  aria-pressed={d === date}
                  onClick={() => pick(d)}
                >
                  <span className={d === today ? "today" : ""}>
                    {Number(d.slice(-2))}
                  </span>
                  {items.map((e) => (
                    <small
                      key={e.id}
                      className={
                        "chip " + (e.done ? "line-through opacity-50" : "")
                      }
                      style={{ borderColor: course(e.course_id)?.color }}
                      title={e.title}
                    >
                      {hour(e)} {e.title}
                    </small>
                  ))}
                  {slots.map(({ s, c }) => (
                    <small
                      className="lesson"
                      key={s.id}
                      style={{ borderColor: c.color }}
                    >
                      {s.starts_at} {c.name}
                    </small>
                  ))}
                </button>
              );
            })}
          </div>
        </section>
      )}
      <section className={general ? "panel p-5" : ""}>
        {general && view !== "Lista" && (
          <>
            <h2 className="mb-4">
              {days[weekday(date)]}, {br(date)}
            </h2>
            {schedule(date).map(({ s, c }) => (
              <a
                key={s.id}
                className="block mb-3 pl-3 border-l-4 text-sm"
                style={{ borderColor: c.color }}
                href={"#materia/" + c.id}
              >
                {duration(s)} · {c.name} {c.room && " · " + c.room}
              </a>
            ))}
          </>
        )}
        {rows(view === "Lista" ? visible : onDay(date))}
      </section>
      <dialog
        className="agendaDialog"
        ref={dialog}
        onCancel={(e) => {
          e.preventDefault();
          if (!busy) edit(null);
        }}
      >
        {draft && (
          <form onSubmit={submit}>
            <fieldset disabled={busy} className="grid min-w-0 gap-4">
              <div className="toolbar justify-between">
                <h2>
                  {events.some((e) => e.id === draft.id)
                    ? "Editar evento"
                    : "Novo evento"}
                </h2>
                <button
                  type="button"
                  aria-label="Fechar"
                  onClick={() => edit(null)}
                >
                  <X />
                </button>
              </div>
              <label>
                Título
                <input
                  name="title"
                  required
                  maxLength={200}
                  defaultValue={draft.title}
                  placeholder="Ex. Entrega da lista 1"
                />
              </label>
              <label>
                Matéria
                <select name="course" defaultValue={draft.course_id}>
                  {courses.map((c) => (
                    <option key={c.id} value={c.id}>
                      {c.name}
                    </option>
                  ))}
                </select>
              </label>
              <div className="grid grid-cols-2 gap-3">
                <label>
                  Tipo
                  <select name="kind" defaultValue={draft.kind}>
                    {Object.entries(types).map(([k, v]) => (
                      <option key={k} value={k}>
                        {v}
                      </option>
                    ))}
                  </select>
                </label>
                <label>
                  Prioridade
                  <select name="priority" defaultValue={draft.priority}>
                    <option value="baixa">Baixa</option>
                    <option value="normal">Normal</option>
                    <option value="alta">Alta</option>
                  </select>
                </label>
                <label>
                  Data
                  <input
                    type="date"
                    name="day"
                    required
                    defaultValue={dayOf(draft)}
                  />
                </label>
                <label>
                  Hora
                  <input
                    type="time"
                    name="time"
                    required
                    defaultValue={hour(draft)}
                  />
                </label>
              </div>
              <label>
                Descrição
                <textarea
                  name="description"
                  defaultValue={draft.description ?? ""}
                />
              </label>
              <label>
                <input
                  name="done"
                  type="checkbox"
                  defaultChecked={draft.done}
                />{" "}
                Concluído
              </label>
              {alert}
              <button className="primary">Salvar evento</button>
            </fieldset>
          </form>
        )}
      </dialog>
    </>
  );
}
