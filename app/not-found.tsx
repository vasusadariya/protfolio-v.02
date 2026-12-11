import Link from 'next/link';

export default function NotFound() {
  return (
    <div className="lost">
      <p>this branch doesn&apos;t grow here.</p>
      <Link href="/">back to the tree ↩</Link>
    </div>
  );
}
