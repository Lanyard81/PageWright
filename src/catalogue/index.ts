import { DEFAULT_KIT_ID, KITS, getKit } from '../kits';
import type { KitId } from '../kits/types';
import type { Catalogue, CatalogueComponent, CatalogueVariant, Category } from './types';

export type { Category, CatalogueComponent, CatalogueVariant };

/** The catalogue of one kit (NSW when no kit is given). */
export const getCatalogue = (kitId: KitId = DEFAULT_KIT_ID): Catalogue => getKit(kitId).catalogue;

/** The default (NSW) kit's catalogue, kept for callers that only deal with it. */
export const catalogue: Catalogue = getCatalogue();

// Component ids are unique across kits (the SharePoint kit prefixes its own), so a node's
// `componentId` is enough to find it whichever frame it is in.
const byId = new Map(KITS.flatMap((k) => k.catalogue.components.map((c) => [c.id, c] as const)));

export const getComponent = (id: string): CatalogueComponent | undefined => byId.get(id);

/** The kit a component belongs to, if it exists. */
export const kitOfComponent = (id: string): KitId | undefined =>
  KITS.find((k) => k.catalogue.components.some((c) => c.id === id))?.id;

export function getVariant(componentId: string, variantId?: string): CatalogueVariant | undefined {
  const c = byId.get(componentId);
  if (!c) return undefined;
  return c.variants.find((v) => v.id === (variantId ?? c.defaultVariant)) ?? c.variants[0];
}

/** True only if the component has exactly this variant (getVariant falls back to the default). */
export const hasVariant = (componentId: string, variantId: string): boolean =>
  !!byId.get(componentId)?.variants.some((v) => v.id === variantId);

export interface SearchResult {
  component: CatalogueComponent;
  variants: CatalogueVariant[];
}

/** Plain words people use for things the catalogue names differently. */
const SYNONYMS: Record<string, string[]> = {
  expandable: ['accordion'],
  expanding: ['accordion'],
  collapsible: ['accordion'],
  toggle: ['accordion', 'switch'],
  rows: ['accordion', 'table', 'list'],
  dropdown: ['select', 'menu'],
  popup: ['dialog', 'modal'],
  banner: ['hero', 'callout', 'notification'],
  alert: ['callout', 'notification'],
  tabs: ['tab'],
  steps: ['progress', 'stepper'],
  breadcrumbs: ['breadcrumb'],
  footer: ['footer'],
  nav: ['navigation', 'menu'],
  picture: ['image', 'media'],
  photo: ['image', 'media'],
  form: ['input', 'field'],
  textbox: ['input', 'text field'],
  checkbox: ['checkbox', 'check'],
  faq: ['accordion'],
  tile: ['card'],
};

const tokens = (text: string) =>
  text
    .toLowerCase()
    .split(/[^a-z0-9]+/)
    .filter(Boolean);

/** The ways a typed word can match: itself, a simple stem ("expandable" → "expand"), and any synonyms. */
function alternatives(term: string): string[] {
  const out = [term];
  const stem = term.replace(/(able|ible|ing|ed|es|s)$/, '');
  if (stem.length >= 3 && stem !== term) out.push(stem);
  return out;
}

const stem = (w: string) => {
  const t = w.replace(/(able|ible|ing|ed|es|s)$/, '');
  return t.length >= 3 ? t : w;
};

/** Points for a word: a whole-word or start-of-word match counts, a match in the middle of a word does not. */
function wordScore(words: string[], term: string, exact: number, prefix: number): number {
  const alts = alternatives(term).map(stem);
  if (words.some((w) => w === term || alts.includes(stem(w)))) return exact;
  return words.some((w) => w.startsWith(term)) ? prefix : 0;
}

/**
 * How well a component answers a query, or 0 if it doesn't. A name match beats a keyword match, which
 * beats a plain-word synonym, which beats the category and variant names, so "heading" lists Heading
 * before Masthead (whose description merely mentions headings).
 */
function scoreComponent(
  component: CatalogueComponent,
  terms: string[],
  variantText: string,
): number {
  const name = tokens(component.name);
  const id = tokens(component.id);
  const keywords = component.keywords.flatMap(tokens);
  const rest = [...tokens(component.category), ...tokens(variantText)];
  let total = 0;
  for (const term of terms) {
    let best = Math.max(
      wordScore(name, term, 100, 80),
      wordScore(id, term, 90, 70),
      wordScore(keywords, term, 60, 45),
    );
    if (
      !best &&
      (SYNONYMS[term] ?? []).some(
        (syn) => name.includes(syn) || id.includes(syn) || keywords.includes(syn),
      )
    )
      best = 40;
    if (!best) best = wordScore(rest, term, 20, 12);
    if (!best) return 0;
    total += best;
  }
  // Of equal matches the shorter name is the plainer thing (Button before Close button).
  return total - name.length * 0.5;
}

/** Instant filter over names, keywords, categories and variant labels, best matches first. Empty query lists everything. */
export function searchCatalogue(
  query: string,
  category: Category | 'All' = 'All',
  kitId: KitId = DEFAULT_KIT_ID,
): SearchResult[] {
  const terms = tokens(query);
  const scored: { result: SearchResult; score: number; order: number }[] = [];
  getCatalogue(kitId).components.forEach((component, order) => {
    if (category !== 'All' && component.category !== category) return;
    if (terms.length === 0) {
      scored.push({ result: { component, variants: component.variants }, score: 0, order });
      return;
    }
    const whole = scoreComponent(component, terms, '');
    if (whole > 0) {
      scored.push({ result: { component, variants: component.variants }, score: whole, order });
      return;
    }
    // Not matched by the component itself: look for variants (e.g. "danger" finds Button: Danger).
    const matching = component.variants.filter(
      (v) => scoreComponent(component, terms, v.label) > 0,
    );
    if (matching.length > 0)
      scored.push({
        result: { component, variants: matching },
        score: scoreComponent(component, terms, matching[0]!.label),
        order,
      });
  });
  return scored.sort((a, b) => b.score - a.score || a.order - b.order).map((x) => x.result);
}
