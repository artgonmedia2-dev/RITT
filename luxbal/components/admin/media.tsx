"use client";

import { useRef, useState } from "react";
import { errorMessage } from "@/lib/admin/api";
import { useApi } from "./AuthProvider";
import { useToast } from "./Toast";
import { Button, Field, Spinner } from "./ui";

const ACCEPT = "image/jpeg,image/png,image/webp,image/gif,image/avif,image/svg+xml";

function useUploader() {
  const api = useApi();
  const toast = useToast();
  const [uploading, setUploading] = useState(0);
  const upload = async (files: FileList | File[]): Promise<string[]> => {
    const list = Array.from(files);
    const urls: string[] = [];
    setUploading((n) => n + list.length);
    for (const f of list) {
      try {
        if (f.size > 6 * 1024 * 1024) throw new Error(`${f.name} : fichier trop volumineux (6 Mo max)`);
        const r = await api.upload(f);
        urls.push(r.url);
      } catch (e) {
        toast.error(errorMessage(e));
      } finally {
        setUploading((n) => n - 1);
      }
    }
    return urls;
  };
  return { uploading, upload };
}

function Thumb({ src, className = "" }: { src: string; className?: string }) {
  // eslint-disable-next-line @next/next/no-img-element
  return <img src={src} alt="" className={`bg-cream object-cover ${className}`} loading="lazy" />;
}

/** Une seule image : envoi de fichier ou URL collée. */
export function ImageInput({ label, value, onChange, hint }: { label: string; value: string; onChange: (v: string) => void; hint?: string }) {
  const { uploading, upload } = useUploader();
  const ref = useRef<HTMLInputElement>(null);
  return (
    <Field label={label} hint={hint}>
      <div className="flex items-start gap-3">
        <div className="flex h-20 w-20 shrink-0 items-center justify-center overflow-hidden rounded-md border border-navy/15 bg-cream text-[10px] text-navy/40">
          {uploading ? <Spinner /> : value ? <Thumb src={value} className="h-full w-full" /> : "Aucune"}
        </div>
        <div className="flex flex-1 flex-col gap-2">
          <input
            className="w-full rounded-md border border-navy/20 bg-white px-3 py-2 text-sm focus:border-gold focus:outline-none focus:ring-2 focus:ring-gold/30"
            placeholder="/media/12 ou https://…"
            value={value}
            onChange={(e) => onChange(e.target.value)}
          />
          <div className="flex gap-2">
            <Button size="sm" variant="secondary" onClick={() => ref.current?.click()} loading={uploading > 0}>
              Téléverser…
            </Button>
            {value && (
              <Button size="sm" variant="ghost" onClick={() => onChange("")}>
                Retirer
              </Button>
            )}
          </div>
          <input
            ref={ref}
            type="file"
            accept={ACCEPT}
            className="hidden"
            onChange={async (e) => {
              const files = e.target.files;
              if (files?.length) {
                const [url] = await upload([files[0]]);
                if (url) onChange(url);
              }
              e.target.value = "";
            }}
          />
        </div>
      </div>
    </Field>
  );
}

