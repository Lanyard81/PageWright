import { DEFAULT_KIT_ID, KITS, getKit } from '../kits';
import type { KitId } from '../kits/types';
import { newId } from '../lib/ids';
import { cloneSubtrees } from '../layout/tree';
import type { SavedTemplate } from '../store/types';
import type { InstantiatedTemplate, MakeId, TemplateDef } from './types';

export type { InstantiatedTemplate, TemplateDef };

/** Every official template, across kits. Ids are unique across kits. */
export const OFFICIAL_TEMPLATES: TemplateDef[] = KITS.flatMap((k) => k.templates);

/** Official template groups of a kit, in the order they appear. */
export const templateGroups = (kitId: KitId = DEFAULT_KIT_ID): readonly string[] =>
  getKit(kitId).templateGroups;

export const getOfficialTemplate = (id: string): TemplateDef | undefined =>
  OFFICIAL_TEMPLATES.find((t) => t.id === id);

/** An official template with fresh ids, ready to put in a document. */
export function instantiateOfficial(
  def: TemplateDef,
  makeId: MakeId = newId,
): InstantiatedTemplate {
  const { root, nodes, settings } = def.build(makeId);
  return {
    name: def.name,
    device: def.device,
    width: def.width,
    kitId: def.kitId,
    root,
    nodes,
    images: {},
    ...(settings ? { settings } : {}),
  };
}

/** One of the user's saved templates, copied with fresh ids so it can be used many times. */
export function instantiateSaved(t: SavedTemplate, makeId: MakeId = newId): InstantiatedTemplate {
  const copy = cloneSubtrees(t.nodes, t.root, makeId);
  return {
    name: t.name,
    device: t.device,
    width: t.width,
    kitId: t.kitId ?? DEFAULT_KIT_ID,
    root: copy.roots,
    nodes: copy.nodes,
    images: t.images,
    ...(t.settings ? { settings: t.settings } : {}),
  };
}

const TEMPLATE_SYNONYMS: Record<string, string[]> = {
  login: ['sign', 'in'],
  signin: ['sign', 'in'],
  logon: ['sign', 'in'],
  register: ['sign', 'up'],
  signup: ['sign', 'up'],
  map: ['maps'],
  home: ['homepage'],
  landing: ['landing'],
};

const words = (text: string) =>
  text
    .toLowerCase()
    .split(/[^a-z0-9]+/)
    .filter(Boolean);
const stemWord = (w: string) => (w.length > 3 ? w.replace(/(es|s)$/, '') : w);

/** Official templates that answer a typed word ("login" finds Sign in, "map" finds the Maps templates), across kits. */
export function searchTemplates(query: string, limit = 6): TemplateDef[] {
  const terms = words(query).flatMap((t) => TEMPLATE_SYNONYMS[t] ?? [t]);
  if (terms.length === 0) return [];
  const want = [...new Set(terms.map(stemWord))];
  return OFFICIAL_TEMPLATES.filter((t) => {
    const have = new Set(words(`${t.name} ${t.group} ${t.description}`).map(stemWord));
    return want.every(
      (w) => have.has(w) || [...have].some((h) => h.startsWith(w) && w.length >= 3),
    );
  }).slice(0, limit);
}
