import fs from 'node:fs';
import path from 'node:path';

const src = path.resolve('nodes/FormHaven/formhaven.svg');
const dst = path.resolve('dist/nodes/FormHaven/formhaven.svg');
fs.mkdirSync(path.dirname(dst), { recursive: true });
fs.copyFileSync(src, dst);
