import type { DocNode, MockupDoc } from '../store/types';
import type { TemplateDef } from '../templates/types';
import type { KitId, KitSample } from './types';

/**
 * A sample mockup made from a kit's own templates, one page each, with fixed ids so the committed
 * file matches the code. `link` makes the first component with that id on page one go to page two.
 */
export function templateSample(opts: {
  kitId: KitId;
  kitVersion: string;
  id: string;
  name: string;
  description: string;
  templates: TemplateDef[];
  link?: string;
}): KitSample {
  return {
    id: opts.id,
    name: opts.name,
    description: opts.description,
    build: (): MockupDoc => {
      let n = 0;
      const nodes: Record<string, DocNode> = {};
      const frames = opts.templates.map((t, i) => {
        const built = t.build((prefix) => `${prefix}_${opts.id}_${++n}`);
        Object.assign(nodes, built.nodes);
        return {
          id: `f_${opts.id}_${i + 1}`,
          name: t.name,
          kitId: opts.kitId,
          device: t.device,
          width: t.width,
          x: 0,
          y: 0,
          root: built.root,
          ...(built.settings ? { settings: built.settings } : {}),
        };
      });
      let x = 0;
      for (const f of frames) {
        f.x = x;
        x += f.width + 80;
      }
      if (opts.link && frames[1]) {
        const link = Object.values(nodes).find(
          (node) => node.componentId === opts.link && frames[0]!.root.some(() => true),
        );
        if (link) link.props = { ...link.props, goto: frames[1].id };
      }
      return {
        version: 7,
        id: `doc_sample_${opts.id}`,
        name: opts.name,
        defaultKitId: opts.kitId,
        kitVersions: { [opts.kitId]: opts.kitVersion },
        kitSettings: {},
        view: { x: 80, y: 80, zoom: 0.3 },
        frames,
        nodes,
        images: {},
      };
    },
  };
}
