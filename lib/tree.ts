/**
 * Shape of the site: one tree of nodes. Every node with `kids` becomes a
 * branch view; every node with `body` becomes a page; `href` nodes are plain
 * outbound links (used under "work with me").
 */
export interface Photo {
  /** path under /public, e.g. '/photos/hackops.jpg'; '' shows a placeholder print */
  src: string;
  w: number;
  h: number;
  note: string;
}

/**
 * A page is a list of blocks:
 *   'text'            paragraph (markup: [[underline]], {text|url})
 *   { loud: 'HEY' }   a loud first line, like natochi's diary posts
 *   { ul: [...] }     · bullets
 *   { img: Photo }    a photo between paragraphs: silver print, real colour on hover
 *                     (skipped until it has a src)
 */
export type Block = string | { ul: string[] } | { loud: string } | { img: Photo };

export interface SiteNode {
  /** url segment, '' for the root */
  slug: string;
  name: string;
  /** small second line under the label on a branch */
  sub?: string;
  /** dim line at the top of a page */
  meta?: string;
  /** show the "hi, visitor." line */
  hi?: boolean;
  /** show the taped photo prints (PHOTOS in content/site.ts) */
  photos?: boolean;
  body?: Block[];
  links?: [label: string, url: string][];
  kids?: SiteNode[];
  /** outbound link instead of a page */
  href?: string;
}

export interface SynthTrack {
  title: string;
  artist: string;
  synth: { beat: number; cut: number; chords: number[][] };
  link?: string;
}
export interface AudioTrack {
  title: string;
  artist: string;
  src: string;
  link?: string;
}
/** a Spotify track/album/playlist link, played through Spotify's own embed */
export interface SpotifyTrack {
  title: string;
  artist: string;
  spotify: string;
}
export type Track = SynthTrack | AudioTrack | SpotifyTrack;

export interface Indexed {
  byPath: Map<string, SiteNode>;
  pathOf: Map<SiteNode, string>;
  parentOf: Map<SiteNode, SiteNode>;
}

export function indexTree(root: SiteNode): Indexed {
  const byPath = new Map<string, SiteNode>();
  const pathOf = new Map<SiteNode, string>();
  const parentOf = new Map<SiteNode, SiteNode>();
  const walk = (n: SiteNode, base: string, parent?: SiteNode) => {
    const path = n.slug ? `${base === '/' ? '' : base}/${n.slug}` : '/';
    if (!n.href) {
      byPath.set(path, n);
      pathOf.set(n, path);
    }
    if (parent) parentOf.set(n, parent);
    n.kids?.forEach((k) => walk(k, path, n));
  };
  walk(root, '/');
  return { byPath, pathOf, parentOf };
}

/** strips [[mark]] and {text|url} markup to plain text */
export const plain = (s: string) => s.replace(/\[\[(.+?)\]\]/g, '$1').replace(/\{(.+?)\|(.+?)\}/g, '$1');

export function describe(n: SiteNode): string {
  const first = n.body?.find((b): b is string => typeof b === 'string');
  if (first) return plain(first);
  if (n.kids) return n.kids.map((k) => k.name).join(' · ');
  return n.meta ?? '';
}
