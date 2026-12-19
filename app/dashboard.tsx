import { Period, Performance } from "./progress";
import Study from "./study";
import Results from "./results";
import { Visual, Waves } from "./visual";
import { coverKey, removePhoto } from "./photos";
import dynamic from "next/dynamic";
const Notebook = dynamic(() => import("./notebook"), {
  loading: () => <p>Carregando caderno…</p>,
});
import { useState, useEffect, ReactNode } from "react";
import {
  BookOpen,
  CalendarDays,
  Layers,
  LayoutDashboard,
  ChevronRight,
  Plus,
  Clock,
  Pencil,
  Trash2,
  ArrowLeft,
} from "lucide-react";
import Timetable from "./timetable";
import Files from "./files";
import Agenda from "./agenda";
import { CalendarRange } from "lucide-react";
import { db } from "./client";
import type { Term } from "./client";
import {
  Course,
  days,
  duration,
  readCourses,
  writeCourse,
  deleteCourse,
} from "./courses";
import Editor from "./editor";

const menu = [
  { path: "inicio", label: "Início", Icon: LayoutDashboard },
  { path: "materias", label: "Matérias", Icon: BookOpen },
  { path: "grade", label: "Grade semanal", Icon: CalendarDays },
  { path: "calendario", label: "Calendário", Icon: CalendarRange },
  { path: "periodos", label: "Períodos", Icon: Layers },
];

