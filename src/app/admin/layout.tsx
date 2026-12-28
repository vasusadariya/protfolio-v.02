import type { Metadata } from 'next';
import { io } from 'next/cache';
import { Suspense } from 'react';
import { isAdmin } from '@/features/admin/auth';
import Editor from '@/features/admin/ui/jsx/Editor';
import Login from '@/features/admin/ui/jsx/Login';
import styles from '@/features/admin/ui/css/Admin.module.css';
import { readContent } from '@/features/home/store';
import '@/features/admin/ui/css/blend.css';

/** Nothing on the site links here, and search engines are told to leave it out. */
export const metadata: Metadata = { title: 'Admin', robots: { index: false, follow: false } };

async function Admin() {
  await io(); // only for a real request: signing in and the database both read the clock
  if (!(await isAdmin())) return <Login />;
  const content = await readContent().catch((e: Error) => e.message);
  return typeof content === 'string' ? <p role="alert">Could not read the database: {content}</p> : <Editor saved={content} />;
}

export default function AdminLayout({ children }: LayoutProps<'/admin'>) {
  return (
    <main className={styles.admin}>
      {children}
      <Suspense>
        <Admin />
      </Suspense>
    </main>
  );
}
