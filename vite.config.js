import {defineConfig} from "vite";

export default defineConfig({
  appType:"mpa",
  build:{rollupOptions:{input:["index.html","ja/index.html","en/index.html","168/index.html"]}}
});
