import { createRequire } from 'node:module';
import { dirname } from 'node:path';
import { spawn } from 'node:child_process';
const require=createRequire(import.meta.url);
const env={...process.env};
// Windows application-control installations may disallow downloaded native DLLs.
// Next's own Wasm loader keeps the normal compiler semantics without native code.
if(process.platform==='win32'||env.WATTWISE_USE_WASM==='1'){
 env.NEXT_TEST_WASM='1';
 env.NEXT_TEST_WASM_DIR=dirname(require.resolve('@next/swc-wasm-nodejs'));
}
const child=spawn(process.execPath,[require.resolve('next/dist/bin/next'),...process.argv.slice(2)],{stdio:'inherit',env});
child.on('exit',code=>process.exit(code??1));
for(const signal of ['SIGINT','SIGTERM'])process.on(signal,()=>child.kill(signal));
