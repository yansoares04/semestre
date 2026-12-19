import { useEffect, useRef, useState } from "react";
import {
  Bookmark,
  Camera,
  Plus,
  ImagePlus,
  ArrowLeft,
  Pencil,
  Trash2,
  Download,
  BookOpen,
  Search,
} from "lucide-react";
import Markdown from "react-markdown";
import math from "remark-math";
import gfm from "remark-gfm";
import katex from "rehype-katex";
import { db } from "./client";
import {
  acceptImages,
  prepare,
  putPhoto,
  readPhoto,
  removePhoto,
} from "./photos";
import { useUrl } from "./visual";

type Attachment = { key: string; caption: string; blob?: Blob };
type Note = {
  id: string;
  title: string;
  body: string;
  day: string;
  favorite: boolean;
  images: Attachment[];
  version: string;
};
type Row = { id: string; title: string; markdown: string; updated_at: string };
const marker = "\n\n<!--semestre-v1:";
const today = () => new Date(Date.now() - 10800000).toISOString().slice(0, 10);
const br = (date: string) => date.split("-").reverse().join("/");
const fields = "id,title,markdown,updated_at";

// Mantém o texto legível como Markdown. O comentário final contém apenas metadados.
function unpack(row: Row): Note {
  const base: Note = {
    id: row.id,
    title: row.title,
    body: row.markdown,
    day: row.updated_at.slice(0, 10),
    favorite: false,
    images: [],
    version: row.updated_at,
  };
  const offset = row.markdown.lastIndexOf(marker);
  if (offset < 0 || !row.markdown.endsWith("-->")) return base;
  try {
    const info = JSON.parse(
      decodeURIComponent(row.markdown.slice(offset + marker.length, -3)),
    );
    return {
      ...base,
      body: row.markdown.slice(0, offset),
      favorite: !!info.favorite,
      day: info.day,
      images: info.images
        .filter((p: Attachment) => /^[a-f0-9-]{36}$/.test(p.key))
        .map((p: Attachment) => ({ key: p.key, caption: String(p.caption) })),
    };
  } catch {
    return base;
  }
}
function pack(n: Note) {
  const meta = {
    day: n.day,
    favorite: n.favorite,
    images: n.images.map(({ key, caption }) => ({ key, caption })),
  };
  return (
    n.body +
    marker +
    encodeURIComponent(JSON.stringify(meta)).replaceAll("--", "%2D%2D") +
    "-->"
  );
}
function Text({ body }: { body: string }) {
  return (
    <div className="proseNote">
      <Markdown
        skipHtml
        remarkPlugins={[gfm, math]}
        rehypePlugins={[[katex, { trust: false, maxExpand: 500, maxSize: 15 }]]}
        components={{
          img: () => null,
          a: ({ href, children }) => (
            <a href={href} target="_blank" rel="noopener noreferrer">
              {children}
            </a>
          ),
        }}
      >
        {body}
      </Markdown>
    </div>
  );
}
function Photo({
  item,
  path,
  mini = false,
}: {
  item: Attachment;
  path: string;
  mini?: boolean;
}) {
  const [data, set] = useState<{ photo: Blob; pdf: Blob }>();
  const [failed, fail] = useState(false);
  const [attempt, retry] = useState(0);
  const img = useUrl(item.blob ?? data?.photo),
    pdf = useUrl(data?.pdf);
  const ref = useRef<HTMLElement>(null);
  useEffect(() => {
    if (item.blob) return;
    let live = true;
    const observer = new IntersectionObserver(
      (entries) => {
        if (!entries.some((e) => e.isIntersecting)) return;
        observer.disconnect();
        readPhoto(path)
          .then((result) => {
            if (live) set(result);
          })
          .catch(() => {
            if (live) fail(true);
          });
      },
      { rootMargin: "100px" },
    );
    if (ref.current) observer.observe(ref.current);
    return () => {
      observer.disconnect();
      live = false;
    };
  }, [item.blob, path, attempt]);
  return (
    <figure ref={ref} className={mini ? "thumb" : "fullPhoto"}>
      {img ? (
        <img src={img} alt={item.caption || "Foto da aula"} />
      ) : failed ? (
        "Foto indisponível"
      ) : (
        "Carregando foto…"
      )}
      {!mini && (
        <figcaption className="toolbar justify-between">
          <span>{item.caption}</span>
          {failed && (
            <button
              type="button"
              className="outlineBtn"
              onClick={() => {
                fail(false);
                retry(attempt + 1);
              }}
            >
              Tentar novamente
            </button>
          )}
          {pdf && (
            <a href={pdf} download="foto-da-aula.pdf" className="outlineBtn">
              <Download size={15} />
              Baixar PDF
            </a>
          )}
        </figcaption>
      )}
    </figure>
  );
}

