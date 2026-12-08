import { getCollection, type CollectionEntry } from 'astro:content';

export type Post = CollectionEntry<'posts'>;

/** Published posts (plus drafts while running `npm run dev`), newest first. */
export async function getPosts(): Promise<Post[]> {
  const all = await getCollection('posts', ({ data }) => import.meta.env.DEV || !data.draft);
  // Newest date first; posts sharing a date are listed alphabetically by slug.
  return all.sort(
    (a, b) => b.data.date.getTime() - a.data.date.getTime() || a.id.localeCompare(b.id),
  );
}

/** Order used for the Older / Newer links at the bottom of each post. */
export function navOrder(posts: Post[]): Post[] {
  return [...posts].sort(
    (a, b) => b.data.date.getTime() - a.data.date.getTime() || b.id.localeCompare(a.id),
  );
}

const fmt = (d: Date, opts: Intl.DateTimeFormatOptions) =>
  d.toLocaleDateString('en-US', { timeZone: 'UTC', ...opts });

export const longDate = (d: Date) => fmt(d, { year: 'numeric', month: 'long', day: 'numeric' });
export const shortDate = (d: Date) => fmt(d, { month: 'short', day: 'numeric' });
export const shortDateYear = (d: Date) => fmt(d, { year: 'numeric', month: 'short', day: 'numeric' });

const STOP = new Set(('about after again also always because been before being could didnt doesnt every first going great really right still thats there their these thing things think those though through until where which while would years year today something someone people little never other because every might should without myself make made felt feel back time just even much many more most some them they then than this that with have from what when your into over were will only also very like well dont cant im ive youre know want need life work').split(' '));

/** Topical words in a post: title and description count double. */
function words(p: Post): Map<string, number> {
  const m = new Map<string, number>();
  const add = (text: string, weight: number) => {
    for (const w of text.toLowerCase().replace(/[’']/g, '').split(/[^a-z0-9]+/)) {
      if (w.length < 5 || STOP.has(w)) continue;
      m.set(w, (m.get(w) ?? 0) + weight);
    }
  };
  add(p.body ?? '', 1);
  add(`${p.data.title} ${p.data.description}`, 3);
  return m;
}

function similarity(a: Map<string, number>, b: Map<string, number>): number {
  let dot = 0, na = 0, nb = 0;
  for (const [w, v] of a) { na += v * v; const u = b.get(w); if (u) dot += v * u; }
  for (const v of b.values()) nb += v * v;
  return na && nb ? dot / Math.sqrt(na * nb) : 0;
}

/**
 * Up to three posts to suggest at the end of a post. Uses the post's own `related` list first,
 * then the most similar posts by wording, with a boost for the same category.
 */
export function relatedPosts(post: Post, all: Post[], count = 3): Post[] {
  const byId = new Map(all.map((p) => [p.id, p]));
  const picked: Post[] = (post.data.related ?? []).map((id) => byId.get(id)).filter((p): p is Post => !!p && p.id !== post.id);
  const mine = words(post);
  const rest = all
    .filter((p) => p.id !== post.id && !picked.includes(p))
    .map((p) => ({ p, score: similarity(mine, words(p)) + (p.data.category === post.data.category ? 0.08 : 0) }))
    .sort((a, b) => b.score - a.score || b.p.data.date.getTime() - a.p.data.date.getTime())
    .map(({ p }) => p);
  return [...picked, ...rest].slice(0, count);
}
