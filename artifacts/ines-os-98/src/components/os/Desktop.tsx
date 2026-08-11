import { ReactNode } from "react";

// Fine grain SVG — high-frequency fractalNoise, tiling 200×200 px.
// Mimics the analog CRT/photographic texture from the reference image.
// Rendered as a semi-transparent overlay on top of the wallpaper.
const GRAIN_SVG = encodeURIComponent(
  `<svg xmlns='http://www.w3.org/2000/svg' width='200' height='200'>` +
    `<filter id='g' x='0%' y='0%' width='100%' height='100%'>` +
      `<feTurbulence type='fractalNoise' baseFrequency='0.78 0.82' numOctaves='3' stitchTiles='stitch' result='n'/>` +
      `<feColorMatrix type='saturate' values='0' in='n' result='g'/>` +
      `<feComponentTransfer in='g'>` +
        `<feFuncA type='linear' slope='0.11'/>` +
      `</feComponentTransfer>` +
    `</filter>` +
    `<rect width='200' height='200' fill='white' filter='url(#g)'/>` +
  `</svg>`
);

interface DesktopProps {
  children?: ReactNode;
}

export function Desktop({ children }: DesktopProps) {
  return (
    <div
      className="fixed inset-0 overflow-hidden"
      style={{
        backgroundColor: "#E8A0C8",
        // Two background layers: grain on top, wallpaper behind.
        // backgroundPosition Y=82% shows the full Windows logo
        // (flag + Microsoft + Windows 98) roughly at y 340–570 px,
        // well above the Recycle Bin which sits at y ≈ 630 px.
        backgroundImage: [
          `url("data:image/svg+xml,${GRAIN_SVG}")`,
          `url("/wallpaper.png")`,
        ].join(", "),
        backgroundSize: "200px 200px, cover",
        backgroundPosition: "0 0, 72% 52%",
        backgroundRepeat: "repeat, no-repeat",
        paddingTop: "20px",
        paddingBottom: "28px",
      }}
    >
      {children}
    </div>
  );
}
