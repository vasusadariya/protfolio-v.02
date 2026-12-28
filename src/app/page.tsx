import { SOCIALS, nameOf } from '@/features/home/content';
import { iconsOf } from '@/features/home/icons';
import { getContent } from '@/features/home/store';
import About from '@/features/home/ui/jsx/About';
import Experience from '@/features/home/ui/jsx/Experience';
import Footer from '@/features/home/ui/jsx/Footer';
import HeroFluid from '@/features/home/ui/jsx/HeroFluid';
import Loader from '@/features/home/ui/jsx/Loader';
import Skills from '@/features/home/ui/jsx/Skills';
import SmoothScroll from '@/features/home/ui/jsx/SmoothScroll';
import Socials from '@/features/home/ui/jsx/Socials';
import Work from '@/features/home/ui/jsx/Work';

/** The ones the contact scene draws itself need no logo sent along. */
const DRAWN = new Set(SOCIALS.map((s) => s.name));
const newIcons = (names: string[]) => iconsOf(names.filter((n) => !DRAWN.has(n)));

export default async function Home() {
  const { words, projects, skills, experience, reels, socials } = await getContent();
  const name = nameOf(words);
  return (
    <main>
      <SmoothScroll />
      <Loader name={name} />
      <HeroFluid words={words} />
      <Work title={words.work} projects={projects} />
      <Skills title={words.skills} skills={skills} icons={newIcons(skills.flatMap((g) => g.items))} />
      <About words={words} />
      <Experience words={words} stops={experience} reels={reels} />
      <Socials title={words.contact} socials={socials} icons={newIcons(socials.map((s) => s.name))} />
      <Footer words={words} />
    </main>
  );
}
