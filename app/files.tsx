import { useEffect, useState, FormEvent } from "react";
import { FileText, Trash2, Upload, Download } from "lucide-react";
import { db } from "./client";

const bucket = db.storage.from("materiais");
const categories = [
  "Plano de ensino",
  "Lista",
  "Slides",
  "Prova antiga",
  "Livro",
  "Outro",
];
type Material = {
  id: string;
  title: string;
  category: string;
  object_path: string;
  size_bytes: number;
};
export default function Files({
  uid,
  course,
}: {
  uid: string;
  course: string;
}) {
  const [items, setItems] = useState<Material[] | null>(null);
  const [filter, setFilter] = useState("");
  const [category, setCategory] = useState("");
  const [msg, message] = useState("");
  const [busy, setBusy] = useState(false);
  const [preview, show] = useState<{ url: string; title: string } | null>(null);
  const [retry, reload] = useState(0);
  useEffect(() => {
    let live = true;
    db.from("files")
      .select("id,title,category,object_path,size_bytes")
      .eq("user_id", uid)
      .eq("course_id", course)
      .order("created_at", { ascending: false })
      .then(({ data, error }) => {
        if (live) {
          if (error) message("Falha ao buscar arquivos.");
          else setItems(data);
        }
      });
    return () => {
      live = false;
    };
  }, [uid, course, retry]);
  useEffect(
    () => () => {
      if (preview) URL.revokeObjectURL(preview.url);
    },
    [preview],
  );
  async function upload(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const form = e.currentTarget,
      fields = new FormData(form);
    const file = fields.get("pdf") as File;
    message("");
    setBusy(true);
    try {
      if (!file.size || file.size > 52428800)
        return message("Escolha um arquivo de até 50 MB.");
      if (
        !/\.pdf$/i.test(file.name) ||
        (file.type && file.type !== "application/pdf") ||
        !(await file.slice(0, 5).text()).startsWith("%PDF-") ||
        !(await file.slice(-4096).text()).includes("%%EOF")
      )
        return message("Arquivo inválido. Escolha um PDF completo.");
      const id = crypto.randomUUID(),
        path = uid + "/" + id + ".pdf";
      const row = {
        id,
        object_path: path,
        title: file.name,
        size_bytes: file.size,
        category: String(fields.get("category")),
      };
      const sent = await bucket.upload(path, file, {
        contentType: "application/pdf",
      });
      if (sent.error)
        return message(
          "Não foi possível enviar o PDF. Confira a conexão e o espaço disponível.",
        );
      const result = await db
        .from("files")
        .insert({ ...row, user_id: uid, course_id: course });
      if (result.error) {
        // Só desfaz o envio quando o banco confirmou que a gravação foi rejeitada.
        if (result.status >= 400 && result.status < 500)
          await bucket.remove([path]);
        return message(
          "Não foi possível confirmar o cadastro. Recarregue a página para conferir.",
        );
      }
      setItems((prev) => [row, ...(prev ?? [])]);
      form.reset();
      setFilter("");
      setCategory("");
    } catch {
      message("Erro de conexão. Confira a lista antes de tentar novamente.");
    } finally {
      setBusy(false);
    }
  }
  async function open(f: Material) {
    setBusy(true);
    message("");
    try {
      const { data, error } = await bucket.download(f.object_path);
      if (error || !data) throw error;
      show({
        url: URL.createObjectURL(new Blob([data], { type: "application/pdf" })),
        title: f.title,
      });
    } catch {
      message("Não foi possível abrir o PDF.");
    } finally {
      setBusy(false);
    }
  }
  async function remove(f: Material) {
    if (!confirm("Excluir definitivamente o arquivo “" + f.title + "”?"))
      return;
    setBusy(true);
    message("");
    try {
      const result = await bucket.remove([f.object_path]);
      if (result.error) throw result.error;
      const { error } = await db
        .from("files")
        .delete()
        .eq("user_id", uid)
        .eq("course_id", course)
        .eq("id", f.id)
        .select("id")
        .single();
      if (error) throw error;
      setItems((prev) => prev?.filter((x) => x.id !== f.id) ?? []);
      if (preview?.title === f.title) show(null);
    } catch {
      message("Exclusão não confirmada. Recarregue e confira o arquivo.");
    } finally {
      setBusy(false);
    }
  }
  const visible = items?.filter(
    (f) =>
      (!category || category === f.category) &&
      f.title.toLowerCase().includes(filter.trim().toLowerCase()),
  );
  return (
    <div className="grid gap-5 min-w-0">
      <form onSubmit={upload}>
        <fieldset
          disabled={busy || !items}
          className="grid min-w-0 sm:grid-cols-[1.4fr_1fr_auto] gap-3 items-end"
        >
          <label>
            PDF de até 50 MB
            <input
              name="pdf"
              type="file"
              accept=".pdf,application/pdf"
              required
            />
          </label>
          <label>
            Categoria
            <select name="category">
              {categories.map((c) => (
                <option key={c}>{c}</option>
              ))}
            </select>
          </label>
          <button className="primary">
            <Upload size={17} />
            Enviar PDF
          </button>
        </fieldset>
      </form>
      {busy && <p role="status">Aguarde…</p>}
      {msg && (
        <p role="alert">
          {msg}{" "}
          {!items && (
            <button
              className="underline"
              onClick={() => {
                message("");
                reload(retry + 1);
              }}
            >
              Tentar de novo
            </button>
          )}
        </p>
      )}
      {preview && (
        <section className="min-w-0">
          <div className="toolbar mb-3">
            <strong>{preview.title}</strong>
            <a
              className="outlineBtn"
              href={preview.url}
              target="_blank"
              rel="noopener noreferrer"
            >
              Abrir em nova aba
            </a>
            <a
              className="outlineBtn"
              href={preview.url}
              download={preview.title}
            >
              <Download size={15} />
              Baixar
            </a>
            <button className="outlineBtn" onClick={() => show(null)}>
              Fechar
            </button>
          </div>
          <iframe
            title="Leitor de PDF"
            className="w-full rounded-xl border h-[65vh]"
            src={preview.url}
          />
        </section>
      )}
      {items?.length ? (
        <>
          <div className="grid sm:grid-cols-2 gap-2 border-t pt-3">
            <input
              type="search"
              placeholder="Buscar por nome"
              aria-label="Buscar por nome"
              value={filter}
              onChange={(e) => setFilter(e.target.value)}
            />
            <select
              aria-label="Filtrar categoria"
              value={category}
              onChange={(e) => setCategory(e.target.value)}
            >
              <option value="">Todas as categorias</option>
              {categories.map((c) => (
                <option key={c}>{c}</option>
              ))}
            </select>
          </div>
          {visible?.map((f) => (
            <div key={f.id} className="flex items-center gap-3 border-t pt-4">
              <FileText size={21} className="accent shrink-0" />
              <button
                className="text-left flex-1 min-w-0"
                disabled={busy}
                onClick={() => open(f)}
              >
                <strong className="accent hover:underline">{f.title}</strong>
                <small className="block muted">
                  {f.category} ·{" "}
                  {(f.size_bytes / 1048576).toLocaleString("pt-BR", {
                    maximumFractionDigits: 2,
                  })}{" "}
                  MB
                </small>
              </button>
              <button
                className="p-3 muted"
                aria-label={"Excluir " + f.title}
                disabled={busy}
                onClick={() => remove(f)}
              >
                <Trash2 size={17} />
              </button>
            </div>
          ))}
          {!visible?.length && <p>Nenhum resultado.</p>}
        </>
      ) : (
        items && <p className="muted">Nenhum PDF nesta matéria.</p>
      )}
    </div>
  );
}
