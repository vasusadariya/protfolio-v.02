import 'server-only';
import * as brands from 'simple-icons';

export type Icon = { path: string; hex: string };

/** "Vue.js", "vue js" and "Vue" are the same brand. */
const key = (s: string) => s.toLowerCase().replace(/\+/g, 'plus').replace(/#/g, 'sharp').replace(/[^a-z0-9]/g, '').replace(/(?<=..)js$/, '');

let all: Map<string, Icon> | undefined;

/** The brand marks (Simple Icons, CC0) of those names that have one, so the visitor gets only these and not all 3,400. */
export function iconsOf(names: string[]): Record<string, Icon> {
  all ??= new Map(Object.values(brands).map(({ title, path, hex }) => [key(title), { path, hex }]));
  return Object.fromEntries(names.flatMap((n) => (all!.has(key(n)) ? [[n, all!.get(key(n))!]] : [])));
}