export default function Dashboard({
  greeting,
  active,
  uid,
  children,
}: {
  greeting?: string;
  active?: Term;
  uid: string;
  children: ReactNode;
}) {
  const [route, setRoute] = useState(location.hash.slice(1) || "inicio");
  const [data, setData] = useState<Course[] | null>(null);
  const [error, setError] = useState("");
  const [retry, reload] = useState(0);
  const [pending, setPending] = useState(false);
  const [dates, setDates] = useState({
    starts_on: active?.starts_on,
    ends_on: active?.ends_on,
  });
  const term = active?.id;
  useEffect(() => {
    const navigate = () => {
      setRoute(location.hash.slice(1) || "inicio");
      setError("");
      window.scrollTo(0, 0);
    };
    window.addEventListener("hashchange", navigate);
    return () => window.removeEventListener("hashchange", navigate);
  }, []);
  useEffect(() => {
    if (!term) return;
    let live = true;
    readCourses(uid, term)
      .then((rows) => {
        if (live) setData(rows);
      })
      .catch(() => {
        if (live) setError("Não foi possível carregar as matérias.");
      });
    return () => {
      live = false;
    };
  }, [uid, term, retry]);

  const [clock, tick] = useState(Date.now);
  useEffect(() => {
    const timer = setInterval(() => tick(Date.now()), 30000);
    return () => clearInterval(timer);
  }, []);
  if (!active) return <>{children}</>;
  const courses = data ?? [];
  const [page, id, tab] = route.split("/");
  const selected = courses.find((c) => c.id === id);
  const hours = courses.reduce((sum, c) => sum + Number(c.workload_hours), 0);
  const week = days.map((day, i) => ({
    day,
    lessons: courses
      .flatMap((c) =>
        c.class_schedules
          .filter((s) => s.weekday === i + 1)
          .map((s) => ({ s, c })),
      )
      .sort((a, b) => a.s.starts_at.localeCompare(b.s.starts_at)),
  }));
  const today =
    week[
      "Mon Tue Wed Thu Fri Sat Sun".split(" ").indexOf(
        new Intl.DateTimeFormat("en-US", {
          weekday: "short",
          timeZone: "America/Fortaleza",
        }).format(new Date(clock)),
      )
    ];
  const dayKey = new Date(clock - 3 * 3600000).toISOString().slice(0, 10);
  const withinToday =
    (!dates.starts_on || dates.starts_on <= dayKey) &&
    (!dates.ends_on || dates.ends_on >= dayKey);
  const back = (
    <a
      className="accent mb-5 flex items-center gap-2 text-sm font-semibold"
      href="#materias"
    >
      <ArrowLeft size={16} />
      Todas as matérias
    </a>
  );
  const add = (
    <a className="primary" href="#nova">
      <Plus size={18} />
      Nova matéria
    </a>
  );

  async function save(c: Course) {
    await writeCourse(uid, active!.id, c, selected);
    setData(await readCourses(uid, active!.id));
    location.hash = "materia/" + c.id;
  }
  async function remove(c: Course) {
    if (
      !confirm(
        "Excluir “" +
          c.name +
          "” e todos os seus horários e dados vinculados? Esta ação não pode ser desfeita.",
      )
    )
      return;
    setPending(true);
    try {
      const check = await db
        .from("files")
        .select("id")
        .eq("user_id", uid)
        .eq("course_id", c.id)
        .limit(1);
      if (check.error) throw check.error;
      if (check.data.length) {
        setError("Remova os PDFs da aba Arquivos antes de excluir a matéria.");
        return;
      }
      const notes = await db
        .from("notes")
        .select("id")
        .eq("user_id", uid)
        .eq("course_id", c.id)
        .limit(1);
      if (notes.error) throw notes.error;
      if (notes.data.length) {
        setError(
          "Para preservar suas anotações, remova as anotações, metas e sessões de estudo antes de excluir a matéria.",
        );
        return;
      }
      await deleteCourse(uid, active!.id, c.id);
      await removePhoto(coverKey(uid, c.id)).catch(() =>
        setError("A capa pode continuar ocupando espaço no armazenamento."),
      );
      setData(courses.filter((x) => x.id !== c.id));
      location.hash = "materias";
    } catch {
      setError("Não foi possível confirmar a exclusão. Recarregue a página.");
    } finally {
      setPending(false);
    }
  }
  const cards = (
    <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
      {courses.map((c) => (
        <a className="panel course tile" key={c.id} href={"#materia/" + c.id}>
          <Visual uid={uid} course={c} mini />
          <h2 className="my-2 leading-tight">{c.name}</h2>
          <p className="muted text-sm">
            {c.professor || "Professor a definir"}
          </p>
          <p className="mt-4 border-t pt-3 text-sm">
            {c.room || "Sala a definir"}
          </p>
          {c.class_schedules.map((s) => (
            <p className="mt-1 text-sm muted" key={s.id}>
              {days[s.weekday - 1].slice(0, 3)} · {duration(s)}
            </p>
          ))}
          {!c.class_schedules.length && (
            <p className="mt-1 text-sm muted">Sem horário</p>
          )}
        </a>
      ))}
    </div>
  );
  function lessons({ day, lessons }: typeof today) {
    return (
      <section key={day} className="panel p-5">
        <h2 className="mb-2">
          {page === "grade" ? day : "Aulas de hoje"}
          <span className="muted ml-auto text-xs font-normal">
            {page === "grade" ? (today.day === day ? "Hoje" : "") : day}
          </span>
        </h2>
        {!lessons.length && (
          <p className="muted text-sm">Sem aulas agendadas.</p>
        )}
        {lessons.map(({ c, s }) => (
          <a
            key={s.id}
            href={"#materia/" + c.id}
            className="mt-3 flex flex-wrap items-center gap-x-5 gap-y-1 border-l-4 pl-3 text-sm"
            style={{ borderColor: c.color }}
          >
            <span className="tabular-nums muted">{duration(s)}</span>
            <strong className="break-all">{c.name}</strong>
            <span className="muted break-all">{c.room}</span>
          </a>
        ))}
      </section>
    );
  }
  function content() {
    if (page === "periodos") return children;
    if (!data)
      return error ? (
        <button
          className="accent underline"
          onClick={() => {
            setError("");
            reload(retry + 1);
          }}
        >
          Tentar novamente
        </button>
      ) : (
        <p>Carregando matérias…</p>
      );
    if (page === "nova" || (page === "editar" && selected))
      return (
        <>
          {back}
          <h1>{selected ? "Editar matéria" : "Nova matéria"}</h1>
          <Editor
            key={route}
            original={selected}
            all={courses}
            save={save}
            cancel={() =>
              (location.hash = selected ? "materia/" + selected.id : "materias")
            }
          />
        </>
      );
    if (page === "materia" && selected) {
      const c = selected;
      const mins = Math.round(c.workload_hours * c.absence_limit_pct * 0.6);
      return (
        <>
          {back}
          <Visual key={c.id} uid={uid} course={c} />
          <section className="folder">
            <div className="folderTabs">
              {[
                "Resumo",
                "Arquivos",
                "Caderno",
                "Tarefas e provas",
                "Notas e faltas",
              ].map((v, i) => {
                const section = [
                  "resumo",
                  "arquivos",
                  "caderno",
                  "eventos",
                  "notas",
                ][i];
                return (
                  <a
                    className="folderTab"
                    aria-current={
                      (tab || "resumo") === section ? "page" : undefined
                    }
                    key={v}
                    href={"#materia/" + c.id + "/" + section}
                  >
                    {v}
                  </a>
                );
              })}
            </div>
            {tab === "notas" ? (
              <Results key={c.id} uid={uid} course={c} today={dayKey} />
            ) : tab === "caderno" ? (
              <Notebook key={c.id} uid={uid} course={c.id} />
            ) : tab === "arquivos" ? (
              <Files key={c.id} uid={uid} course={c.id} />
            ) : tab === "eventos" ? (
              <Agenda key={c.id} mode="subject" courses={[c]} uid={uid} />
            ) : (
              <>
                <div className="grid gap-5 sm:grid-cols-2">
                  {Object.entries({
                    Professor: c.professor,
                    Sala: c.room,
                    "Carga horária": c.workload_hours + " h",
                    Provas: c.exam_count,
                    "Limite de faltas":
                      mins / 60 + " h (" + c.absence_limit_pct + "%)",
                  }).map(([key, v]) => (
                    <div key={key}>
                      <p className="muted text-sm">{key}</p>
                      <strong>{v || "A definir"}</strong>
                    </div>
                  ))}
                </div>
                <h2 className="mt-6 border-t pt-5">
                  <Clock size={18} />
                  Horários
                </h2>
                {c.class_schedules.map((s) => (
                  <p key={s.id} className="mt-2">
                    {days[s.weekday - 1]} · {duration(s)}
                  </p>
                ))}
                {!c.class_schedules.length && (
                  <p className="muted">Sem horários cadastrados.</p>
                )}
                <div className="mt-6 flex flex-wrap gap-4">
                  <a className="primary" href={"#editar/" + c.id}>
                    <Pencil size={16} />
                    Editar matéria
                  </a>
                  <button
                    disabled={pending}
                    className="text-rose-600 flex items-center gap-2"
                    onClick={() => remove(c)}
                  >
                    <Trash2 size={16} />
                    Excluir
                  </button>
                </div>
              </>
            )}
          </section>
        </>
      );
    }
    if (page === "grade") return <Timetable courses={courses} />;
    if (page === "calendario")
      return (
        <>
          <details className="mb-4 text-sm" key={term}>
            <summary className="cursor-pointer accent font-semibold">
              Datas das aulas
              {dates.starts_on && dates.ends_on
                ? " · " +
                  dates.starts_on.split("-").reverse().join("/") +
                  " a " +
                  dates.ends_on.split("-").reverse().join("/")
                : " · Definir intervalo"}
            </summary>
            <form
              className="panel p-4 mt-2"
              onSubmit={async (e) => {
                e.preventDefault();
                const form = e.currentTarget,
                  fields = new FormData(form);
                const next = {
                  starts_on: String(fields.get("start")) || null,
                  ends_on: String(fields.get("end")) || null,
                };
                if (
                  next.starts_on &&
                  next.ends_on &&
                  next.starts_on > next.ends_on
                )
                  return setError("Confira a ordem das datas.");
                setPending(true);
                setError("");
                const { error } = await db
                  .from("terms")
                  .update(next)
                  .eq("id", term)
                  .eq("user_id", uid)
                  .select("id")
                  .single();
                setPending(false);
                if (error) return setError("Não foi possível salvar as datas.");
                setDates(next);
                form.closest("details")?.removeAttribute("open");
              }}
            >
              <p className="muted mb-3">
                Sem datas, a grade se repete toda semana. Provas e entregas
                continuam visíveis fora do intervalo.
              </p>
              <div className="toolbar items-end">
                <label>
                  Primeira aula
                  <input
                    name="start"
                    type="date"
                    defaultValue={dates.starts_on || ""}
                  />
                </label>
                <label>
                  Última aula
                  <input
                    name="end"
                    type="date"
                    defaultValue={dates.ends_on || ""}
                  />
                </label>
                <button className="primary" disabled={pending}>
                  Salvar datas
                </button>
              </div>
            </form>
          </details>
          <Agenda
            mode="general"
            courses={courses}
            uid={uid}
            datesRange={dates}
          />
        </>
      );
    const home = page !== "materias";
    return (
      <>
        {home && (
          <section className="banner homeBanner mb-6">
            <Waves />
            <div className="bannerText">
              <span>Período ativo · {active?.name}</span>
              <h1>
                Olá
                {greeting
                  ? ", " + greeting.charAt(0).toUpperCase() + greeting.slice(1)
                  : ""}
                !
              </h1>
              <p>
                {courses.length} {courses.length === 1 ? "matéria" : "matérias"}{" "}
                · {hours.toLocaleString("pt-BR")} h
              </p>
              <Period
                start={dates.starts_on}
                end={dates.ends_on}
                today={dayKey}
              />
            </div>
          </section>
        )}
        {home && courses.length > 0 && (
          <div className="space-y-5 mb-7">
            <div className="grid gap-5 md:grid-cols-2 items-start daily">
              <div className="contents md:block md:space-y-5 min-w-0">
                {lessons({
                  ...today,
                  lessons: withinToday ? today.lessons : [],
                })}
                <Study uid={uid} courses={courses} term={active!.id} />
              </div>
              <Agenda mode="home" courses={courses} uid={uid} />
            </div>
            <Performance uid={uid} terms={[active!]} courses={courses} />
          </div>
        )}
        <div className="mb-5 flex items-center justify-between gap-3 flex-wrap">
          <h1 style={{ margin: 0 }}>Minhas matérias</h1>
          {add}
        </div>
        {!courses.length ? (
          <div className="panel p-7 text-center">
            <BookOpen className="accent mx-auto mb-3" size={30} />
            <h2 className="justify-center">Cadastre sua primeira matéria</h2>
            <p className="muted mt-2 text-sm">
              Inclua os horários para montar a grade semanal.
            </p>
            <a
              className="accent inline-flex mt-4 font-bold items-center"
              href="#nova"
            >
              Começar <ChevronRight size={17} />
            </a>
          </div>
        ) : (
          cards
        )}
      </>
    );
  }
  return (
    <div className="dashboard grid gap-6 lg:grid-cols-[190px_1fr] lg:gap-9">
      <aside>
        <a
          href="#periodos"
          className="hidden lg:flex justify-between items-center font-bold mb-4 p-3"
        >
          {active.name}
          <ChevronRight size={16} />
        </a>
        <nav className="grid grid-cols-5 lg:grid-cols-1 gap-1">
          {menu.map(({ path, label, Icon }) => (
            <a
              key={path}
              href={"#" + path}
              aria-current={
                path === page ||
                (path === "materias" &&
                  ["materia", "nova", "editar"].includes(page))
                  ? "page"
                  : undefined
              }
            >
              <Icon size={19} />
              <span>{label}</span>
            </a>
          ))}
        </nav>
      </aside>
      <div className="min-w-0">
        {page !== "inicio" && page !== "periodos" && (
          <p className="accent mb-3 text-sm font-bold">Período {active.name}</p>
        )}
        {error && <p role="alert">{error}</p>}
        {content()}
      </div>
    </div>
  );
}
