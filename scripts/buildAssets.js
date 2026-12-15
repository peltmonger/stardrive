import { getWorkerAssetsDir } from '@cloudflare/build-output-utils';
import { existsSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = fileURLToPath(new URL('../', import.meta.url));

// Static projects that remove the Cloudflare adapter still build into dist/.
export const buildAssetsDir = existsSync(join(root, 'cloudflare.config.ts')) ? getWorkerAssetsDir(root) : join(root, 'dist');
