/** Resolves a file in /public against the deploy base, so the app works at / locally and at /<repo>/ on GitHub Pages. */
export const asset = (path: string) => `${import.meta.env.BASE_URL}${path.replace(/^\//, '')}`

export const MASK_BLOT = asset('/assets/img/mask_blot.png')
export const PORTRAIT = { L: asset('/assets/pfp/L.svg'), N: asset('/assets/pfp/N.svg') } as const
