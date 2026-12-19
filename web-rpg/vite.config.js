import { defineConfig } from 'vite';
import { resolve } from 'node:path';
export default defineConfig({base:'./',build:{outDir:'dist',sourcemap:false,target:'es2022',rollupOptions:{input:{main:resolve(__dirname,'index.html'),action:resolve(__dirname,'action.html')}}},server:{host:'0.0.0.0'}});
