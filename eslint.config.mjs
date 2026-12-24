import { defineConfig, globalIgnores } from 'eslint/config';
import next from 'eslint-config-next/core-web-vitals';
import typescript from 'eslint-config-next/typescript';
export default defineConfig([
 ...next,...typescript,
 globalIgnores(['.next/**','.npm-cache/**','output/**','test-results/**','playwright-report/**']),
 // The existing workspace initializes browser state in effects. Keep the new
 // compiler recommendations visible without making them an implicit UI rewrite.
 {rules:{'react-hooks/set-state-in-effect':'warn','react-hooks/preserve-manual-memoization':'warn','react-hooks/exhaustive-deps':'warn','@typescript-eslint/no-unused-vars':['warn',{argsIgnorePattern:'^_',varsIgnorePattern:'^_'}]}},
]);
