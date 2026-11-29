import js from '@eslint/js';
import tsPlugin from '@typescript-eslint/eslint-plugin';
import tsParser from '@typescript-eslint/parser';
import simpleImportSort from 'eslint-plugin-simple-import-sort';
import prettierConfig from 'eslint-config-prettier';
import globals from 'globals';

export default [
  js.configs.recommended,
  {
    files: ['**/*.ts', '**/*.tsx'],
    languageOptions: {
      parser: tsParser,
      parserOptions: {
        sourceType: 'module',
      },
      globals: {
        ...globals.node,
      },
    },
    plugins: {
      '@typescript-eslint': tsPlugin,
      'simple-import-sort': simpleImportSort,
    },
    rules: {
      ...tsPlugin.configs.recommended.rules,
      'no-undef': 'off',
      'simple-import-sort/imports': 'error',
      'simple-import-sort/exports': 'error',
      'no-restricted-imports': [
        'error',
        {
          patterns: [
            {
              group: ['../*', './../*'],
              message:
                'Относительные импорты выше текущей папки запрещены. Используйте абсолютный алиас (@/... или @chess/...).',
            },
          ],
        },
      ],
    },
  },
  {
    files: ['apps/client/src/features/**/*.{ts,tsx}'],
    rules: {
      'no-restricted-imports': [
        'error',
        {
          patterns: [
            {
              group: ['../*', './../*'],
              message:
                'Относительные импорты выше текущей папки запрещены. Используйте абсолютный алиас (@/... или @chess/...).',
            },
            {
              group: ['@/pages/*', '@/app/*'],
              message: 'Фича не может импортировать страницы или слой app.',
            },
          ],
        },
      ],
    },
  },
  {
    files: ['apps/client/src/entities/**/*.{ts,tsx}'],
    rules: {
      'no-restricted-imports': [
        'error',
        {
          patterns: [
            {
              group: ['../*', './../*'],
              message:
                'Относительные импорты выше текущей папки запрещены. Используйте абсолютный алиас (@/... или @chess/...).',
            },
            {
              group: ['@/features/*', '@/pages/*', '@/app/*'],
              message: 'Сущность не может импортировать фичи, страницы или слой app.',
            },
          ],
        },
      ],
    },
  },
  {
    files: ['apps/client/src/shared/**/*.{ts,tsx}'],
    rules: {
      'no-restricted-imports': [
        'error',
        {
          patterns: [
            {
              group: ['../*', './../*'],
              message:
                'Относительные импорты выше текущей папки запрещены. Используйте абсолютный алиас (@/... или @chess/...).',
            },
            {
              group: ['@/entities/*', '@/features/*', '@/pages/*', '@/app/*'],
              message: 'Слой shared не может импортировать верхние слои.',
            },
          ],
        },
      ],
    },
  },
  {
    files: ['apps/server/src/*/domain/**/*.ts'],
    rules: {
      'no-restricted-imports': [
        'error',
        {
          patterns: [
            {
              group: ['../*', './../*'],
              message:
                'Относительные импорты выше текущей папки запрещены. Используйте абсолютный алиас (@/... или @chess/...).',
            },
            {
              group: ['@nestjs/*', '@prisma/*', 'chess.js'],
              message: 'Домен не должен зависеть от Nest, Prisma или chess.js.',
            },
          ],
        },
      ],
    },
  },
  prettierConfig,
  {
    files: ['**/*.mjs', '**/*.js'],
    languageOptions: {
      globals: {
        ...globals.node,
      },
    },
  },
  {
    ignores: [
      '**/dist/**',
      '**/node_modules/**',
      '**/.turbo/**',
      '**/.opencode/skills/**/scripts/**',
      'graphify-out/**',
    ],
  },
];
