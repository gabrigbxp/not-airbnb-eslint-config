import getRuleName from "../../utils/name.mjs";

export default {
  name: getRuleName(import.meta.url),
  files: ['**/*.{ts,tsx,mts,cts}'],
  rules: {
    '@typescript-eslint/no-unused-vars': ['error',
      {
        argsIgnorePattern: '^_',
        varsIgnorePattern: '^_',
        caughtErrorsIgnorePattern: '^_',
      },
    ],
  },
};