import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import { nameOf, slugOf } from '@/features/home/content';
import { getContent } from '@/features/home/store';
import ProjectPage from '@/features/home/ui/jsx/ProjectPage';

type Props = PageProps<'/work/[slug]'>;

/** The whole page is built ahead and its links fetch it ahead (prefetch), so it needs no placeholder. */
export const instant = false;

export async function generateStaticParams() {
  const { projects } = await getContent();
  return projects.map((p) => ({ slug: slugOf(p.name) }));
}

async function find({ params }: Props) {
  const { slug } = await params;
  const { projects, words } = await getContent();
  const i = projects.findIndex((p) => slugOf(p.name) === slug);
  if (i < 0) notFound();
  return { projects, i, owner: nameOf(words) };
}

export async function generateMetadata(props: Props): Promise<Metadata> {
  const { projects, i, owner } = await find(props);
  return { title: `${projects[i].name} | ${owner}`, description: projects[i].what };
}

export default async function Page(props: Props) {
  const { projects, i, owner } = await find(props);
  // the key makes the next project a new page, not an edit of this one, so everything plays again
  return <ProjectPage key={i} projects={projects} i={i} owner={owner} />;
}
