import {createRequire} from 'node:module';
import {dirname,resolve} from 'node:path';
import {readFileSync} from 'node:fs';
import {spawn} from 'node:child_process';
const req=createRequire(import.meta.url);createRequire(req.resolve('next/package.json'))('@next/env').loadEnvConfig(process.cwd(),true,{info(){},error(){}});
if(!process.env.GEMINI_API_KEY?.trim()&&!process.env.GOOGLE_API_KEY?.trim()){console.error('Configure GEMINI_API_KEY locally. No key values are printed.');process.exit(2);}
const manifestPath=req.resolve('vitest/package.json'),manifest=JSON.parse(readFileSync(manifestPath,'utf8')),bin=typeof manifest.bin==='string'?manifest.bin:manifest.bin.vitest;
console.log('Authorized synthetic Gemini tests only: at most three generation calls, stop on first failure/quota error. No billing changes or provider fallback. Use only with an approved free-tier project.');
const child=spawn(process.execPath,[resolve(dirname(manifestPath),bin),'run','tests/gemini-live.test.ts','--bail=1','--maxWorkers=1','--fileParallelism=false',...process.argv.slice(2)],{stdio:'inherit',env:{...process.env,WATTWISE_GEMINI_LIVE:'1',AI_PROVIDER:'gemini'}});
child.on('exit',code=>process.exit(code??1));child.on('error',()=>{console.error('Could not start the Gemini test runner.');process.exit(1);});
