"use client";

/* eslint-disable @next/next/no-img-element -- vista previa de derivados ya optimizados */
import { useEffect, useRef, useState, useTransition } from "react";
import { Button } from "@/components/ui/button";
import { Checkbox, Field, Input, Textarea } from "@/components/ui/form";
import { pickWidth, variantUrl } from "@/lib/images";
import { formatBytes, putWithProgress, type PresignedUpload } from "@/lib/upload-client";
import { ACCEPTED_MIME_TYPES } from "@/lib/validation/upload";
import type { ActionResult } from "@/server/action-result";
import { deleteImagesAction, updateImageMetaAction } from "@/server/images/actions";
import { ResultMessage } from "./result-message";

export type EditableImage = {
  id: string;
  status: "UPLOADING" | "PROCESSING" | "READY" | "FAILED";
  version: number;
  widths: number[];
  width: number | null;
  height: number | null;
  blurDataUrl: string | null;
  title: string | null;
  alt: string;
  description: string | null;
  featured: boolean;
  originalFilename: string;
  sizeBytes: number;
  error: string | null;
  pendingKey: string | null;
};

type Props = {
  image: EditableImage;
  isCover: boolean;
  maxBytes: number;
  onSetCover: () => void;
  onClose: () => void;
  onChanged: () => void;
};

