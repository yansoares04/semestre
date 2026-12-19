import { db } from "./client";
const bucket = db.storage.from("materiais");
export const acceptImages = "image/png,image/jpeg,image/webp";
export const coverKey = (uid: string, id: string) =>
  uid + "/capa-" + id + ".pdf";
export const removePhoto = async (path: string) => {
  const result = await bucket.remove([path]);
  if (result.error) throw result.error;
};

// Recria os pixels em canvas, sem GPS e metadados originais.
export async function prepare(file: File, limit: number) {
  if (
    !acceptImages.split(",").includes(file.type) ||
    file.size > 15 * 1024 * 1024
  )
    throw Error("Use JPG, PNG ou WebP de até 15 MB.");
  const bitmap = await createImageBitmap(file);
  try {
    const scale = Math.min(1, limit / Math.max(bitmap.width, bitmap.height));
    const canvas = document.createElement("canvas");
    canvas.width = Math.max(1, Math.round(bitmap.width * scale));
    canvas.height = Math.max(1, Math.round(bitmap.height * scale));
    const ctx = canvas.getContext("2d")!;
    ctx.fillStyle = "#fff";
    ctx.fillRect(0, 0, canvas.width, canvas.height);
    ctx.drawImage(bitmap, 0, 0, canvas.width, canvas.height);
    return await new Promise<Blob>((resolve, reject) =>
      canvas.toBlob(
        (blob) => (blob ? resolve(blob) : reject(Error())),
        "image/jpeg",
        0.89,
      ),
    );
  } finally {
    bitmap.close();
  }
}

// Uma página de PDF real por foto, compatível com o bucket privado existente.
export async function putPhoto(path: string, photo: Blob, replace = false) {
  const { PDFDocument } = await import("pdf-lib");
  const doc = await PDFDocument.create();
  const jpg = await doc.embedJpg(await photo.arrayBuffer());
  const page = doc.addPage([jpg.width, jpg.height]);
  page.drawImage(jpg, { x: 0, y: 0, width: jpg.width, height: jpg.height });
  const pdf = new Blob([new Uint8Array(await doc.save())], {
    type: "application/pdf",
  });
  const { error } = await bucket.upload(path, pdf, {
    contentType: "application/pdf",
    upsert: replace,
    cacheControl: "0",
  });
  if (error) throw error;
}
export async function readPhoto(path: string) {
  const { data, error } = await bucket.download(path);
  if (error || !data) throw error;
  const { PDFDocument, PDFRawStream, PDFName } = await import("pdf-lib");
  const doc = await PDFDocument.load(await data.arrayBuffer());
  for (const [, item] of doc.context.enumerateIndirectObjects()) {
    if (
      item instanceof PDFRawStream &&
      item.dict.get(PDFName.of("Filter")) === PDFName.of("DCTDecode")
    ) {
      return {
        photo: new Blob([new Uint8Array(item.getContents())], {
          type: "image/jpeg",
        }),
        pdf: data,
      };
    }
  }
  throw Error("Imagem indisponível");
}
