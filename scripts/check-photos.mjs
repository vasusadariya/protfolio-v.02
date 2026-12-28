// Runs before every build. These files are pictures of Bhavya, whose design this is: fine while working
// on the site, but it can't go online with his face next to someone else's name.
// Replace a file with your own under the same name and it passes.
import { createHash } from 'node:crypto';
import { existsSync, readFileSync } from 'node:fs';

const HIS = {
  'public/me/portrait-wide.webp': '38a477c60893d8fb7d7d9fe38dbfbca06069e597c14f20abb556f64d81c6d30d',
  'public/me/about.webp': '4c9d868948839ede73cf3526b235af5b5431eba31f5f83915d418960f97a1517',
  'public/me/about-ink.webp': '00da20ffc94a802820d474c702562c6cc7cd4acf9609db60da16facbe7938ac5',
  'public/me/sketch.webp': '836beeb0902cba0009fa349e8668dad8478100560cd5caeaa8aeeb87f8d1df97',
  'public/me/me.glb': '580eb9413b3fc93cf6c880aa24ef331efcbdbfc8a06e4a012c49562b7a00648a',
};

const left = Object.entries(HIS).filter(([f, h]) => existsSync(f) && createHash('sha256').update(readFileSync(f)).digest('hex') === h);
if (left.length) {
  console.error(`\nNot ready to go online: these are still Bhavya's pictures.\n\n${left.map(([f]) => `  ${f}`).join('\n')}\n\nPut your own there under the same names, then build again. "npm run dev" works meanwhile.\n`);
  process.exit(1);
}
