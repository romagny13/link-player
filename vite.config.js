import { defineConfig } from "vite";

const TARGETS = {
    es: { entry: "src/index.js", format: "es", file: "link-player.es.js", minify: false },
    umd: { entry: "src/umd.js", format: "umd", file: "link-player.js", minify: false },
    min: { entry: "src/umd.js", format: "umd", file: "link-player.min.js", minify: true }
};


export default defineConfig(({ mode }) => {
    const target = TARGETS[mode] ?? TARGETS.es;

    return {
        test: { globals: true, environment: "jsdom", disableConsoleIntercept: true },
        build: {
            lib: { entry: target.entry, name: "LinkPlayer" },
            emptyOutDir: target === TARGETS.es, // the first build cleans dist/, the others add to it
            minify: target.minify ? "terser" : false,
            sourcemap: true,
            rollupOptions: {
                output: [{
                    format: target.format,
                    ...(target.format === "umd" && { name: "LinkPlayer" }),
                    exports: "auto",
                    entryFileNames: target.file
                }]
            }
        }
    };
});