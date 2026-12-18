#!/usr/bin/env node
/**
 * Writes the public copy of site.json: hidden brands removed, links of brands
 * that are not live blanked (see publicSiteData in site-contract.mjs).
 *
 *   node scripts/write-public-json.mjs <input.json> <output.json>
 *
 * Used by the admin repo's publish workflow and by this repo's deploy.
 */
import { readFileSync, writeFileSync } from 'node:fs';
import { checkSiteData, publicSiteData } from './site-contract.mjs';

const [input, output] = process.argv.slice(2);
if (!input || !output) {
  console.error('Usage: node scripts/write-public-json.mjs <input.json> <output.json>');
  process.exit(1);
}

const data = JSON.parse(readFileSync(input, 'utf8'));
const problems = checkSiteData(data);
if (problems.length) {
  console.error(`✗ ${input} has ${problems.length} problem(s):`);
  problems.forEach((p) => console.error(`  - ${p}`));
  process.exit(1);
}
writeFileSync(output, JSON.stringify(publicSiteData(data), null, 2) + '\n');
console.log(`✓ Wrote public content to ${output}`);
