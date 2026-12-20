import fs from 'node:fs';
import path from 'node:path';

const files = [
  ['nodes/FormHaven/formhaven.svg', 'dist/nodes/FormHaven/formhaven.svg'],
  ['nodes/FormHaven/formhaven.dark.svg', 'dist/nodes/FormHaven/formhaven.dark.svg'],
  ['nodes/FormHaven/formhaven.svg', 'dist/credentials/formhaven.svg'],
  ['nodes/FormHaven/formhaven.dark.svg', 'dist/credentials/formhaven.dark.svg'],
];

for (const [srcRel, dstRel] of files) {
  const src = path.resolve(srcRel);
  const dst = path.resolve(dstRel);
  fs.mkdirSync(path.dirname(dst), { recursive: true });
  fs.copyFileSync(src, dst);
}
