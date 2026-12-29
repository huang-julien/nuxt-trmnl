// Docus leaves the base URL out of `og:url`
export default defineNuxtPlugin(() => {
  const route = useRoute()
  const site = useSiteConfig()
  const { baseURL } = useRuntimeConfig().app

  useHead({
    meta: [
      {
        property: 'og:url',
        content: () => site.url && `${site.url}${baseURL}${route.path.slice(1)}`,
        tagPriority: 'high',
      },
    ],
  })
})
