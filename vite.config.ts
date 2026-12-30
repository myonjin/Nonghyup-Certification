// @lovable.dev/vite-tanstack-config already includes the following — do NOT add them manually
// or the app will break with duplicate plugins:
//   - TanStack devtools (dev-only, first), tanstackStart, viteReact, tailwindcss, tsConfigPaths,
//     nitro (build-only using cloudflare as a default target), VITE_* env injection, @ path alias,
//     React/TanStack dedupe, error logger plugins, and sandbox detection (port/host/strictPort).
// Never set ssr.external or resolve.external: the Worker has no runtime module resolution, so
// the build fails. Never add compression (compressPublicAssets, vite-plugin-compression):
// hosting already compresses at the edge.
// You can pass additional config via defineConfig({ vite: { ... }, etc... }) if needed.
import { defineConfig } from "@lovable.dev/vite-tanstack-config";

export default defineConfig({
  tanstackStart: {
    // Redirect TanStack Start's bundled server entry to src/server.ts (our SSR error wrapper).
    // nitro/vite builds from this
    server: { entry: "server" },
  },
  vite: {
    environments: {
      client: {
        build: {
          rolldownOptions: {
            output: {
              // TanStack Start preloads only the direct imports of the entry and the route. A small
              // shared file two levels down is found late, and every screen waits one more round
              // trip before it can run. Grouping shared code leaves nothing to find late:
              // - vendor: libraries. Rarely changes, so phones keep it cached across deploys.
              // - app: our code that every screen loads.
              // - shared: our code that two or more screens use.
              codeSplitting: {
                groups: [
                  {
                    name: "vendor",
                    // Start's own client entry imports the app, so it must stay out of this group.
                    test: /[\\/]node_modules[\\/](?!@tanstack[\\/](?:react-)?start)/,
                    tags: ["$initial"],
                    priority: 3,
                  },
                  { name: "app", test: /[\\/]src[\\/]/, tags: ["$initial"], priority: 2 },
                  { name: "shared", minShareCount: 2, priority: 1 },
                ],
              },
            },
          },
        },
      },
    },
  },
});
