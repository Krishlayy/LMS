import React from 'react';

/** Faint tiled name + ID over the page so a photo or screenshot of it is traceable. */
export const Watermark: React.FC<{ text: string }> = ({ text }) => (
  <div aria-hidden="true" className="pointer-events-none fixed inset-0 z-[60] overflow-hidden select-none">
    <div className="absolute -inset-1/2 flex flex-wrap content-start gap-x-16 gap-y-14 -rotate-24 opacity-[0.07]">
      {Array.from({ length: 160 }, (_, i) => (
        <span key={i} className="text-base font-semibold whitespace-nowrap text-slate-900">{text}</span>
      ))}
    </div>
  </div>
);
