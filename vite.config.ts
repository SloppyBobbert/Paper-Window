import { defineConfig } from "vite";

export default defineConfig({
  base: "./",
  build: {
    target: "firefox142",
    // Firefox serializes the extractor function. Keep its helpers in its scope.
    minify: false,
    rolldownOptions: {
      input: { viewer: "viewer.html", background: "src/background.ts" },
      output: { entryFileNames: "[name].js" },
    },
  },
});