/** Galerie ordonnée : téléversement multiple, URL collée, réordonnancement, suppression. */
export function ImagesEditor({ value, onChange, max = 20 }: { value: string[]; onChange: (v: string[]) => void; max?: number }) {
  const { uploading, upload } = useUploader();
  const ref = useRef<HTMLInputElement>(null);
  const [url, setUrl] = useState("");
  const [drag, setDrag] = useState<number | null>(null);

  const move = (from: number, to: number) => {
    if (to < 0 || to >= value.length || from === to) return;
    const next = [...value];
    const [it] = next.splice(from, 1);
    next.splice(to, 0, it);
    onChange(next);
  };

  const addUrl = () => {
    const u = url.trim();
    if (!u) return;
    onChange([...value, u].slice(0, max));
    setUrl("");
  };

  return (
    <div className="space-y-3">
      <div
        className="grid grid-cols-3 gap-3 sm:grid-cols-4 lg:grid-cols-5"
        onDragOver={(e) => {
          if (e.dataTransfer.types.includes("Files")) e.preventDefault();
        }}
        onDrop={async (e) => {
          if (!e.dataTransfer.files.length) return;
          e.preventDefault();
          const urls = await upload(e.dataTransfer.files);
          if (urls.length) onChange([...value, ...urls].slice(0, max));
        }}
      >
        {value.map((src, i) => (
          <div
            key={`${src}-${i}`}
            draggable
            onDragStart={() => setDrag(i)}
            onDragOver={(e) => drag !== null && e.preventDefault()}
            onDrop={(e) => {
              if (drag === null) return;
              e.preventDefault();
              e.stopPropagation();
              move(drag, i);
              setDrag(null);
            }}
            onDragEnd={() => setDrag(null)}
            className={`group relative overflow-hidden rounded-md border bg-white ${i === 0 ? "border-gold ring-1 ring-gold" : "border-navy/15"} ${drag === i ? "opacity-40" : ""}`}
          >
            <Thumb src={src} className="aspect-[3/4] w-full" />
            {i === 0 && <span className="absolute left-1 top-1 rounded bg-gold px-1.5 py-0.5 text-[10px] font-semibold text-navy">Principale</span>}
            <div className="flex items-center justify-between gap-1 border-t border-navy/10 bg-white px-1 py-1 text-xs">
              <button type="button" className="rounded px-1.5 hover:bg-cream disabled:opacity-30" disabled={i === 0} onClick={() => move(i, i - 1)} aria-label="Avancer">
                ←
              </button>
              <button type="button" className="rounded px-1.5 text-red-700 hover:bg-red-50" onClick={() => onChange(value.filter((_, j) => j !== i))} aria-label="Supprimer">
                ✕
              </button>
              <button type="button" className="rounded px-1.5 hover:bg-cream disabled:opacity-30" disabled={i === value.length - 1} onClick={() => move(i, i + 1)} aria-label="Reculer">
                →
              </button>
            </div>
          </div>
        ))}
        {value.length < max && (
          <button
            type="button"
            onClick={() => ref.current?.click()}
            className="flex aspect-[3/4] flex-col items-center justify-center gap-1 rounded-md border-2 border-dashed border-navy/20 text-xs text-navy/50 hover:border-gold hover:text-navy"
          >
            {uploading > 0 ? <Spinner /> : <span className="text-2xl leading-none">+</span>}
            {uploading > 0 ? `Envoi (${uploading})…` : "Ajouter des photos"}
          </button>
        )}
      </div>
      <input
        ref={ref}
        type="file"
        accept={ACCEPT}
        multiple
        className="hidden"
        onChange={async (e) => {
          const files = e.target.files;
          if (files?.length) {
            const urls = await upload(files);
            if (urls.length) onChange([...value, ...urls].slice(0, max));
          }
          e.target.value = "";
        }}
      />
      <div className="flex gap-2">
        <input
          className="flex-1 rounded-md border border-navy/20 bg-white px-3 py-2 text-sm focus:border-gold focus:outline-none focus:ring-2 focus:ring-gold/30"
          placeholder="Coller une URL d'image (/demo/x.svg, /media/12, https://…)"
          value={url}
          onChange={(e) => setUrl(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === "Enter") {
              e.preventDefault();
              addUrl();
            }
          }}
        />
        <Button variant="secondary" onClick={addUrl} disabled={!url.trim()}>
          Ajouter
        </Button>
      </div>
      <p className="text-[11px] text-navy/50">
        Glissez-déposez pour réordonner ou pour envoyer des fichiers. La première image est l&apos;image principale. JPEG, PNG, WebP, GIF, AVIF ou SVG · 6 Mo max · {value.length}/{max}
      </p>
    </div>
  );
}
