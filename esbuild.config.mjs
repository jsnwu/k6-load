import * as esbuild from 'esbuild';

await esbuild.build({
  entryPoints: {
    slicedice: 'src/targets/slicedice/api/index.ts',
    'slicedice-browser': 'src/targets/slicedice/browser/index.ts',
    'slicedice-browser-small-load': 'src/targets/slicedice/browser/scenarios/small-load.ts',
    starwars: 'src/targets/starwars/index.ts',
  },
  bundle: true,
  outdir: 'dist',
  platform: 'neutral',
  format: 'esm',
  target: 'esnext',
  logLevel: 'info',
  external: ['k6', 'k6/*'],
});
