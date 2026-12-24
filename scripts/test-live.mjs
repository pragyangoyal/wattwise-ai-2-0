import { createRequire } from 'node:module';
import { dirname,resolve } from 'node:path';
import { readFileSync } from 'node:fs';
import { spawn } from 'node:child_process';
const require=createRequire(import.meta.url);
createRequire(require.resolve('next/package.json'))('@next/env').loadEnvConfig(process.cwd(),true,{info(){},error(){}});
const required=['NEXT_PUBLIC_SUPABASE_URL','NEXT_PUBLIC_SUPABASE_ANON_KEY','SUPABASE_SERVICE_ROLE_KEY'];
const missing=required.filter(key=>!process.env[key]?.trim());
if(missing.length){console.error(`Live tests blocked: configure ${missing.join(', ')} in .env.local. Values are never printed.`);process.exit(2);}
const manifestPath=require.resolve('vitest/package.json');const manifest=JSON.parse(readFileSync(manifestPath,'utf8'));
const bin=typeof manifest.bin==='string'?manifest.bin:manifest.bin.vitest;
console.log('Running real two-user Supabase tests. Temporary test users are deleted afterwards. Use a dedicated test project.');
const child=spawn(process.execPath,[resolve(dirname(manifestPath),bin),'run','tests/isolation.test.ts'],{stdio:'inherit',env:{...process.env,WATTWISE_INTEGRATION:'1'}});
child.on('exit',code=>process.exit(code??1));child.on('error',()=>{console.error('Could not start the live test runner.');process.exit(1);});