const tools = [
  ["Título", "## Título"],
  ["Negrito", "**texto**"],
  ["Lista", "- Item"],
  ["Fórmula", String.raw`$x^2 + y^2 = r^2$`],
  ["Fração", String.raw`$\frac{a}{b}$`],
  ["Integral", String.raw`$$\int_0^1 x^2\,dx$$`],
];
export default function Notebook({
  uid,
  course,
}: {
  uid: string;
  course: string;
}) {
  const [notes, set] = useState<Note[]>([]);
  const [loading, load] = useState(true);
  const [retry, reload] = useState(0);
  const [query, search] = useState("");
  const [filter, select] = useState("Todas");
  const [current, open] = useState("");
  const [draft, edit] = useState<Note | null>(null);
  const [error, report] = useState("");
  const [busy, wait] = useState(false);
  const area = useRef<HTMLTextAreaElement>(null);
  const view = notes.find((n) => n.id === current);
  const path = (n: Note, item: Attachment) =>
    uid + "/aula-" + n.id + "-" + item.key + ".pdf";
  useEffect(() => {
    let live = true;
    db.from("notes")
      .select(fields)
      .eq("user_id", uid)
      .eq("course_id", course)
      .order("updated_at", { ascending: false })
      .then(({ data, error }) => {
        if (!live) return;
        if (error) report("Não foi possível carregar o caderno.");
        else
          set(
            data
              .filter(
                (row) => !row.markdown.startsWith("<!--semestre:estudo:v1-->"),
              )
              .map(unpack),
          );
        load(false);
      });
    return () => {
      live = false;
    };
  }, [course, uid, retry]);
  useEffect(() => {
    if (!draft) return;
    const warn = (e: BeforeUnloadEvent) => {
      e.preventDefault();
      e.returnValue = true;
    };
    window.addEventListener("beforeunload", warn);
    return () => window.removeEventListener("beforeunload", warn);
  }, [!!draft]);
  async function save(n: Note, writing = false) {
    if (!n.title.trim()) return report("Dê um título à anotação.");
    if (!n.day) return report("Informe a data da aula.");
    wait(true);
    report("");
    const old = notes.find((x) => x.id === n.id);
    try {
      for (const item of n.images)
        if (item.blob) await putPhoto(path(n, item), item.blob, true);
      const row = {
        title: n.title.trim(),
        markdown: pack(n),
        updated_at: new Date().toISOString(),
      };
      const table = db.from("notes");
      // Recusa sobrescrever uma edição feita em outro dispositivo.
      const result = await (
        old
          ? table
              .update(row)
              .eq("id", n.id)
              .eq("user_id", uid)
              .eq("course_id", course)
              .eq("updated_at", n.version)
          : table.insert({ ...row, id: n.id, user_id: uid, course_id: course })
      )
        .select(fields)
        .single();
      if (result.error) throw result.error;
      const saved = unpack(result.data);
      set((prev) => [saved, ...prev.filter((x) => x.id !== n.id)]);
      if (writing) {
        edit(null);
        open(n.id);
      }
      for (const item of old?.images ?? [])
        if (!n.images.some((i) => i.key === item.key))
          await removePhoto(path(n, item)).catch(() =>
            report("Nota salva, mas a foto antiga pode ainda ocupar espaço."),
          );
    } catch {
      report(
        "Não foi possível confirmar a gravação. Confira a conexão ou se a nota mudou em outro dispositivo. Copie seu texto antes de recarregar.",
      );
    } finally {
      wait(false);
    }
  }
  async function remove(n: Note) {
    if (!confirm("Excluir “" + n.title + "” e as fotos desta anotação?"))
      return;
    wait(true);
    report("");
    try {
      const { error } = await db
        .from("notes")
        .delete()
        .eq("id", n.id)
        .eq("user_id", uid)
        .eq("course_id", course)
        .eq("updated_at", n.version)
        .select("id")
        .single();
      if (error) throw error;
      set((prev) => prev.filter((x) => x.id !== n.id));
      open("");
      for (const item of n.images)
        await removePhoto(path(n, item)).catch(() =>
          report("Nota excluída. Uma foto pode ainda ocupar espaço."),
        );
    } catch {
      report("Não foi possível excluir a anotação.");
    } finally {
      wait(false);
    }
  }
  function insert(text: string) {
    const el = area.current;
    if (!draft || !el) return;
    const start = el.selectionStart,
      end = el.selectionEnd;
    const add = (start ? "\n" : "") + text;
    edit({
      ...draft,
      body: draft.body.slice(0, start) + add + draft.body.slice(end),
    });
    requestAnimationFrame(() => {
      el.focus();
      el.setSelectionRange(start + add.length, start + add.length);
    });
  }
  async function attach(list: File[]) {
    if (!draft || !list.length) return;
    wait(true);
    report("");
    try {
      const images = [...draft.images];
      for (const file of list)
        images.push({
          key: crypto.randomUUID(),
          caption: "",
          blob: await prepare(file, 2400),
        });
      edit({ ...draft, images });
    } catch {
      report("Use fotos JPG, PNG ou WebP válidas de até 15 MB cada.");
    } finally {
      wait(false);
    }
  }
  const visible = notes
    .filter(
      (n) =>
        (filter === "Todas" ||
          (filter === "Favoritas" ? n.favorite : n.images.length)) &&
        [n.title, n.body, n.day, br(n.day), ...n.images.map((i) => i.caption)]
          .join(" ")
          .toLocaleLowerCase()
          .includes(query.trim().toLocaleLowerCase()),
    )
    .sort((a, b) => b.day.localeCompare(a.day));
  const feedback = error && (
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
          Atualizar
        </button>
      )}
    </p>
  );
  function favorite(n: Note) {
    return (
      <button
        disabled={busy}
        className="bookmark"
        aria-label={n.favorite ? "Remover dos favoritos" : "Favoritar"}
        aria-pressed={n.favorite}
        onClick={() => save({ ...n, favorite: !n.favorite })}
      >
        <Bookmark size={20} fill={n.favorite ? "currentColor" : "none"} />
      </button>
    );
  }
  if (draft)
    return (
      <form
        onSubmit={(e) => {
          e.preventDefault();
          save(draft, true);
        }}
      >
        <fieldset disabled={busy} className="grid min-w-0 gap-4">
          <div className="toolbar justify-between">
            <h2>{draft.version ? "Editar anotação" : "Nova anotação"}</h2>
            <button
              type="button"
              className="outlineBtn"
              onClick={() => {
                if (confirm("Descartar alterações?")) {
                  edit(null);
                  report("");
                }
              }}
            >
              Cancelar
            </button>
          </div>
          <div className="grid gap-3 sm:grid-cols-[1fr_auto]">
            <label>
              Título da anotação
              <input
                required
                maxLength={180}
                placeholder="Ex. Vetores no espaço"
                value={draft.title}
                onChange={(e) => edit({ ...draft, title: e.target.value })}
              />
            </label>
            <label>
              Data da aula
              <input
                required
                type="date"
                value={draft.day}
                onChange={(e) => edit({ ...draft, day: e.target.value })}
              />
            </label>
          </div>
          <div className="toolbar">
            {tools.map(([name, s]) => (
              <button
                className="outlineBtn"
                type="button"
                key={name}
                onClick={() => insert(s)}
              >
                {name}
              </button>
            ))}
          </div>
          <textarea
            className="noteText"
            ref={area}
            aria-label="Anotação em Markdown"
            placeholder="Escreva em Markdown ou escolha uma fórmula acima."
            value={draft.body}
            onChange={(e) => edit({ ...draft, body: e.target.value })}
          />
          {draft.body && (
            <section className="paper">
              <p className="muted text-xs mb-3">Prévia</p>
              <Text body={draft.body} />
            </section>
          )}
          {draft.images.map((item, i) => (
            <div key={item.key} className="paper">
              <Photo path={path(draft, item)} item={item} />
              <input
                aria-label={"Legenda " + (i + 1)}
                placeholder="Legenda ou comentário"
                value={item.caption}
                onChange={(e) =>
                  edit({
                    ...draft,
                    images: draft.images.map((x) =>
                      x === item ? { ...item, caption: e.target.value } : x,
                    ),
                  })
                }
              />
              <button
                type="button"
                className="mt-2 text-rose-600 text-sm"
                onClick={() =>
                  edit({
                    ...draft,
                    images: draft.images.filter((x) => x !== item),
                  })
                }
              >
                Remover foto
              </button>
            </div>
          ))}
          <div className="toolbar">
            {[false, true].map((camera) => (
              <label key={String(camera)} className="outlineBtn cursor-pointer">
                {camera ? <Camera size={17} /> : <ImagePlus size={17} />}
                {camera ? "Fotografar" : "Adicionar fotos"}
                <input
                  type="file"
                  className="sr-only"
                  accept={acceptImages}
                  capture={camera ? "environment" : undefined}
                  multiple={!camera}
                  onChange={(e) => {
                    const files = Array.from(e.target.files ?? []);
                    e.target.value = "";
                    attach(files);
                  }}
                />
              </label>
            ))}
          </div>
          <p className="muted text-xs">
            JPG, PNG ou WebP · até 15 MB por foto. Salve antes de sair.
          </p>
          {feedback}
          <button className="primary justify-self-end">
            {busy ? "Aguarde…" : "Salvar anotação"}
          </button>
        </fieldset>
      </form>
    );
  if (view)
    return (
      <article>
        <div className="toolbar justify-between mb-4">
          <button
            className="accent flex gap-2 items-center text-sm"
            onClick={() => {
              open("");
              report("");
            }}
          >
            <ArrowLeft size={16} />
            Meu caderno
          </button>
          <div className="toolbar">
            {favorite(view)}
            <button
              disabled={busy}
              className="outlineBtn"
              onClick={() => edit(view)}
            >
              <Pencil size={16} />
              Editar
            </button>
            <button
              disabled={busy}
              className="p-2"
              aria-label="Excluir anotação"
              onClick={() => remove(view)}
            >
              <Trash2 size={17} />
            </button>
          </div>
        </div>
        {feedback}
        <small className="muted">{br(view.day)}</small>
        <h2 className="text-2xl mb-4">{view.title}</h2>
        <Text body={view.body} />
        {view.images.map((item) => (
          <Photo key={item.key} item={item} path={path(view, item)} />
        ))}
      </article>
    );
  return (
    <>
      <div className="toolbar justify-between mb-5">
        <h2 className="text-2xl">Meu caderno</h2>
        <button
          className="primary"
          disabled={busy || loading}
          onClick={() => {
            report("");
            edit({
              id: crypto.randomUUID(),
              title: "",
              day: today(),
              body: "",
              images: [],
              favorite: false,
              version: "",
            });
          }}
        >
          <Plus size={16} />
          Nova anotação
        </button>
      </div>
      {feedback}
      {loading ? (
        <p>Carregando…</p>
      ) : notes.length ? (
        <>
          <div className="toolbar mb-5">
            <label className="searchNote">
              <Search size={16} />
              <input
                type="search"
                placeholder="Buscar no caderno"
                value={query}
                onChange={(e) => search(e.target.value)}
              />
            </label>
            {["Todas", "Fotos", "Favoritas"].map((v) => (
              <button
                key={v}
                className="outlineBtn"
                aria-pressed={filter === v}
                onClick={() => select(v)}
              >
                {v}
              </button>
            ))}
          </div>
          <div className="grid sm:grid-cols-2 xl:grid-cols-3 gap-4">
            {visible.map((n) => (
              <article className="noteCard" key={n.id}>
                <button
                  className="w-full text-left"
                  disabled={busy}
                  onClick={() => open(n.id)}
                >
                  {n.images.length ? (
                    <Photo
                      mini
                      item={n.images[0]}
                      key={n.images[0].key}
                      path={path(n, n.images[0])}
                    />
                  ) : (
                    <div className="thumb lined">
                      {n.body.slice(0, 200) || "Anotação"}
                    </div>
                  )}
                  <div className="p-4">
                    <strong className="block pr-8">{n.title}</strong>
                    <span className="muted flex items-center gap-2 mt-2 text-xs">
                      {n.images.length ? (
                        <Camera size={14} />
                      ) : (
                        <BookOpen size={14} />
                      )}
                      {br(n.day)} ·{" "}
                      {n.images.length
                        ? n.images.length === 1
                          ? "1 foto"
                          : n.images.length + " fotos"
                        : "Anotação"}
                    </span>
                  </div>
                </button>
                {favorite(n)}
              </article>
            ))}
          </div>
          {!visible.length && <p>Nenhuma anotação encontrada.</p>}
          <button className="resume" onClick={() => open(notes[0].id)}>
            <BookOpen size={20} />
            <span>
              Última alteração<strong>{notes[0].title}</strong>
            </span>
            <span className="ml-auto">Abrir →</span>
          </button>
        </>
      ) : (
        !error && (
          <div className="paper text-center py-10">
            <BookOpen className="mx-auto accent mb-3" />
            <strong>Registre sua primeira aula</strong>
            <p className="muted mt-2 text-sm">
              Crie uma anotação com fotos do quadro, texto e fórmulas.
            </p>
          </div>
        )
      )}
    </>
  );
}
