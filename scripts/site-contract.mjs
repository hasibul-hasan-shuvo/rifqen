/**
 * The content contract: what data/site.json must look like for the site to
 * work. Pure JavaScript with no imports, so the same file runs in Node (the
 * deploy check) and in the browser (the admin panel keeps an identical copy at
 * rifqen-backend/js/site-contract.js; CI fails if the two differ).
 *
 * checkSiteData(data) returns a list of problems. An empty list means OK.
 */

export const LIMITS = { brands: { min: 1, max: 8 }, values: { min: 1, max: 6 }, questions: 3 };
export const BRAND_SHAPES = ['octahedron', 'torus', 'sphere', 'cone', 'cube', 'icosahedron', 'dodecahedron', 'ring'];
export const BRAND_STATUSES = ['live', 'coming-soon'];

const isText = (value) => typeof value === 'string' && value.trim() !== '';
const isHex = (value) => /^#[0-9a-f]{6}$/i.test(value || '');
export const isAllowedLink = (value) => !value || /^(https?:\/\/|mailto:|\/)/i.test(value);

function get(object, path) {
  return path.split('.').reduce((value, key) => (value == null ? undefined : value[key]), object);
}

/** Text fields the site always shows, with a friendly name for messages. */
const REQUIRED_TEXT = {
  'site.title': 'Page title',
  'hero.title': 'Hero headline',
  'name.title': 'Name headline',
  'intention.title': 'Intention headline',
  'vision.title': 'Vision headline',
  'vision.statement': 'Vision statement',
  'vision.outward.title': 'Vision outward title',
  'vision.outward.body': 'Vision outward text',
  'vision.outward.label': 'Vision outward label',
  'vision.upward.title': 'Vision upward title',
  'vision.upward.body': 'Vision upward text',
  'vision.upward.label': 'Vision upward label',
  'mission.title': 'Mission headline',
  'values.title': 'Values heading',
  'brands.title': 'Brands heading',
};

export function checkSiteData(data) {
  const problems = [];
  if (!data || typeof data !== 'object') return ['The file is empty or not an object.'];

  for (const [path, label] of Object.entries(REQUIRED_TEXT)) {
    if (!isText(get(data, path))) problems.push(`${label} is empty.`);
  }

  // Mission: exactly three questions (the sprout has three leaves).
  const questions = get(data, 'mission.questions');
  if (!Array.isArray(questions) || questions.length !== LIMITS.questions) {
    problems.push('Mission needs exactly 3 questions.');
  } else {
    questions.forEach((q, i) => {
      for (const [key, label] of [
        ['title', 'question'],
        ['body', 'answer'],
        ['label', 'short label'],
      ]) {
        if (!isText(q?.[key])) problems.push(`Mission question ${i + 1}: ${label} is empty.`);
      }
    });
  }

  // Values: 1 to 6, two per arch.
  const values = get(data, 'values.items');
  if (!Array.isArray(values) || values.length < LIMITS.values.min || values.length > LIMITS.values.max) {
    problems.push(`Values: have between ${LIMITS.values.min} and ${LIMITS.values.max}.`);
  } else {
    values.forEach((v, i) => {
      if (!isText(v?.name)) problems.push(`Value ${i + 1}: name is empty.`);
      if (!isText(v?.meaning)) problems.push(`Value ${i + 1}: meaning is empty.`);
    });
  }

  // Brands: 1 to 8, unique ids, valid color, shape, status and link.
  const brands = get(data, 'brands.items');
  if (!Array.isArray(brands) || brands.length < LIMITS.brands.min || brands.length > LIMITS.brands.max) {
    problems.push(`Brands: have between ${LIMITS.brands.min} and ${LIMITS.brands.max}.`);
  } else {
    const ids = new Set();
    brands.forEach((b, i) => {
      const name = `Brand ${i + 1} (${b?.name || 'no name'})`;
      if (!/^[a-z0-9-]+$/.test(b?.id || ''))
        problems.push(`${name}: ID may use only lowercase letters, numbers and dashes.`);
      if (ids.has(b?.id)) problems.push(`${name}: ID "${b.id}" is used twice.`);
      ids.add(b?.id);
      if (!isText(b?.name)) problems.push(`${name}: name is empty.`);
      if (!isHex(b?.color)) problems.push(`${name}: color must look like #F2C94C.`);
      if (!BRAND_SHAPES.includes(b?.shape)) problems.push(`${name}: shape must be one of ${BRAND_SHAPES.join(', ')}.`);
      if (!BRAND_STATUSES.includes(b?.status)) problems.push(`${name}: status must be "live" or "coming-soon".`);
      if (!isAllowedLink(b?.url)) problems.push(`${name}: link must start with https://`);
      if (typeof b?.visible !== 'boolean') problems.push(`${name}: "visible" must be true or false.`);
    });
    if (!brands.some((b) => b?.visible !== false)) problems.push('At least one brand must be visible.');
  }

  if (!isAllowedLink(get(data, 'closing.secondaryUrl')))
    problems.push('Closing: second button link must start with https://');
  return problems;
}

/**
 * The public copy of the content: what the website is allowed to show.
 * Hidden brands are removed, and links of brands that are not live are
 * blanked, so unpublished plans never reach the public site.json.
 */
export function publicSiteData(data) {
  const copy = JSON.parse(JSON.stringify(data));
  copy.brands.items = copy.brands.items
    .filter((brand) => brand.visible !== false)
    .map((brand) => (brand.status === 'live' ? brand : { ...brand, url: '' }));
  return copy;
}
