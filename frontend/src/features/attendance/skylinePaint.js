// Colours for the 3D attendance towers, shared by the Attendance page and the dashboard card.
import { useEffect, useState } from "react";

export const EMPTY_RGB = [236, 228, 214]; // cream clay
// Faces are the same colour at different brightness; that shading is what sells the 3D.
export const FACE_TOP = 1;
export const FACE_RIGHT = 0.92;
export const FACE_LEFT = 0.84;

// Count-based, like GitHub's contribution count (not a percentage).
export function levelForCount(n) {
  if (!n) return 0;
  return Math.min(n, 4);
}

// Mix the brand colour toward white for the lower intensity bands, so the ramp
// tracks whatever palette the user picked instead of being hard-coded.
export function levelRgb(brand, level) {
  if (level === 0) return EMPTY_RGB;
  const t = [0.3, 0.5, 0.75, 1][level - 1];
  return brand.map((c) => Math.round(255 + (c - 255) * t));
}

export function faceFill(rgb, k) {
  return `rgb(${rgb.map((c) => Math.round(c * k)).join(",")})`;
}

// Read a colour token off the document so the chart follows the palette picker.
export function useTokenRgb(name, fallback) {
  const [rgb, setRgb] = useState(fallback);
  useEffect(() => {
    const read = () => {
      const raw = getComputedStyle(document.documentElement).getPropertyValue(name).trim();
      const parts = raw.split(/\s+/).map(Number);
      if (parts.length === 3 && parts.every((n) => !Number.isNaN(n))) setRgb(parts);
    };
    read();
    const obs = new MutationObserver(read);
    obs.observe(document.documentElement, { attributes: true, attributeFilter: ["data-scheme", "class", "style"] });
    return () => obs.disconnect();
  }, [name]);
  return rgb;
}
