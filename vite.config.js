import {defineConfig} from "vite";

export default defineConfig({
  appType:"mpa",
  build:{rollupOptions:{input:["index.html","ja/index.html","en/index.html","scan/index.html","script/index.html"]}}
});
