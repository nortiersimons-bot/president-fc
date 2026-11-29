import { defineConfig } from 'vitest/config';

// Les tests de carrière simulent des saisons entières : la machine d'intégration continue est plus lente.
export default defineConfig({ test: { testTimeout: 60_000 } });
