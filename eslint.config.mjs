import nextCoreWebVitals from 'eslint-config-next/core-web-vitals'
import nextTypescript from 'eslint-config-next/typescript'

/**
 * ESLint flat config.
 *
 * `next lint` was removed in Next.js 16, so `npm run lint` invokes the ESLint
 * CLI directly (`eslint .`) against this flat config.
 *
 * Deliberately a plain array export (no `defineConfig`/`globalIgnores` from
 * `eslint/config`): the ESLint release that introduced those helpers could not
 * be verified, so we avoid depending on it.
 */
const config = [
  ...nextCoreWebVitals,
  ...nextTypescript,
  {
    ignores: [
      '.next/**',
      'out/**',
      'build/**',
      'next-env.d.ts',
      'coverage/**',
      'graphify-out/**',
      // Real lot photos + vehicle folders (68 .jpg files). Not source code.
      'data-2026-12-08/**',
    ],
  },
]

export default config
