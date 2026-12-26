/** @type {import('jest').Config} */
module.exports = {
  preset: 'ts-jest',
  testEnvironment: 'node',
  roots: ['<rootDir>/src'],
  testMatch: ['**/*.spec.ts'],
  moduleFileExtensions: ['ts', 'js', 'json'],
  moduleNameMapper: {
    '^@g-health/database$': '<rootDir>/../../packages/database/src/index.ts',
    '^@g-health/shared-types$': '<rootDir>/../../packages/shared-types/src/index.ts',
    '^@g-health/validation$': '<rootDir>/../../packages/validation/src/index.ts',
    '^@g-health/permissions$': '<rootDir>/../../packages/permissions/src/index.ts',
  },
  transform: {
    '^.+\\.ts$': ['ts-jest', { tsconfig: { module: 'CommonJS', moduleResolution: 'node' } }],
  },
};
