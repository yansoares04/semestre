import { useState, FormEvent } from "react";
import { Plus, Trash2, Check } from "lucide-react";
import { Course, Slot, days, colors, blank } from "./courses";

export default function Editor({
  original,
  all,
  save,
  cancel,
}: {
  original?: Course;
  all: Course[];
  save: (c: Course) => Promise<void>;
  cancel: () => void;
}) {
  const [c, set] = useState(() => original ?? blank());
  const [manual, setManual] = useState(!!original);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const slots = c.class_schedules;
  const change = (v: Partial<Course>) => set({ ...c, ...v });
  const edit = (i: number, v: Partial<Slot>) =>
    change({
      class_schedules: slots.map((s, j) => (j === i ? { ...s, ...v } : s)),
    });
  const overlap = (a: Slot, b: Slot) =>
    a.weekday === b.weekday &&
    a.starts_at < b.ends_at &&
    b.starts_at < a.ends_at;
  const conflict = all.find(
    (x) =>
      x.id !== c.id &&
      x.class_schedules.some((a) => slots.some((b) => overlap(a, b))),
  );
  async function submit(e: FormEvent) {
    e.preventDefault();
    if (!c.name.trim()) return setError("Digite o nome da matéria.");
    if (slots.some((s) => s.starts_at >= s.ends_at))
      return setError("O fim de cada aula precisa ser depois do início.");
    if (slots.some((s, i) => slots.slice(i + 1).some((t) => overlap(s, t))))
      return setError(
        "Há horários sobrepostos nesta matéria. Ajuste os intervalos.",
      );
    setBusy(true);
    setError("");
    try {
      await save(c);
    } catch {
      setError(
        "Não foi possível confirmar todos os dados. Tente salvar novamente antes de sair.",
      );
      setBusy(false);
    }
  }
  return (
    <form onSubmit={submit} className="panel p-5 sm:p-7">
      <fieldset disabled={busy} className="grid min-w-0 gap-5">
        <div className="grid gap-4 sm:grid-cols-2">
          {(["name", "code", "professor", "room"] as const).map((k, i) => (
            <label key={k}>
              {["Nome da matéria", "Código", "Professor", "Sala"][i]}
              <input
                required={!i}
                maxLength={150}
                placeholder={
                  [
                    "Ex. Geometria Analítica",
                    "Código no SIGAA",
                    "Nome do professor",
                    "Bloco e sala",
                  ][i]
                }
                value={c[k]}
                onChange={(e) => change({ [k]: e.target.value })}
              />
            </label>
          ))}
          <label>
            Carga horária (h)
            <input
              type="number"
              min="0.01"
              max="99999"
              step="0.01"
              required
              value={c.workload_hours || ""}
              onChange={(e) => {
                const h = Number(e.target.value);
                change({
                  workload_hours: h,
                  exam_count: manual
                    ? c.exam_count
                    : h === 60
                      ? 3
                      : h === 90
                        ? 4
                        : null,
                });
              }}
            />
          </label>
          <label>
            Média desejada
            <input
              type="number"
              min="0"
              max="10"
              step="0.01"
              required
              value={c.passing_grade ?? 7}
              onChange={(e) =>
                change({ passing_grade: e.target.valueAsNumber })
              }
            />
          </label>
          <label>
            Número de provas
            <input
              type="number"
              min="1"
              placeholder="A definir"
              value={c.exam_count ?? ""}
              onChange={(e) => {
                setManual(true);
                change({
                  exam_count: e.target.value ? Number(e.target.value) : null,
                });
              }}
            />
          </label>
        </div>
        <div>
          <p className="mb-2 text-sm font-semibold">Cor da matéria</p>
          <div className="flex flex-wrap items-center gap-3">
            {colors.map((color, i) => (
              <button
                type="button"
                key={color}
                aria-label={
                  ["Verde", "Azul", "Roxo", "Laranja", "Rosa", "Turquesa"][i]
                }
                aria-pressed={c.color === color}
                onClick={() => change({ color })}
                className="grid size-9 place-items-center rounded-full text-white"
                style={{ background: color }}
              >
                {c.color === color && <Check size={18} />}
              </button>
            ))}
            <input
              aria-label="Cor personalizada"
              type="color"
              value={c.color}
              onChange={(e) => change({ color: e.target.value })}
            />
          </div>
        </div>
        <h2 className="border-t pt-5">Horários</h2>
        {!slots.length && (
          <p className="muted text-sm">
            Você pode incluir os horários agora ou depois.
          </p>
        )}
        {slots.map((s, i) => (
          <div key={s.id} className="slot">
            <label>
              Dia da semana
              <select
                value={s.weekday}
                onChange={(e) => edit(i, { weekday: Number(e.target.value) })}
              >
                {days.map((d, j) => (
                  <option key={d} value={j + 1}>
                    {d}
                  </option>
                ))}
              </select>
            </label>
            <label>
              Início
              <input
                type="time"
                required
                value={s.starts_at}
                onChange={(e) => edit(i, { starts_at: e.target.value })}
              />
            </label>
            <label>
              Fim
              <input
                type="time"
                required
                value={s.ends_at}
                onChange={(e) => edit(i, { ends_at: e.target.value })}
              />
            </label>
            <button
              type="button"
              aria-label={"Remover horário " + (i + 1)}
              className="p-3 muted"
              onClick={() =>
                change({ class_schedules: slots.filter((t) => t.id !== s.id) })
              }
            >
              <Trash2 size={19} />
            </button>
          </div>
        ))}
        <button
          className="accent flex items-center gap-2 justify-self-start py-2 text-sm font-semibold"
          type="button"
          onClick={() =>
            change({
              class_schedules: [
                ...slots,
                {
                  id: crypto.randomUUID(),
                  weekday: Math.min(7, (slots.at(-1)?.weekday ?? 0) + 1),
                  starts_at: slots.at(-1)?.starts_at ?? "08:00",
                  ends_at: slots.at(-1)?.ends_at ?? "10:00",
                },
              ],
            })
          }
        >
          <Plus size={18} />
          Adicionar horário
        </button>
        {conflict && (
          <p role="status">
            Atenção, há conflito de horário com {conflict.name}.
          </p>
        )}
        {error && <p role="alert">{error}</p>}
        <div className="flex flex-wrap justify-end gap-3 border-t pt-5">
          <button type="button" className="px-2" onClick={cancel}>
            Cancelar
          </button>
          <button className="primary">
            {busy ? "Salvando…" : "Salvar matéria"}
          </button>
        </div>
      </fieldset>
    </form>
  );
}
