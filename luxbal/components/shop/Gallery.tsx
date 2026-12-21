"use client";

import { useState } from "react";

export default function Gallery({ images, alt }: { images: string[]; alt: string }) {
  const list = images.length ? images : ["/demo/placeholder.svg"];
  const [i, setI] = useState(0);
  return (
    <div className="space-y-3">
      <div className="aspect-[4/5] overflow-hidden rounded-xl bg-ivory ring-1 ring-gold/25">
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src={list[i]} alt={alt} className="h-full w-full object-cover" />
      </div>
      {list.length > 1 && (
        <div className="flex gap-2 overflow-x-auto">
          {list.map((src, k) => (
            <button key={src + k} onClick={() => setI(k)} aria-label={`${alt} ${k + 1}`} className={`h-20 w-16 shrink-0 overflow-hidden rounded ring-2 ${k === i ? "ring-gold" : "ring-transparent"}`}>
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src={src} alt="" className="h-full w-full object-cover" />
            </button>
          ))}
        </div>
      )}
    </div>
  );
}