export function ImageEditor({ image, isCover, maxBytes, onSetCover, onClose, onChanged }: Props) {
  const dialog = useRef<HTMLDialogElement>(null);
  const [result, setResult] = useState<ActionResult | null>(null);
  const [pending, start] = useTransition();
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [replace, setReplace] = useState<{ progress: number; stage: string } | null>(null);

  useEffect(() => {
    const d = dialog.current;
    if (d && !d.open) d.showModal();
  }, []);

  const save = (form: HTMLFormElement) => {
    const fd = new FormData(form);
    start(async () => {
      const r = await updateImageMetaAction(image.id, {
        title: fd.get("title"),
        alt: fd.get("alt"),
        description: fd.get("description"),
        featured: fd.get("featured") === "on",
      });
      setResult(r);
      if (r.ok) onChanged();
    });
  };

  const reprocess = () =>
    start(async () => {
      const res = await fetch(`/api/uploads/${image.id}/process`, { method: "POST", headers: { "Content-Type": "application/json" }, body: "{}" });
      const data = (await res.json().catch(() => ({}))) as { status?: string; error?: string };
      setResult(res.ok && data.status === "READY" ? { ok: true, message: "Foto procesada." } : { ok: false, error: data.error ?? "No se pudo procesar." });
      onChanged();
    });

  const doReplace = async (file: File) => {
    if (!(ACCEPTED_MIME_TYPES as readonly string[]).includes(file.type)) return setResult({ ok: false, error: "Formato no admitido." });
    if (file.size > maxBytes) return setResult({ ok: false, error: `La foto supera ${formatBytes(maxBytes)}.` });
    setResult(null);
    try {
      setReplace({ progress: 0, stage: "Preparando" });
      const signRes = await fetch(`/api/uploads/${image.id}/replace`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ file: { name: file.name, type: file.type, size: file.size } }),
      });
      const signed = (await signRes.json()) as { upload?: PresignedUpload; error?: string };
      if (!signRes.ok || !signed.upload) throw new Error(signed.error ?? "No se pudo preparar la subida.");
      setReplace({ progress: 0, stage: "Subiendo" });
      await putWithProgress(signed.upload, file, (p) => setReplace({ progress: p, stage: "Subiendo" }));
      setReplace({ progress: 1, stage: "Optimizando" });
      const procRes = await fetch(`/api/uploads/${image.id}/process`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ replace: true }),
      });
      const proc = (await procRes.json()) as { status?: string; error?: string };
      if (!procRes.ok || proc.status !== "READY") throw new Error(proc.error ?? "No se pudo procesar la foto nueva.");
      setResult({ ok: true, message: "Foto sustituida. La anterior se ha eliminado." });
      onChanged();
    } catch (err) {
      setResult({ ok: false, error: (err as Error).message || "La sustitución falló. La foto anterior sigue publicada." });
    } finally {
      setReplace(null);
    }
  };

  const preview = image.widths.length ? variantUrl(image.id, image.version, pickWidth(image.widths, 1600), "webp") : null;

  return (
    <dialog
      ref={dialog}
      onClose={onClose}
      className="ml-auto mr-0 mt-0 h-dvh max-h-none w-full max-w-xl bg-paper p-0 shadow-2xl backdrop:bg-black/40"
      aria-label="Editar fotografía"
    >
      <div className="flex h-full flex-col">
        <div className="flex items-center justify-between border-b border-line px-5 py-3">
          <h2 className="truncate text-sm font-medium">{image.originalFilename}</h2>
          <button type="button" onClick={() => dialog.current?.close()} className="p-1 text-sm underline">Cerrar</button>
        </div>
        <div className="flex-1 space-y-6 overflow-y-auto p-5">
          {preview ? (
            <img
              src={preview}
              alt={image.alt}
              className="max-h-[42vh] w-full bg-paper-deep object-contain"
              style={image.blurDataUrl ? { backgroundImage: `url(${image.blurDataUrl})`, backgroundSize: "cover" } : undefined}
            />
          ) : (
            <div className="flex h-48 items-center justify-center bg-paper-deep text-sm text-muted">
              {image.status === "FAILED" ? `Error: ${image.error ?? "no se pudo procesar"}` : "Procesando…"}
            </div>
          )}
          <p className="text-xs text-muted">
            {image.width && image.height ? `${image.width} × ${image.height} px · ` : ""}
            {formatBytes(image.sizeBytes)} · original conservado
          </p>

          {image.status === "FAILED" && <Button onClick={reprocess} disabled={pending}>Reprocesar</Button>}

          <form
            onSubmit={(e) => {
              e.preventDefault();
              save(e.currentTarget);
            }}
            className="space-y-4"
          >
            <Field label="Texto alternativo (accesibilidad y SEO)" hint="Describe lo que se ve, p. ej. «Retrato en blanco y negro de una bailarina».">
              <Input name="alt" maxLength={200} defaultValue={image.alt} />
            </Field>
            <Field label="Título (opcional)">
              <Input name="title" maxLength={120} defaultValue={image.title ?? ""} />
            </Field>
            <Field label="Descripción (opcional)">
              <Textarea name="description" rows={3} maxLength={1000} defaultValue={image.description ?? ""} />
            </Field>
            <Checkbox name="featured" label="Destacada (aparece en «Trabajos seleccionados» del inicio)" defaultChecked={image.featured} />
            <div className="flex items-center gap-3">
              <Button type="submit" disabled={pending}>Guardar</Button>
              <ResultMessage result={result} />
            </div>
          </form>

          <div className="space-y-3 border-t border-line pt-5">
            {image.status === "READY" && (
              <Button variant="secondary" onClick={onSetCover} disabled={pending}>
                {isCover ? "Quitar como portada de la galería" : "Usar como portada de la galería"}
              </Button>
            )}
            {image.status === "READY" && (
              <div>
                <label className="inline-flex cursor-pointer items-center gap-2 border border-line bg-white/70 px-4 py-2.5 text-sm hover:border-ink">
                  <input
                    type="file"
                    accept={ACCEPTED_MIME_TYPES.join(",")}
                    className="sr-only"
                    disabled={!!replace}
                    onChange={(e) => {
                      const f = e.target.files?.[0];
                      e.target.value = "";
                      if (f) void doReplace(f);
                    }}
                  />
                  Sustituir por otra foto…
                </label>
                {replace && (
                  <div className="mt-2">
                    <p className="text-xs text-muted">{replace.stage} {replace.stage === "Subiendo" && `${Math.round(replace.progress * 100)} %`}</p>
                    <div className="mt-1 h-1 bg-paper-deep"><div className="h-1 bg-ink transition-[width]" style={{ width: `${replace.progress * 100}%` }} /></div>
                  </div>
                )}
                <p className="mt-1 text-xs text-muted">La foto actual sigue publicada hasta que la nueva esté lista. Se conservan título, texto alternativo y posición.</p>
              </div>
            )}
            {confirmDelete ? (
              <div className="flex gap-2">
                <Button
                  variant="danger"
                  disabled={pending}
                  onClick={() =>
                    start(async () => {
                      const r = await deleteImagesAction([image.id]);
                      if (r.ok) {
                        onChanged();
                        dialog.current?.close();
                      } else setResult(r);
                    })
                  }
                >
                  Sí, eliminar definitivamente
                </Button>
                <Button variant="ghost" onClick={() => setConfirmDelete(false)}>Cancelar</Button>
              </div>
            ) : (
              <Button variant="danger" onClick={() => setConfirmDelete(true)}>Eliminar foto</Button>
            )}
          </div>
        </div>
      </div>
    </dialog>
  );
}
