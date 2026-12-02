import { defineConfig } from 'tsdown'

export default defineConfig({
  entry: {
    index: 'src/index.ts',
  },
  format: ['esm'],
  dts: true,
  clean: true,
  sourcemap: false,
  target: 'es2020',
  outExtensions: () => ({
    js: '.js',
    dts: '.d.ts',
  }),
})