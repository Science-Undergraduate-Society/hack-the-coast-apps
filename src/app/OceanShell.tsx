"use client";

import { useRef, type ReactNode } from "react";
import OceanCanvas from "./application/OceanCanvas";

export default function OceanShell({ children }: { children: ReactNode }) {
  const position = useRef(0); // 0 = the surface, at sunset

  return (
    <div className="ocean">
      <style>{css}</style>
      <OceanCanvas posRef={position} last={15} />

      <div className="ocean-top">
        <img src="/assets/logo.png" alt="" className="ocean-logo" />
        <b>Hack the Coast</b>
        <img src="/assets/sus-long.png" alt="UBC Science Undergraduate Society" className="ocean-sus" />
      </div>

      {/* The canvas looks for .dive-screen to place creatures beside it. */}
      <div className="ocean-panel dive-screen">
        <div className="ocean-org">
          <img src="/assets/sus-round.png" alt="" />
          <span><b>UBC Science Undergraduate Society</b><br />presents</span>
        </div>
        {children}
      </div>
    </div>
  );
}

const css = `
@import url("https://fonts.googleapis.com/css2?family=Plus+Jakarta+Sans:wght@400..700&display=swap");
.ocean { isolation: isolate; min-height: 100vh; display: flex; align-items: center; justify-content: center; padding: 92px 16px 32px; color: #eef6fa; color-scheme: dark; font-family: "Plus Jakarta Sans", system-ui, sans-serif; }
.dive-sea { position: fixed; inset: 0; width: 100%; height: 100%; z-index: -1; }
.ocean-top { position: fixed; top: 0; left: 0; right: 0; height: 68px; display: flex; align-items: center; gap: 10px; padding: 0 24px; background: rgb(34 39 85 / .72); backdrop-filter: blur(10px); border-bottom: 1px solid rgb(255 255 255 / .12); }
.ocean-logo { width: 32px; height: 32px; filter: brightness(0) invert(1); }
.ocean-sus { height: 30px; margin-left: auto; }
.ocean-panel { width: 100%; max-width: 640px; padding: clamp(22px, 4vw, 40px); border-radius: 16px; border: 1px solid rgb(238 246 250 / .14); background: rgb(34 39 85 / .42); backdrop-filter: blur(10px); box-shadow: 0 24px 60px -24px rgb(0 0 0 / .45); }
.ocean-org { display: flex; align-items: center; gap: 12px; margin-bottom: 18px; font-size: 14px; }
.ocean-org img { width: 44px; height: 44px; }
.ocean main { min-height: 0; max-width: none; padding: 0; }
.ocean h1 { font-size: clamp(30px, 2.4vw + 16px, 44px); line-height: 1.1; }
.ocean input { min-height: 48px; border: 1px solid rgb(238 246 250 / .3); border-radius: 10px; background: rgb(2 14 26 / .35); }
.ocean main button:not(.underline), .ocean main a.rounded, .ocean main a.block { min-height: 44px; border-radius: 10px; border: 1px solid rgb(238 246 250 / .3); font-weight: 600; }
.ocean main .bg-blue-600 { background: #ffdeb1; border-color: #ffdeb1; color: #132746; }
.ocean section { background: rgb(2 14 26 / .3); }
@media (max-width: 600px) { .ocean-sus { display: none; } }
`;
