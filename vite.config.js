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
      name: 'splash-first',
      apply: 'build',
      transformIndexHtml(html) {
        // Vite moves the entry and stylesheet into <head>. Put them after the
        // splash before singlefile expands them into the entire offline game.
        const bundles = []
        const shell = html.replace(/<script type="module"[^>]* src="[^"]+"><\/script>|<link rel="stylesheet"[^>]*>/g, (tag) => {
          bundles.push(tag)
          return ''
        })
        return shell.replace('</body>', () => bundles.join('\n') + '\n</body>')
      },
    },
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
