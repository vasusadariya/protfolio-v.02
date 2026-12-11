import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import { TREE } from '@/content/site';
import { describe, indexTree } from '@/lib/tree';

/**
 * Every node of the tree gets a real, statically generated URL
 * (/, /projects, /projects/jobradar, …). The page itself renders nothing:
 * the persistent <Shell/> in the root layout reads the pathname and grows
 * the matching scene. This file only provides routing + metadata.
 */
const idx = indexTree(TREE);

/** only the paths in the tree exist; everything else is a real 404 */
export const dynamicParams = false;
type Props = { params: Promise<{ slug?: string[] }> };
const toPath = (slug?: string[]) => (slug?.length ? '/' + slug.join('/') : '/');

export function generateStaticParams() {
  return [...idx.byPath.keys()].map((p) => ({ slug: p === '/' ? [] : p.slice(1).split('/') }));
}

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const node = idx.byPath.get(toPath((await params).slug));
  if (!node || node === TREE) return {};
  return { title: node.name, description: describe(node) };
}

export default async function Page({ params }: Props) {
  if (!idx.byPath.has(toPath((await params).slug))) notFound();
  return null;
}
