import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";
import tailwindcss from "@tailwindcss/vite";
import { fileURLToPath } from "node:url";
import {gameplayFixtureServer} from './e2e/gameplay-server.mjs';
const fromHere=path=>fileURLToPath(new URL(path,import.meta.url));
export default defineConfig(({command})=>({
 publicDir:"../public",
 plugins:[react(),tailwindcss(),...(command==="serve"&&process.env.PUPPY_E2E_FIXTURE==="1"?[gameplayFixtureServer()]:[])],
 define:{global:"globalThis","process.env":"{}"},
 resolve:{
  alias:[
   {find:/^react-native$/,replacement:fromHere("./src/game/webCompat.js")},
   {find:/^react-native-safe-area-context$/,replacement:fromHere("./src/game/webSafeArea.jsx")},
   {find:/^@react-native-async-storage\/async-storage$/,replacement:fromHere("./src/game/webStorage.js")},
   ...(command==="serve"&&process.env.PUPPY_E2E_FIXTURE==="1"?[
     {find:/^(?:\.\.?\/)+supabase\.js$/,replacement:fromHere("./e2e/fixtures/mock-supabase.js")}
   ]:[])
  ]
 },
 build:{sourcemap:false,minify:true,rollupOptions:{input:{main:fromHere("./index.html"),creator:fromHere("./creator.html"),pupdex:fromHere("./pupdex.html")}}},
 server:{host:true}
}));
