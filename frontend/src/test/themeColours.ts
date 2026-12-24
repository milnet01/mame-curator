/** The themes' colours, read from index.css, and the WCAG contrast between
 *  them: jsdom draws no colours. */
import css from "../index.css?raw";

export const source = css.replace(/\/\*[\s\S]*?\*\//g, "");

export const THEMES = [
  "dark",
  "light",
  "double_dragon",
  "pacman",
  "sf2",
  "neogeo",
];

/** An `oklch(L C H)` colour as linear sRGB, clipped. */
function linearRgb(value: string): number[] {
  const match = /^oklch\(([\d.]+) ([\d.]+) ([\d.]+)\)$/.exec(value);
  if (!match) throw new Error(`not an opaque oklch colour: ${value}`);
  const [L, C, H] = match.slice(1).map(Number);
  const a = C * Math.cos((H * Math.PI) / 180);
  const b = C * Math.sin((H * Math.PI) / 180);
  const l = (L + 0.3963377774 * a + 0.2158037573 * b) ** 3;
  const m = (L - 0.1055613458 * a - 0.0638541728 * b) ** 3;
  const s = (L - 0.0894841775 * a - 1.291485548 * b) ** 3;
  return [
    4.0767416621 * l - 3.3077115913 * m + 0.2309699292 * s,
    -1.2684380046 * l + 2.6097574011 * m - 0.3413193965 * s,
    -0.0041960863 * l - 0.7034186147 * m + 1.707614701 * s,
  ].map((channel) => Math.min(1, Math.max(0, channel)));
}

/** WCAG relative luminance of a linear sRGB colour. */
function luminance([r, g, b]: number[]): number {
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}

/** `top` at `alpha` over `bottom`, mixed as the browser paints it: in the
 *  gamma-encoded values. */
function over(top: number[], bottom: number[], alpha: number): number[] {
  const encode = (c: number) =>
    c <= 0.0031308 ? 12.92 * c : 1.055 * c ** (1 / 2.4) - 0.055;
  const decode = (c: number) =>
    c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
  return top.map((c, i) =>
    decode(alpha * encode(c) + (1 - alpha) * encode(bottom[i])),
  );
}

/** The value a theme's block in index.css gives one colour. */
export function themeColour(theme: string, name: string): string {
  const block = new RegExp(`\\[data-theme="${theme}"\\]\\s*\\{([^}]*)\\}`).exec(
    source,
  )?.[1];
  const value = new RegExp(`--${name}:\\s*([^;]+);`).exec(block ?? "")?.[1];
  if (!value) throw new Error(`no --${name} in the ${theme} theme`);
  return value.trim();
}

/** The contrast of text in one theme colour on a fill of another, the fill at
 *  `alpha` over the theme's page. */
export function contrastIn(
  theme: string,
  text: string,
  fill: string,
  alpha = 1,
): number {
  const colour = (name: string) => linearRgb(themeColour(theme, name));
  const [light, dim] = [
    luminance(colour(text)),
    luminance(over(colour(fill), colour("background"), alpha)),
  ].sort((x, y) => y - x);
  return (light + 0.05) / (dim + 0.05);
}
