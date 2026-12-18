#!/usr/bin/env node
/**
 * Checks data/site.json before it goes live. No dependencies.
 *
 *   node scripts/check-site-json.mjs [path/to/site.json] [--public]
 *
 * --public also fails if the file still holds hidden brands or links of
 * brands that are not live (the deployed copy must be the public one).
 * The rules themselves are in scripts/site-contract.mjs.
 */
import { readFileSync } from 'node:fs';
import { checkSiteData, publicSiteData } from './site-contract.mjs';

const args = process.argv.slice(2);
const file = args.find((a) => !a.startsWith('--')) || 'data/site.json';

let data;
try {
  data = JSON.parse(readFileSync(file, 'utf8'));
} catch (error) {
  console.error(`✗ ${file} is not valid JSON: ${error.message}`);
  process.exit(1);
}

const problems = checkSiteData(data);
if (!problems.length && args.includes('--public')) {
  if (JSON.stringify(publicSiteData(data)) !== JSON.stringify(data)) {
    problems.push(
      'The file still has hidden brands or links of brands that are not live. Publish it with publicSiteData().',
    );
  }
}

if (problems.length) {
  console.error(`✗ ${file} has ${problems.length} problem(s):`);
  problems.forEach((p) => console.error(`  - ${p}`));
  process.exit(1);
}
console.log(`✓ ${file} looks good (${data.brands.items.length} brands, ${data.values.items.length} values).`);
