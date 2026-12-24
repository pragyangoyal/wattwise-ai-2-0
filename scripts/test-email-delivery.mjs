// Actual-inbox verification controller. No credentials, email addresses or token
// links are printed or written to the report. Inputs arrive only over stdin.
import {createRequire} from 'node:module';
import {createInterface} from 'node:readline';
import {randomUUID} from 'node:crypto';
import {writeFileSync} from 'node:fs';
import {chromium,expect} from '@playwright/test';
import {createClient} from '@supabase/supabase-js';
const require=createRequire(import.meta.url);
createRequire(require.resolve('next/package.json'))('@next/env').loadEnvConfig(process.cwd(),true,{info(){},error(){}});
const origin=process.env.WATTWISE_EMAIL_TEST_ORIGIN||'https://wattwise-ai-2-0-git-main-techz5.vercel.app';
if(!/^https:\/\/wattwise-ai-2-0-(?:git-main|[a-z0-9]+)-techz5\.vercel\.app$/.test(origin))throw new Error('Use an approved WattWise HTTPS preview origin.');
const api=process.env.NEXT_PUBLIC_SUPABASE_URL;
if(!api||new URL(api).hostname!=='saltnmsixbyjlgzkznrd.supabase.co')throw new Error('Incorrect Supabase target; stopped.');
const admin=createClient(api,process.env.SUPABASE_SERVICE_ROLE_KEY,{auth:{persistSession:false,autoRefreshToken:false}});
// Raw mode disables terminal echo so controller inputs (including one-use
// email links) are never reproduced in the tool transcript.
if(process.stdin.isTTY)process.stdin.setRawMode(true);
const input=createInterface({input:process.stdin,terminal:false});
const queued=[],waiting=[];
input.on('line',line=>{try{const value=JSON.parse(line);if(waiting.length)waiting.shift()(value);else queued.push(value);}catch{emit('INVALID_CONTROLLER_INPUT');}});
function emit(event,extra={}){console.log(JSON.stringify({event,...extra}));}
async function next(timeout=180000){
 if(queued.length)return queued.shift();
 return new Promise((resolve,reject)=>{const receive=value=>{clearTimeout(timer);resolve(value);};const timer=setTimeout(()=>{const i=waiting.indexOf(receive);if(i>=0)waiting.splice(i,1);reject(new Error('Timed out waiting for the expected test email.'));},timeout);waiting.push(receive);});
}
function validateLink(value,type){
 if(value?.type!=='link'||typeof value.url!=='string')throw new Error('Expected an inbox verification link.');
 const url=new URL(value.url);
 if(url.protocol!=='https:'||url.hostname!==new URL(api).hostname||url.pathname!=='/auth/v1/verify'||url.searchParams.get('type')!==type)throw new Error('Email link did not match the expected project and verification type.');
 const redirect=url.searchParams.get('redirect_to');
 if(redirect&&new URL(redirect).origin!==origin)throw new Error('Email redirect does not target the approved preview.');
 return url.toString();
}
const report={startedAt:new Date().toISOString(),origin,confirmationRequested:false,confirmationEmailReceived:false,confirmationCompleted:false,recoveryRequested:false,recoveryEmailReceived:false,passwordResetCompleted:false,oldPasswordRejected:false,newPasswordAccepted:false,cleanup:false};
let browser,context,userId,email,stage='configuration';
try{
 emit('AWAIT_RECIPIENT');const first=await next();
 if(first?.type!=='recipient'||typeof first.email!=='string'||!first.email.includes('+wattwise-mail-'))throw new Error('A unique disposable inbox alias is required.');
 email=first.email;const password=`Ww-${randomUUID()}!`,newPassword=`Ww-new-${randomUUID()}!`;
 browser=await chromium.launch({channel:process.env.WATTWISE_TEST_BROWSER_CHANNEL||'chrome'});context=await browser.newContext({viewport:{width:1280,height:800}});const page=await context.newPage();
 stage='signup-request';await page.goto(origin+'/signup');await page.getByLabel('Your name',{exact:true}).fill('WattWise disposable email delivery test');await page.getByLabel('Email',{exact:true}).fill(email);await page.getByLabel('Password',{exact:true}).fill(password);
 const sent=page.waitForResponse(r=>r.url().startsWith(api+'/auth/v1/signup')&&r.request().method()==='POST');
 await page.getByRole('button',{name:'Create account',exact:true}).click();const response=await sent,body=await response.json().catch(()=>({}));
 userId=body.user?.id||body.id;
 if(!response.ok()){emit('SIGNUP_REQUEST_FAILED',{httpStatus:response.status(),code:typeof body.code==='string'?body.code:undefined});throw new Error('Supabase rejected the signup/confirmation-mail request.');}
 if(!userId)throw new Error('Signup did not return a disposable user identifier.');
 const own=await admin.auth.admin.getUserById(userId);if(own.data.user?.email!==email)throw new Error('Disposable account identity mismatch.');
 report.confirmationRequested=true;stage='confirmation-delivery';emit('AWAIT_CONFIRMATION_EMAIL',{requestedAt:new Date().toISOString()});
 const confirm=validateLink(await next(),'signup');report.confirmationEmailReceived=true;stage='confirmation-click';
 await page.goto(confirm);await expect(page).toHaveURL(new RegExp('^'+origin.replaceAll('.','\\.')+'/onboarding'),{timeout:30000});await expect(page.getByRole('heading',{name:'Start with your space.',exact:true})).toBeVisible();
 const confirmed=await admin.auth.admin.getUserById(userId);if(!confirmed.data.user?.email_confirmed_at)throw new Error('Auth did not confirm the disposable email.');report.confirmationCompleted=true;emit('CONFIRMATION_PASSED');
 stage='logout';await page.goto(origin+'/settings');await page.getByRole('button',{name:'Sign out',exact:true}).click();await expect(page).toHaveURL(origin+'/');
 stage='recovery-request';await page.goto(origin+'/login?recover=1');await page.getByLabel('Email',{exact:true}).fill(email);
 const recoverySent=page.waitForResponse(r=>r.url().startsWith(api+'/auth/v1/recover')&&r.request().method()==='POST');
 await page.getByRole('button',{name:'Send recovery email',exact:true}).click();const recovered=await recoverySent;
 if(!recovered.ok()){emit('RECOVERY_REQUEST_FAILED',{httpStatus:recovered.status()});throw new Error('Supabase rejected the recovery-mail request.');}
 report.recoveryRequested=true;stage='recovery-delivery';emit('AWAIT_RECOVERY_EMAIL',{requestedAt:new Date().toISOString()});
 const recovery=validateLink(await next(),'recovery');report.recoveryEmailReceived=true;stage='recovery-click';await page.goto(recovery);await expect(page.getByLabel('New password',{exact:true})).toBeVisible({timeout:30000});
 await expect(page.getByLabel('Registered email',{exact:true})).toHaveValue(email);await page.getByLabel('New password',{exact:true}).fill(newPassword);await page.getByLabel('Confirm new password',{exact:true}).fill(newPassword);await page.getByRole('button',{name:'Update password',exact:true}).click();await expect(page.getByRole('status')).toContainText('Your password has been updated',{timeout:30000});report.passwordResetCompleted=true;
 stage='password-login-verification';const verifier=createClient(api,process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY,{auth:{persistSession:false,autoRefreshToken:false}});
 report.oldPasswordRejected=Boolean((await verifier.auth.signInWithPassword({email,password})).error);const signed=await verifier.auth.signInWithPassword({email,password:newPassword});report.newPasswordAccepted=Boolean(signed.data.session&&!signed.error);await verifier.auth.signOut({scope:'local'});
 if(!report.oldPasswordRejected||!report.newPasswordAccepted)throw new Error('Password recovery did not change login behavior as expected.');
 emit('RECOVERY_PASSED');report.result='PASS';
}catch(error){
 report.result='FAIL';report.failedStage=stage;
 // Never print provider/browser errors that might contain a private token URL.
 report.error=error instanceof Error&&error.message.startsWith('Timed out waiting')?'Expected email not received within the test window.':'This stage did not complete successfully; private response details were not logged.';
 emit('VERIFICATION_FAILED',{stage});process.exitCode=1;
}finally{
 if(context)await context.close();if(browser)await browser.close();
 if(userId&&email){const own=await admin.auth.admin.getUserById(userId);if(own.data.user?.email===email){const removed=await admin.auth.admin.deleteUser(userId);report.cleanup=!removed.error&&!(await admin.auth.admin.getUserById(userId)).data.user;}else if(!own.data.user)report.cleanup=true;}
 if(userId&&!report.cleanup){report.result='FAIL';report.cleanupRequired=true;process.exitCode=1;}
 report.finishedAt=new Date().toISOString();writeFileSync('output/deployment/actual-email-delivery.json',JSON.stringify(report,null,2));emit('FINISHED',report);input.close();
}
