import { Course, days } from "./courses";

// Contraste do texto de acordo com a cor escolhida pelo estudante.
function ink(color: string) {
  const [r, g, b] = [1, 3, 5].map((i) => {
    const x = parseInt(color.slice(i, i + 2), 16) / 255;
    return x <= 0.04045 ? x / 12.92 : ((x + 0.055) / 1.055) ** 2.4;
  });
  return r * 0.2126 + g * 0.7152 + b * 0.0722 > 0.179 ? "#080c10" : "#fff";
}

export default function Timetable({ courses }: { courses: Course[] }) {
  const lessons = courses.flatMap((c) =>
    c.class_schedules.map((s) => ({ c, s })),
  );
  // Alinha pelo início, mesmo quando a duração varia de um dia para outro.
  const times = [...new Set(lessons.map((x) => x.s.starts_at))].sort();
  const columns = days.slice(
    0,
    Math.max(5, ...lessons.map((x) => x.s.weekday)),
  );
  return (
    <>
      <h1>Grade semanal</h1>
      {!times.length ? (
        <p className="panel p-6">
          Inclua horários nas{" "}
          <a className="accent underline" href="#materias">
            matérias
          </a>{" "}
          para montar sua grade.
        </p>
      ) : (
        <>
          <div className="timetable" tabIndex={0}>
            <table
              aria-label="Horário semanal das matérias"
              style={{ minWidth: 68 + columns.length * 111 }}
            >
              <thead>
                <tr>
                  <th scope="col">Hora</th>
                  {columns.map((d) => (
                    <th key={d} scope="col">
                      {d}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {times.map((time) => (
                  <tr key={time}>
                    <th scope="row">{time}</th>
                    {columns.map((d, i) => (
                      <td key={d}>
                        {lessons
                          .filter(
                            (x) =>
                              x.s.weekday === i + 1 && x.s.starts_at === time,
                          )
                          .map(({ c, s }) => (
                            <a
                              key={s.id}
                              href={"#materia/" + c.id}
                              style={{
                                backgroundColor: c.color,
                                color: ink(c.color),
                              }}
                            >
                              <time>{time}</time>
                              <div>
                                <strong>{c.name}</strong>
                                {c.professor && <span>{c.professor}</span>}
                                {c.room && (
                                  <small>
                                    {/^\d/.test(c.room)
                                      ? "Sala " + c.room
                                      : c.room}
                                  </small>
                                )}
                              </div>
                              <time>{s.ends_at}</time>
                            </a>
                          ))}
                      </td>
                    ))}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <p className="muted mt-3 text-sm">
            Selecione uma aula para abrir a matéria.
          </p>
        </>
      )}
    </>
  );
}
