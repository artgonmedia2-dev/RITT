"use client";

import { useState } from "react";

/** YouTube / Vimeo : adresse du lecteur intégré ; sinon null (fichier vidéo lu directement). */
function embedUrl(url: string) {
  const yt = /(?:youtube\.com\/(?:watch\?(?:.*&)?v=|shorts\/|embed\/)|youtu\.be\/)([\w-]{11})/.exec(url);
  if (yt) return `https://www.youtube-nocookie.com/embed/${yt[1]}`;
  const vimeo = /vimeo\.com\/(?:video\/)?(\d+)/.exec(url);
  return vimeo ? `https://player.vimeo.com/video/${vimeo[1]}` : null;
}

export default function Gallery({ images, videos = [], alt, videoLabel }: { images: string[]; videos?: string[]; alt: string; videoLabel: string }) {
  const list = [...(images.length || videos.length ? images : ["/demo/placeholder.svg"]).map((src) => ({ src, video: false })), ...videos.map((src) => ({ src, video: true }))];
  const [i, setI] = useState(0);
  const cur = list[i] ?? list[0];
  const embed = cur.video ? embedUrl(cur.src) : null;
  return (
    <div className="space-y-3">
      <div className="aspect-[4/5] overflow-hidden rounded-xl bg-ivory ring-1 ring-gold/25">
        {!cur.video ? (
          // eslint-disable-next-line @next/next/no-img-element
          <img src={cur.src} alt={alt} className="h-full w-full object-cover" />
        ) : embed ? (
          <iframe src={embed} title={`${videoLabel} — ${alt}`} allow="fullscreen; picture-in-picture" allowFullScreen className="h-full w-full bg-ink" />
        ) : (
          <video src={cur.src} controls playsInline preload="metadata" className="h-full w-full bg-ink object-contain" aria-label={`${videoLabel} — ${alt}`} />
        )}
      </div>
      {list.length > 1 && (
        <div className="flex gap-2 overflow-x-auto">
          {list.map((m, k) => (
            <button key={m.src + k} onClick={() => setI(k)} aria-label={m.video ? videoLabel : `${alt} ${k + 1}`} aria-pressed={k === i} className={`h-20 w-16 shrink-0 overflow-hidden rounded ring-2 ring-inset ${k === i ? "ring-gold" : "ring-transparent"}`}>
              {m.video ? (
                <span className="grid h-full w-full place-items-center bg-ink text-xl text-gold-light" aria-hidden>
                  ▶
                </span>
              ) : (
                // eslint-disable-next-line @next/next/no-img-element
                <img src={m.src} alt="" className="h-full w-full object-cover" />
              )}
            </button>
          ))}
        </div>
      )}
    </div>
  );
}
