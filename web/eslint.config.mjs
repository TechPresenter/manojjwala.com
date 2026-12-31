import next from 'eslint-config-next/core-web-vitals'
import ts from 'eslint-config-next/typescript'

const config = [
  ...next, ...ts,
  { ignores: ['.next/**', 'node_modules/**', 'next-env.d.ts', 'public/**'] },
  // Images are pre-sized WebP files with their own srcset (see components/site/img.tsx).
  { rules: { '@next/next/no-img-element': 'off', '@typescript-eslint/no-unused-vars': ['warn', { argsIgnorePattern: '^_' }] } },
]
export default config
