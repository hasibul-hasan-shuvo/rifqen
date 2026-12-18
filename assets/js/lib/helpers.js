/**
 * Small helpers shared by the whole site: math for animation, and safe text
 * handling for content that comes from data/site.json.
 */

// ---------------------------------------------------------------------------
// Math
// ---------------------------------------------------------------------------

/** Keeps a number between min and max. */
export function clamp(value, min = 0, max = 1) {
  return Math.min(max, Math.max(min, value));
}

/** Linear blend from a to b. t = 0 gives a, t = 1 gives b. */
export function lerp(a, b, t) {
  return a + (b - a) * t;
}

/**
 * Smooth 0 → 1 ramp while x moves from edge0 to edge1 (classic GLSL smoothstep).
 * Used everywhere to fade things in and out over a stretch of the story.
 */
export function smoothstep(edge0, edge1, x) {
  const t = clamp((x - edge0) / (edge1 - edge0));
  return t * t * (3 - 2 * t);
}

// ---------------------------------------------------------------------------
// Text
// ---------------------------------------------------------------------------

const HTML_ESCAPES = { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' };

/** Escapes text so it can be placed inside HTML safely. */
export function escapeHtml(text) {
  return String(text ?? '').replace(/[&<>"']/g, (ch) => HTML_ESCAPES[ch]);
}

/**
 * Turns a tiny subset of Markdown into HTML: **bold** and *italic*.
 * The text is escaped first, so nothing else from the JSON can become HTML.
 */
export function inlineMarkdown(text) {
  return escapeHtml(text)
    .replace(/\*\*(.+?)\*\*/g, '<b>$1</b>')
    .replace(/\*(.+?)\*/g, '<em>$1</em>');
}

/** Only allows http(s), mailto and site-relative links. Anything else becomes ''. */
export function safeUrl(url) {
  const trimmed = String(url || '').trim();
  return /^(https?:\/\/|mailto:|\/)/i.test(trimmed) ? trimmed : '';
}

/** True for colors written as #RRGGBB. */
export function isHexColor(value) {
  return /^#[0-9a-f]{6}$/i.test(value || '');
}

const NUMBER_WORDS = [
  'zero',
  'one',
  'two',
  'three',
  'four',
  'five',
  'six',
  'seven',
  'eight',
  'nine',
  'ten',
  'eleven',
  'twelve',
];

/** 4 → "four". Falls back to digits above twelve. */
export function numberToWord(n) {
  return NUMBER_WORDS[n] || String(n);
}

export function capitalize(text) {
  return text.charAt(0).toUpperCase() + text.slice(1);
}

/** ["A", "B", "C"] → "A, B and C" */
export function joinWithAnd(items) {
  if (items.length < 2) return items[0] || '';
  return `${items.slice(0, -1).join(', ')} and ${items[items.length - 1]}`;
}

/**
 * Fills the count placeholders used in site.json titles, so headings stay
 * correct when brands or values are added or removed in the admin panel.
 *
 *   {Count}  → "Four"      {count}  → "four"
 *   {brands} → "brands"    {worlds} → "worlds"   (singular when n is 1)
 *   {lights} → "lights are" / "light is"
 *   {list}   → "A, B and C" (from the names argument)
 */
export function fillTemplate(template, n, names = []) {
  const one = n === 1;
  const values = {
    Count: capitalize(numberToWord(n)),
    count: numberToWord(n),
    brands: one ? 'brand' : 'brands',
    worlds: one ? 'world' : 'worlds',
    lights: one ? 'light is' : 'lights are',
    list: joinWithAnd(names),
  };
  return String(template || '').replace(/\{(Count|count|brands|worlds|lights|list)\}/g, (_, key) => values[key]);
}
