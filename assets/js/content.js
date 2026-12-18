/**
 * Loads data/site.json and writes its text into the page.
 *
 * Every panel in index.html starts empty. This file fills them, so all words
 * on the site can be changed from the admin panel without touching code.
 */
import { escapeHtml as esc, inlineMarkdown as md, fillTemplate, safeUrl } from './lib/helpers.js';

const DATA_URL = 'data/site.json';

export async function loadSiteData() {
  const response = await fetch(DATA_URL, { cache: 'no-cache' });
  if (!response.ok) throw new Error(`Could not load ${DATA_URL} (HTTP ${response.status})`);
  return response.json();
}

// ---------------------------------------------------------------------------
// Small HTML pieces. Each returns '' when the text is empty, so optional
// fields in the JSON simply disappear.
// ---------------------------------------------------------------------------

const kicker = (text) => (text ? `<span class="k">${esc(text)}</span>` : '');
const paragraph = (text) => (text ? `<p>${md(text)}</p>` : '');
const quote = (text) => (text ? `<p class="hq">“${md(text)}”</p>` : '');
const cite = (text) => (text ? `<cite>${esc(text)}</cite>` : '');

// ---------------------------------------------------------------------------
// One function per panel, in story order.
// ---------------------------------------------------------------------------

function heroPanel(hero) {
  const hint = hero.scrollHint ? `<span class="hint"><i></i>${esc(hero.scrollHint)}</span>` : '';
  return `
    ${kicker(hero.kicker)}
    <h1>${md(hero.title)}</h1>
    ${paragraph(hero.lede)}
    ${hint}`;
}

function namePanel(name) {
  return `
    ${kicker(name.kicker)}
    <h2>${md(name.title)}</h2>
    ${paragraph(name.body)}
    ${quote(name.quote)}
    ${cite(name.source)}`;
}

function intentionPanel(intention) {
  return `
    <h2>${md(intention.title)}</h2>
    ${quote(intention.quote)}
    ${cite(intention.source)}`;
}

function visionPanel(vision) {
  // #v1 and #v2 are faded in one by one by the scroll timeline.
  return `
    ${kicker(vision.kicker)}
    <h2>${md(vision.title)}</h2>
    ${paragraph(vision.statement)}
    <ul class="dual">
      <li id="v1"><i class="h"></i><div><strong>${esc(vision.outward.title)}</strong><span>${md(vision.outward.body)}</span></div></li>
      <li id="v2"><i class="v"></i><div><strong>${esc(vision.upward.title)}</strong><span>${md(vision.upward.body)}</span></div></li>
    </ul>`;
}

function missionPanel(mission) {
  // The sprout has exactly three leaves, so only three questions are shown.
  const questions = mission.questions
    .slice(0, 3)
    .map((q, i) => `<li><b>${i + 1}</b><div><strong>${esc(q.title)}</strong><span>${md(q.body)}</span></div></li>`)
    .join('');
  return `
    ${kicker(mission.kicker)}
    <h2>${md(mission.title)}</h2>
    ${paragraph(mission.body)}
    <ol class="qs">${questions}</ol>`;
}

function valuesPanel(values, shownValues) {
  // In 3D the values stand beside the arches. This list is shown only when
  // there is no 3D (class .nogl on <html>), so the values are never missing.
  const list = shownValues
    .map(
      (v) =>
        `<li><b>${esc(v.name)}</b> <i>${esc(v.meaning)}</i>${v.description ? `<span>${esc(v.description)}</span>` : ''}</li>`,
    )
    .join('');
  return `
    ${kicker(values.kicker)}
    <h2>${md(fillTemplate(values.title, shownValues.length))}</h2>
    ${paragraph(values.subtitle)}
    <ul class="vlist">${list}</ul>`;
}

/** One pill per brand: a link when the brand is live with a URL, otherwise "Coming soon". */
function brandButton(brand) {
  const url = brand.link;
  const color = esc(brand.color);
  if (url) {
    return `<a class="bl mag" href="${esc(url)}" target="_blank" rel="noopener" style="--c:${color}"><i></i>${esc(brand.name)}<span>Visit</span></a>`;
  }
  return `<span class="bl soon" style="--c:${color}"><i></i>${esc(brand.name)}<span>Coming soon</span></span>`;
}

function brandsPanel(brandsSection, brands, closing = {}) {
  const count = brands.length;
  const names = brands.map((b) => b.name);
  const body = brandsSection.body ? fillTemplate(brandsSection.body, count, names) : '';
  const secondaryUrl = safeUrl(closing.secondaryUrl);
  const secondary =
    closing.secondaryLabel && secondaryUrl
      ? `<a class="sec mag" href="${esc(secondaryUrl)}" target="_blank" rel="noopener">${esc(closing.secondaryLabel)}</a>`
      : '';
  return `
    ${kicker(brandsSection.kicker)}
    <h2>${md(fillTemplate(brandsSection.title, count, names))}</h2>
    ${paragraph(body)}
    <div class="blinks">${brands.map(brandButton).join('')}</div>
    <div>
      <a href="#" id="replay" class="mag">${esc(closing.primaryLabel || 'Replay from the start')}</a>
      ${secondary}
    </div>`;
}

/**
 * Fills every panel. `layout` comes from story/layout.js and already holds
 * the visible brands and the values that will be shown.
 */
export function renderPanels(data, layout) {
  document.title = data.site.title || 'Rifqen';
  const description = document.querySelector('meta[name="description"]');
  if (description) description.content = data.site.description || '';

  const fill = (id, html) => {
    document.getElementById(id).innerHTML = html;
  };
  fill('p-hero', heroPanel(data.hero));
  fill('p-name', namePanel(data.name));
  fill('p-seed', intentionPanel(data.intention));
  fill('p-vision', visionPanel(data.vision));
  fill('p-qs', missionPanel(data.mission));
  fill('p-values', valuesPanel(data.values, layout.values));
  fill('p-end', brandsPanel(data.brands, layout.brands, data.closing));
}

/**
 * Wraps every word of the panel headings in <span class="w"><span>word</span></span>
 * so the timeline can slide the words up one by one.
 */
export function splitHeadingsIntoWords() {
  const wrapWords = (node) => {
    for (const child of [...node.childNodes]) {
      if (child.nodeType !== Node.TEXT_NODE) {
        wrapWords(child); // keeps <b> and <em> intact
        continue;
      }
      const fragment = document.createDocumentFragment();
      for (const part of child.textContent.split(/(\s+)/)) {
        if (!part) continue;
        if (/^\s+$/.test(part)) {
          fragment.appendChild(document.createTextNode(' '));
          continue;
        }
        const outer = document.createElement('span');
        outer.className = 'w';
        const inner = document.createElement('span');
        inner.textContent = part;
        outer.appendChild(inner);
        fragment.appendChild(outer);
      }
      child.replaceWith(fragment);
    }
  };
  document.querySelectorAll('.panel h1, .panel h2').forEach(wrapWords);
}
