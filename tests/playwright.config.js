import {defineConfig} from '@playwright/test';
import {launch, zone} from './site.js';
export default defineConfig({
  testDir: '.', outputDir: 'results/behavior', fullyParallel: true, retries: 0, timeout: 90000, workers: process.env.CI ? 4 : undefined,
  reporter: [['list'], ['json', {outputFile: 'results/behavior.json'}]],
  use: {launchOptions: launch, ...zone, trace: 'off', screenshot: 'only-on-failure'}
});
