import 'server-only';
import dns from 'node:dns/promises'; // the one the driver asks, with servers of its own
import { MongoClient } from 'mongodb';
import { cacheLife, cacheTag } from 'next/cache';
import { EXPERIENCE, PROJECTS, REELS, SKILLS, SOCIALS, WORDS, type Content } from './content';

/** What the admin page edits, kept as one document so a save is all or nothing. */
const TAG = 'content';
const ID = 'home';
const START: Content = { words: WORDS, projects: PROJECTS, skills: SKILLS, experience: EXPERIENCE, reels: REELS, socials: SOCIALS };

// one connection for the whole server, kept across hot reloads
const held = globalThis as { mongo?: MongoClient };

function collection() {
  const uri = process.env.MONGODB_URI;
  if (!uri) throw new Error('MONGODB_URI is not set');
  // Windows with an odd DNS setting (a server of 0.0.0.0) now and then leaves Node asking this very PC,
  // which refuses the lookup a mongodb+srv address needs
  if (process.platform === 'win32' && dns.getServers().join() === '127.0.0.1') dns.setServers(['1.1.1.1', '8.8.8.8']);
  held.mongo ??= new MongoClient(uri, { serverSelectionTimeoutMS: 8000 });
  return held.mongo.db('portfolio').collection<Content & { _id: string }>('content');
}

/** Straight from the database; what content.ts says until the first save. */
export async function readContent(): Promise<Content> {
  const doc = await collection().findOne({ _id: ID }, { projection: { _id: 0 } });
  // saved before something new could be edited: the new part starts as it is in content.ts
  return { ...START, ...doc, words: { ...WORDS, ...doc?.words } };
}

export async function writeContent(content: Content) {
  await collection().updateOne({ _id: ID }, { $set: content }, { upsert: true });
}

/**
 * The same for the site, cached: good for 3 days, then read again for another 3, and so on. A save
 * in the admin drops it at once. If the database is down when it is due, the old copy stays up.
 */
export async function getContent(): Promise<Content> {
  'use cache';
  cacheTag(TAG);
  cacheLife({ revalidate: 60 * 60 * 24 * 3 });
  if (!process.env.MONGODB_URI) return START;
  return readContent();
}

export { TAG as CONTENT_TAG };
