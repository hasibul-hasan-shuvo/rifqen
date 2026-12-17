#!/usr/bin/env node
/**
 * Checks data/site.json before it goes live. No dependencies.
 *
 *   node scripts/check-site-json.mjs [path/to/site.json]
 *
 * Exits with code 1 and a list of problems if something would break the site.
 * The full description of every field is in data/site.schema.json.
 */
import { readFileSync } from 'node:fs';

const file = process.argv[2] || 'data/site.json';
const problems = [];
const problem = (message) => problems.push(message);

let data;
try {
  data = JSON.parse(readFileSync(file, 'utf8'));
} catch (error) {
  console.error(`✗ ${file} is not valid JSON: ${error.message}`);
  process.exit(1);
}

const SHAPES = ['octahedron', 'torus', 'sphere', 'cone', 'cube', 'icosahedron', 'dodecahedron', 'ring'];
const isText = (value) => typeof value === 'string' && value.trim() !== '';
const isHex = (value) => /^#[0-9a-f]{6}$/i.test(value || '');
const isLink = (value) => !value || /^(https?:\/\/|mailto:|\/)/i.test(value);

function requireText(object, path) {
  const value = path.split('.').reduce((o, key) => (o == null ? undefined : o[key]), object);
  if (!isText(value)) problem(`"${path}" is missing or empty.`);
}

// Sections that must exist, with their required text fields.
['site.title', 'hero.title', 'name.title', 'intention.title', 'vision.title', 'vision.statement'].forEach((p) =>
  requireText(data, p),
);
['outward', 'upward'].forEach((side) => {
  ['title', 'body', 'label'].forEach((key) => requireText(data, `vision.${side}.${key}`));
});
requireText(data, 'mission.title');
requireText(data, 'values.title');
requireText(data, 'brands.title');

// Mission: exactly three questions (the sprout has three leaves).
const questions = data.mission?.questions;
if (!Array.isArray(questions) || questions.length !== 3) {
  problem('"mission.questions" must have exactly 3 questions.');
} else {
  questions.forEach((q, i) =>
    ['title', 'body', 'label'].forEach((key) => isText(q[key]) || problem(`Question ${i + 1}: "${key}" is empty.`)),
  );
}

// Values: 1 to 6 (two per arch).
const values = data.values?.items;
if (!Array.isArray(values) || values.length < 1 || values.length > 6) {
  problem('"values.items" must have between 1 and 6 values.');
} else {
  values.forEach((v, i) =>
    ['name', 'meaning'].forEach((key) => isText(v[key]) || problem(`Value ${i + 1}: "${key}" is empty.`)),
  );
}

// Brands: 1 to 8, unique ids, valid colors, shapes and links.
const brands = data.brands?.items;
if (!Array.isArray(brands) || brands.length < 1 || brands.length > 8) {
  problem('"brands.items" must have between 1 and 8 brands.');
} else {
  const ids = new Set();
  brands.forEach((b, i) => {
    const label = `Brand ${i + 1} (${b.name || 'no name'})`;
    if (!/^[a-z0-9-]+$/.test(b.id || '')) problem(`${label}: "id" must use lowercase letters, numbers and dashes.`);
    if (ids.has(b.id)) problem(`${label}: id "${b.id}" is used twice.`);
    ids.add(b.id);
    if (!isText(b.name)) problem(`${label}: "name" is empty.`);
    if (!isHex(b.color)) problem(`${label}: "color" must look like #F2C94C.`);
    if (b.shape && !SHAPES.includes(b.shape)) problem(`${label}: "shape" must be one of ${SHAPES.join(', ')}.`);
    if (!isLink(b.url)) problem(`${label}: "url" must start with https://`);
  });
  if (!brands.some((b) => b.visible !== false)) problem('At least one brand must be visible.');
}

if (!isLink(data.closing?.secondaryUrl)) problem('"closing.secondaryUrl" must start with https://');

if (problems.length) {
  console.error(`✗ ${file} has ${problems.length} problem(s):`);
  problems.forEach((p) => console.error(`  - ${p}`));
  process.exit(1);
}
console.log(`✓ ${file} looks good (${brands.length} brands, ${values.length} values).`);
