import { compute } from '@prisma/composer-prisma-cloud';
import node from '@prisma/composer/node';

// The build output (dist/) is a directory tree copied verbatim: the Python
// sources, static/templates assets, the launcher and the pip-installed
// python-libs directory. Packages stay external so the deploy stages the
// installed packages the launcher imports (the Composer runtime it boots
// under, plus undici/happy-dom for the extractor Node runners).
export default compute({
  name: 'proxy',
  deps: {},
  build: node({
    module: import.meta.url,
    dir: './dist',
    entry: 'launcher.mjs',
    dependencies: 'external',
  }),
});
