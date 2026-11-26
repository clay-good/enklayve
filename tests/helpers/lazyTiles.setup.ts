import { beforeAll } from "vitest";
import { loadBundledData } from "../../src/data/browser";
import { lazyTileCount, preloadLazyTiles } from "../../src/tiles/lazy";

/**
 * The lazy tiles this test file imported, loaded before its tests run. Setup
 * hooks run after the file's own imports, so a file that never reaches a lazy
 * tile pays nothing here.
 */
beforeAll(async () => {
  if (lazyTileCount() > 0) await preloadLazyTiles(await loadBundledData());
  // The hub story loads with the hub rather than with the shell, for the 4.8 kB
  // gzipped reason given in `hub.ts`. Under vitest the first dynamic import of
  // a module is a real Vite transform, so it had not resolved even a tick after
  // mount — which meant the axe sweep over every hub was auditing a hub whose
  // story was not there, and passing. Warming the module here makes the sweeps
  // see what a reader sees; `mountAndSettle` in catalogInvariants waits for the
  // microtask that paints it.
  await import("../../src/tiles/hubNarrative");
});
