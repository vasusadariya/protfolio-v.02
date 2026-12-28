'use client';

import { useState, type CSSProperties } from 'react';
import type { Skill } from '../../content';
import type { Icon } from '../../icons';
import SkillsScene from './SkillsScene';
import styles from '../css/Skills.module.css';

/**
 * Me falling down a glass tube with my skills zigzagging past it. A pill at the bottom opens the
 * groups (frontend, backend, DevOps...), like their work filter; the scene deals the chosen one
 * in. The list is here for screen readers, since the canvas says nothing.
 */
export default function Skills({ title, skills, icons }: { title: string; skills: Skill[]; icons: Record<string, Icon> }) {
  const names = skills.flatMap((g) => g.items);
  const [all] = useState({ '--n': names.length } as CSSProperties); // the scene changes it with the group, as it deals the cards
  const [group, setGroup] = useState('All');
  const [open, setOpen] = useState(false);

  return (
    <section id="skills" className={styles.skills} style={all} aria-label="Skills">
      <div className={styles.stage}>
        <SkillsScene group={group} skills={skills} icons={icons} />
        <p className={styles.title}>{title}</p>
        <p className={styles.count}>({(skills.find((s) => s.group === group)?.items ?? names).length})</p>
        <nav className={styles.filters} aria-label="Filter skills">
          {open && (
            <div className={styles.panel}>
              <ul>
                {['All', ...skills.map((s) => s.group)].map((g) => (
                  <li key={g}>
                    <button
                      type="button"
                      aria-pressed={g === group}
                      onClick={() => {
                        setGroup(g);
                        setOpen(false);
                      }}
                    >
                      {g === 'All' ? 'All skills' : g}
                    </button>
                  </li>
                ))}
              </ul>
              <button type="button" className={styles.close} onClick={() => setOpen(false)}>
                Close
              </button>
            </div>
          )}
          <button type="button" className={styles.toggle} aria-expanded={open} onClick={() => setOpen((o) => !o)}>
            {group === 'All' ? 'All skills' : group}
            <i aria-hidden />
          </button>
        </nav>
        <ul className={styles.sr}>
          {names.map((s) => (
            <li key={s}>{s}</li>
          ))}
        </ul>
      </div>
    </section>
  );
}
