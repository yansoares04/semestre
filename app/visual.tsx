import { useEffect, useRef, useState } from "react";
import { Camera, ImagePlus, X } from "lucide-react";
import {
  acceptImages,
  coverKey,
  prepare,
  putPhoto,
  readPhoto,
  removePhoto,
} from "./photos";
import { Course, days, duration } from "./courses";

export function useUrl(file?: Blob) {
  const [url, set] = useState("");
  useEffect(() => {
    if (!file) {
      set("");
      return;
    }
    const next = URL.createObjectURL(file);
    set(next);
    return () => URL.revokeObjectURL(next);
  }, [file]);
  return url;
}

export function Waves() {
  return (
    <svg
      viewBox="0 0 650 180"
      preserveAspectRatio="none"
      className="waves"
      aria-hidden="true"
      fill="none"
      stroke="currentColor"
      strokeWidth=".75"
    >
      {Array.from({ length: 41 }, (_, i) => (
        <path
          key={i}
          d={`M0 ${180 - i * 0.9} Q95 ${210 - i * 3} 179 ${100 + i * 1.4} T337 ${100 - i * 1.3} Q420 ${234 - i * 5} 500 ${96 + i * 1.8} T660 ${96 - i * 1.8}`}
        />
      ))}
    </svg>
  );
}

export function Visual({
  uid,
  course,
  mini = false,
  initial = "S",
}: {
  uid: string;
  course?: Course;
  mini?: boolean;
  initial?: string;
}) {
  const path = course ? coverKey(uid, course.id) : uid + "/perfil.pdf";
  const [file, set] = useState<Blob>();
  const [busy, wait] = useState(false);
  const [version, refresh] = useState(0);
  const [error, report] = useState("");
  const dialog = useRef<HTMLDialogElement>(null);
  const url = useUrl(file);
  useEffect(() => {
    let live = true;
    readPhoto(path)
      .then((data) => {
        if (live) set(data.photo);
      })
      .catch(() => {
        if (live) set(undefined);
      });
    return () => {
      live = false;
    };
  }, [path, version]);
  const label = course ? "Capa da matéria" : "Foto de perfil";
  async function update(image?: File) {
    wait(true);
    report("");
    try {
      if (image) {
        const photo = await prepare(image, course ? 1600 : 320);
        await putPhoto(path, photo, true);
        set(photo);
      } else {
        await removePhoto(path);
        set(undefined);
      }
      refresh((v) => v + 1);
      dialog.current?.close();
    } catch {
      report(
        "Não foi possível atualizar a imagem. Use JPG, PNG ou WebP de até 15 MB e confira a conexão.",
      );
    } finally {
      wait(false);
    }
  }
  const control = (
    <button
      aria-label={label}
      title={label}
      className={course ? "coverEdit" : "avatar"}
      onClick={() => {
        report("");
        dialog.current?.showModal();
      }}
    >
      {course ? (
        <>
          <Camera size={16} />
          <span>Capa</span>
        </>
      ) : url ? (
        <img src={url} alt="" />
      ) : (
        initial.toUpperCase()
      )}
    </button>
  );
  const slots = new Map<string, string[]>();
  course?.class_schedules.forEach((s) => {
    const key = duration(s);
    slots.set(key, [
      ...(slots.get(key) ?? []),
      days[s.weekday - 1].slice(0, 3),
    ]);
  });
  return (
    <>
      {course ? (
        <div
          className={mini ? "banner mini" : "banner"}
          style={{ backgroundColor: course.color }}
        >
          {url ? <img className="backdrop" src={url} alt="" /> : <Waves />}
          {!mini && control}
          <div className="bannerText">
            {mini ? (
              <strong>{course.code || course.workload_hours + " h"}</strong>
            ) : (
              <>
                <span>{course.code || "Matéria"}</span>
                <h1>{course.name}</h1>
                {[...slots].map(([time, ds]) => (
                  <p key={time}>
                    {ds.join(", ")} · {time}
                    {course.room
                      ? " · " +
                        (/^\d/.test(course.room) ? "Sala " : "") +
                        course.room
                      : ""}
                  </p>
                ))}
                {!slots.size && <p>{course.professor}</p>}
              </>
            )}
          </div>
        </div>
      ) : (
        control
      )}
      {!mini && (
        <dialog
          ref={dialog}
          className="agendaDialog"
          onCancel={(e) => {
            if (busy) e.preventDefault();
          }}
        >
          <div className="toolbar justify-between mb-4">
            <h2>{label}</h2>
            <button
              disabled={busy}
              aria-label="Fechar"
              onClick={() => dialog.current?.close()}
            >
              <X />
            </button>
          </div>
          {url && (
            <img
              className="rounded-xl mb-4 max-h-52 mx-auto"
              src={url}
              alt={label}
            />
          )}
          <p className="muted text-sm mb-4">
            JPG, PNG ou WebP de até 15 MB.{" "}
            {course
              ? "Prefira uma imagem horizontal."
              : "A foto será exibida em círculo."}
          </p>
          <label className="primary cursor-pointer">
            <ImagePlus size={17} />
            {busy ? "Salvando…" : "Escolher imagem"}
            <input
              type="file"
              className="sr-only"
              accept={acceptImages}
              disabled={busy}
              onChange={(e) => {
                const image = e.target.files?.[0];
                e.target.value = "";
                if (image) update(image);
              }}
            />
          </label>
          {file && (
            <button
              disabled={busy}
              className="outlineBtn mt-3"
              onClick={() => {
                if (confirm("Remover esta imagem?")) update();
              }}
            >
              Remover imagem
            </button>
          )}
          {error && <p role="alert">{error}</p>}
        </dialog>
      )}
    </>
  );
}
