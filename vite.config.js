import { readFileSync } from 'node:fs'
import { defineConfig } from 'vite'
import { viteSingleFile } from 'vite-plugin-singlefile'

const notices = readFileSync(new URL('./audio/CREDITS.txt', import.meta.url), 'utf8') + '\n' + [
  'three',
  '@fontsource/barlow-condensed',
  '@fontsource/bodoni-moda',
  '@dimforge/rapier3d-compat',
]
  .map(
    (name) =>
      name + '\n' + readFileSync(new URL('./node_modules/' + name + '/LICENSE', import.meta.url), 'utf8'),
  )
  .join('\n\n')

// Keep the production export portable, including open-source notices.
export default defineConfig({
  plugins: [
    viteSingleFile(),
    {
      name: 'licenses',
      transformIndexHtml(html) {
        return html.replace(
          '</body>',
          '<script type="text/plain" id="licenses">' + notices + '</script></body>',
        )
      },
    },
  ],
  build: { target: 'es2022', assetsInlineLimit: 2_000_000 },
})
