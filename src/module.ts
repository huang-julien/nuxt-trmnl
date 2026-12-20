import { existsSync, readdirSync } from 'node:fs'
import { addServerHandler, addServerImports, addServerTemplate, createResolver, defineNuxtModule } from '@nuxt/kit'
import { setupScreenCompiler } from './build'

export interface ModuleOptions {
  /**
   * Directory scanned for screens, relative to the project root.
   * Screens are compiled into the server bundle only.
   * @default 'screens'
   */
  dir: string
}

const normalize = (path: string) => path.replace(/\\/g, '/')

export default defineNuxtModule<ModuleOptions>({
  meta: {
    name: 'nuxt-trmnl',
    configKey: 'trmnl',
  },
  defaults: {
    dir: 'screens',
  },
  setup(options, nuxt) {
    const resolver = createResolver(import.meta.url)
    const dir = normalize(resolver.resolve(nuxt.options.rootDir, options.dir))

    const scanScreens = () => existsSync(dir)
      ? readdirSync(dir).filter(file => file.endsWith('.vue'))
      : []

    // Screen name -> lazy import of the compiled SFC. Lives in the server bundle only.
    // TODO: regenerate when a screen file is added or removed in dev.
    addServerTemplate({
      filename: '#trmnl/screens',
      getContents: () => [
        'export const screens = {',
        ...scanScreens().map(file => `  ${JSON.stringify(file.slice(0, -4))}: () => import(${JSON.stringify(`${dir}/${file}`)}),`),
        '}',
      ].join('\n'),
    })

    setupScreenCompiler(nuxt, {
      cssRegistry: normalize(resolver.resolve('./runtime/server/css')),
    })

    // Explicit import path, for servers without auto-imports (the Nuxt 5 default).
    nuxt.options.alias['#trmnl'] = resolver.resolve('./runtime/server/render')

    addServerImports([
      { name: 'renderTrmnlScreen', from: resolver.resolve('./runtime/server/render') },
    ])

    // By-name preview exists in dev only: screens are private in production.
    if (nuxt.options.dev) {
      addServerHandler({
        route: '/__trmnl__/:name',
        handler: resolver.resolve('./runtime/server/preview'),
      })
    }

    nuxt.options.watch.push(dir)
  },
})
