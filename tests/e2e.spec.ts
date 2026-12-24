import { expect, test } from '@playwright/test';
import { readFile, mkdir } from 'node:fs/promises';
import { PDFDocument } from 'pdf-lib';

test('forgot password gives a generic confirmation and invalid recovery links have a clear retry path',async({page,baseURL})=>{
 let recoveryRedirect='';
 await page.route('**/auth/v1/recover*',async route=>{recoveryRedirect=new URL(route.request().url()).searchParams.get('redirect_to')||'';await route.fulfill({status:200,contentType:'application/json',body:'{}'});});
 await page.goto('/login?recover=1');await expect(page.getByRole('heading',{name:'Reset your password',exact:true})).toBeVisible();await page.getByLabel('Email',{exact:true}).fill('synthetic-recovery@example.com');await page.getByRole('button',{name:'Send recovery email',exact:true}).click();await expect(page.getByRole('status')).toContainText('If an account exists');expect(recoveryRedirect).toBe(new URL('/reset-password',baseURL).toString());
 await page.goto('/reset-password?error=access_denied');await expect(page.locator('main').getByRole('alert')).toContainText('invalid or expired');await expect(page.getByRole('link',{name:'Request another recovery email',exact:true})).toBeVisible();await expect(page.getByRole('button',{name:'Update password',exact:true})).toHaveCount(0);
});

test('target planner respects locks, saves and reopens a plan, and reset restores samples',async({page})=>{
 await page.goto('/simulator?demo=1&tour=hackathon');
 await page.getByRole('tab',{name:'Reach My Bill Target',exact:true}).click();
 await page.getByLabel('Current bill for planner').fill('2200');
 await page.getByLabel('Desired bill',{exact:true}).fill('500');
 await page.getByLabel('Lock Split AC',{exact:true}).check();
 await page.getByRole('button',{name:'Generate savings plan',exact:true}).click();
 await expect(page.getByRole('heading',{name:'Closest feasible estimate under these constraints'})).toBeVisible();
 await page.evaluate(()=>window.scrollTo(0,0));await page.screenshot({path:'output/demo/05-target-planner.png',fullPage:true});
 await page.getByLabel('Savings plan name').fill('Comfort plan');
 await page.getByRole('button',{name:'Save savings plan',exact:true}).click();
 await page.reload();
 const saved=page.locator('.row').filter({has:page.getByText('Comfort plan',{exact:true})});
 await saved.getByRole('button',{name:'Compare',exact:true}).click();
 await expect(page.getByLabel('Desired bill',{exact:true})).toHaveValue('500');
 await expect(page.getByLabel('Lock Split AC',{exact:true})).toBeChecked();
 page.once('dialog',d=>d.accept());await page.getByRole('button',{name:'Reset Demo',exact:true}).click();
 await expect(page.getByRole('combobox',{name:'Selected property'})).toHaveValue('demo-home');
 await expect(page.getByRole('combobox',{name:'Selected property'}).locator('option')).toHaveCount(3);
});

test('assistant activates requested tools and requires confirmation for saved changes',async({page})=>{
 await page.goto('/assistant?demo=1&tour=hackathon');
 const ask=async(text:string)=>{await page.getByLabel('Ask energy assistant').fill(text);await page.getByRole('button',{name:'Ask',exact:true}).click();};
 await ask('If I reduce my LED bulb usage from 5 hours to 2 hours daily, how much will I save?');
 await expect(page).toHaveURL(/simulator/);await expect(page.getByLabel('LED bulb Hours/day',{exact:true})).toHaveValue('2');
 await page.goto('/assistant?demo=1');await ask('My electricity bill is INR 3600. Reduce it to INR 3000. Do not change my AC usage hours.');
 await expect(page.getByRole('tab',{name:'Reach My Bill Target',exact:true})).toHaveAttribute('aria-selected','true');
 await expect(page.getByLabel('Lock Split AC',{exact:true})).toBeChecked();
 await expect(page.getByRole('heading',{name:'Closest feasible estimate under these constraints'})).toBeVisible();
 await page.goto('/assistant?demo=1');await ask('Add a 75-watt fan that runs 8 hours daily.');
 await expect(page.getByRole('button',{name:'Confirm action',exact:true})).toBeVisible();await page.getByRole('button',{name:'Confirm action',exact:true}).click();
 await ask('Change my fan usage to 6 hours');
 await expect(page.getByText(/Which appliance do you mean/)).toBeVisible();
 await ask('Change my LED bulb usage to 3 hours');await page.getByRole('button',{name:'Confirm action',exact:true}).click();
 await page.goto('/appliances?demo=1');await expect(page.locator('tr').filter({hasText:'LED bulb'})).toContainText('3 h/day');
 await page.goto('/assistant?demo=1');await ask('Delete the LED bulb');await page.getByRole('button',{name:'Cancel action',exact:true}).click();
 await page.goto('/appliances?demo=1');await expect(page.getByRole('button',{name:'Edit LED bulb',exact:true})).toBeVisible();
 await page.goto('/assistant?demo=1');await ask('Delete the LED bulb');await page.getByRole('button',{name:'Confirm action',exact:true}).click();
 await page.goto('/appliances?demo=1');await expect(page.getByRole('button',{name:'Edit LED bulb',exact:true})).toHaveCount(0);
});

test('independent demo visitors never share saved appliance mutations',async({browser})=>{
 const first=await browser.newContext(),second=await browser.newContext();
 try{const a=await first.newPage(),b=await second.newPage();await a.goto('/assistant?demo=1');await a.getByLabel('Ask energy assistant').fill('Add a 75-watt unique fan that runs 8 hours daily');await a.getByRole('button',{name:'Ask',exact:true}).click();await a.getByRole('button',{name:'Confirm action',exact:true}).click();await b.goto('/appliances?demo=1');await expect(b.getByRole('button',{name:'Edit unique fan',exact:true})).toHaveCount(0);await a.goto('/appliances?demo=1');await expect(a.getByRole('button',{name:'Edit unique fan',exact:true})).toBeVisible();}finally{await first.close();await second.close();}
});
test.use({video:process.env.WATTWISE_RECORD_DEMO==='1'?{mode:'on',size:{width:1440,height:1000}}:'off'});

async function waitForChartAnimation(page: import('@playwright/test').Page) {
  const bar = page.locator('.recharts-bar-rectangle path').first();
  await expect(bar).toBeVisible();
  await bar.evaluate(async element => {
    let previous = '';
    let stableFrames = 0;
    while (stableFrames < 8) {
      await new Promise<void>(resolve => requestAnimationFrame(() => resolve()));
      const geometry = element.getAttribute('d') || '';
      stableFrames = geometry === previous ? stableFrames + 1 : 0;
      previous = geometry;
    }
  });
}

test('landing opens an explicitly synthetic demo', async ({ page }) => {
  await page.goto('/');
  await page.getByRole('button', { name: /explore demo/i }).click();
  await expect(page).toHaveURL(/dashboard/);
  await expect(page.getByText(/synthetic/i).first()).toBeVisible();
});

test.describe('recorded hackathon demo',()=>{
test.use({viewport:{width:1440,height:1000}});
test('hackathon walkthrough opens filled data, previews a sample bill and calculates AC savings',async({page,context})=>{
 test.setTimeout(90000);
 await mkdir('output/demo',{recursive:true});
 await page.goto('/dashboard?demo=1&tour=hackathon');
 await expect(page.getByRole('combobox',{name:'Selected property'})).toContainText('Hackathon Walkthrough Home');
 await expect(page.locator('.metric').filter({hasText:'Modeled energy'})).toContainText('247.2');
 await expect(page.locator('.metric').filter({hasText:'Actual billed energy'})).toContainText('280');
 await page.screenshot({path:'output/demo/01-dashboard.png'});
 // Intentional viewing pauses for the recorded presentation, not synchronization.
 await page.waitForTimeout(3000);
 await page.goto('/appliances?demo=1');
 await expect(page.getByRole('button',{name:'Edit Split AC',exact:true})).toBeVisible();
 await page.screenshot({path:'output/demo/02-appliances.png'});
 await page.waitForTimeout(3000);
 await page.goto('/bills?demo=1');
 await page.getByRole('button',{name:'Load sample bill preview',exact:true}).click();
 await expect(page.getByRole('img',{name:'Original bill for review'})).toBeVisible();
 await expect(page.getByRole('status').first()).toContainText('No private upload or OCR has run');
 await page.getByRole('button',{name:'Edit bill',exact:true}).click();
 await page.getByRole('textbox',{name:'Electricity provider',exact:true}).fill('WattWise Demo Utility (fictional)');
 await page.getByRole('spinbutton',{name:'Billed kWh',exact:true}).fill('280');
 await page.getByRole('spinbutton',{name:'Total bill amount',exact:true}).fill('2200');
 await page.getByLabel('Billing start',{exact:true}).fill('2026-10-01');
 await page.getByLabel('Billing end',{exact:true}).fill('2026-10-31');
 await page.screenshot({path:'output/demo/03-bill-review.png'});
 await page.waitForTimeout(4000);
 await page.getByRole('checkbox',{name:'I reviewed the bill',exact:true}).check();
 await page.getByRole('button',{name:'Save bill',exact:true}).click();
 await expect(page.getByRole('status').last()).toContainText('Reviewed bill saved');
 await page.goto('/analysis?demo=1');
 await expect(page.getByRole('heading',{name:'Energy by category',exact:true})).toBeVisible();
 await page.waitForTimeout(3000);
 await page.goto('/simulator?demo=1');
 await page.waitForTimeout(2000);
 await page.getByRole('spinbutton',{name:'Split AC Hours/day',exact:true}).fill('4');
 await expect(page.locator('.metric').filter({hasText:'Energy saved'})).toContainText('56.4');
 await expect(page.locator('.metric').filter({hasText:'Energy-only savings'})).toContainText('423');
 await page.screenshot({path:'output/demo/04-simulator.png'});
 await page.waitForTimeout(5000);
 await page.goto('/forecasting?demo=1');
 await expect(page.getByRole('heading',{name:'A view of the months ahead',exact:true})).toBeVisible();
 await page.waitForTimeout(3000);
 await page.goto('/dashboard?demo=1');
 await expect(page.getByRole('button',{name:'Export report',exact:true})).toBeVisible();
 const downloadPromise=page.waitForEvent('download');
 await page.getByRole('button',{name:'Export report',exact:true}).click();
 const report=await downloadPromise;await report.saveAs('output/demo/wattwise-demo-report.pdf');
 await page.waitForTimeout(2000);
 const video=page.video();if(video){await context.close();await video.saveAs('output/demo/wattwise-walkthrough.webm');}
});
});

test('demo navigation exposes every energy workflow without broken pages', async ({ page }) => {
  const failures: string[] = [];
  page.on('pageerror', error => failures.push(error.message));
  await page.goto('/dashboard?demo=1');
  for (const route of ['appliances', 'catalogue', 'bills', 'simulator', 'forecasting', 'replacement', 'properties', 'assistant', 'settings', 'onboarding', 'analysis', 'recommendations']) {
    await page.goto(`/${route}?demo=1`);
    await expect(page.locator('body')).not.toContainText('This page could not be found');
    await expect(page.locator('main')).toBeVisible();
    await expect(page.locator('main')).toContainText('synthetic');
  }
  expect(failures).toEqual([]);
});

test('anonymous requests cannot read real property data', async ({ request }) => {
  const response = await request.get('/api/properties');
  expect([401, 503]).toContain(response.status());
  const body = await response.json();
  expect(body).toHaveProperty('error');
  expect(Array.isArray(body)).toBe(false);
});

test('onboarding creates a property, adds appliances, saves tariff and reaches dashboard', async ({ page }) => {
  await page.goto('/onboarding?demo=1');
  await page.getByRole('textbox', { name: 'Property name', exact: true }).fill('QA onboarded home');
  await page.getByRole('button', { name: 'Continue', exact: true }).click();
  await expect(page.getByText('Step 2 of 4')).toBeVisible();
  await page.getByRole('checkbox', { name: 'Onboard Split AC', exact: true }).check();
  await page.getByRole('checkbox', { name: 'Onboard LED bulb', exact: true }).check();
  await page.getByRole('button', { name: 'Add and continue' }).click();
  await page.getByRole('spinbutton', { name: 'Onboarding energy rate' }).fill('8');
  await page.getByRole('button', { name: 'Save tariff & continue' }).click();
  await expect(page.getByText('Step 4 of 4')).toBeVisible();
  await page.getByRole('link', { name: 'Go to dashboard' }).click();
  await expect(page.getByRole('combobox', { name: 'Selected property' })).toHaveValue(/.+/);
  await expect(page.getByRole('combobox', { name: 'Selected property' })).toContainText('QA onboarded home');
  await expect(page.locator('.metric').filter({ hasText: 'Modeled energy' })).not.toContainText('—');
  await page.goto('/appliances?demo=1');
  await expect(page.getByRole('button', { name: 'Edit Split AC', exact: true })).toBeVisible();
  await expect(page.getByRole('button', { name: 'Edit LED bulb', exact: true })).toBeVisible();
});

test('catalogue quick add and appliance edit, duplicate, remove persist across reload', async ({ page }) => {
  await page.goto('/catalogue?demo=1');
  await page.getByRole('textbox', { name: 'Search catalogue' }).fill('Phone charger');
  await page.getByRole('button', { name: 'Add to property', exact: true }).click();
  await expect(page.getByRole('status')).toContainText('1 appliance added');
  await page.goto('/appliances?demo=1');
  await page.getByRole('button', { name: 'Edit Phone charger', exact: true }).click();
  await page.getByRole('textbox', { name: 'Appliance name', exact: true }).fill('QA charger');
  await page.getByRole('spinbutton', { name: 'Hours per day', exact: true }).fill('3');
  await page.getByRole('button', { name: 'Save appliance', exact: true }).click();
  await expect(page.getByRole('dialog')).not.toBeVisible();
  await page.reload();
  await expect(page.getByRole('button', { name: 'Edit QA charger', exact: true })).toBeVisible();
  await page.getByRole('button', { name: 'Duplicate QA charger', exact: true }).click();
  await expect(page.getByRole('button', { name: 'Remove QA charger copy', exact: true })).toBeVisible();
  await page.getByRole('button', { name: 'Remove QA charger copy', exact: true }).click();
  await expect(page.getByRole('button', { name: 'Remove QA charger', exact: true })).toHaveCount(1);
  await page.getByRole('button', { name: 'Remove QA charger', exact: true }).click();
  await page.reload();
  await expect(page.getByRole('button', { name: 'Edit QA charger', exact: true })).toHaveCount(0);
});

test('manual bill requires review, persists and drives actual dashboard data', async ({ page }) => {
  await page.goto('/bills?demo=1');
  await page.getByRole('textbox', { name: 'Electricity provider' }).fill('QA synthetic provider');
  await page.getByRole('spinbutton', { name: 'Billed kWh', exact: true }).fill('321');
  await page.getByRole('spinbutton', { name: 'Total bill amount' }).fill('2600');
  await page.getByLabel('Billing start', { exact: true }).fill('2026-10-01');
  await page.getByLabel('Billing end', { exact: true }).fill('2026-10-31');
  await page.getByLabel('Bill due date', { exact: true }).fill('2026-11-15');
  await page.getByRole('spinbutton', { name: 'Printed billing days', exact: true }).fill('31');
  await page.getByRole('textbox', { name: 'Printed tariff details', exact: true }).fill('Synthetic printed rate: 8 INR/kWh');
  await page.getByRole('button', { name: 'Save bill', exact: true }).click();
  await expect(page.locator('.row').filter({ hasText: 'QA synthetic provider' })).toHaveCount(0);
  await page.getByRole('checkbox', { name: 'I reviewed the bill' }).check();
  await page.getByRole('button', { name: 'Save bill', exact: true }).click();
  await expect(page.getByRole('status')).toContainText('Reviewed bill saved');
  await page.reload();
  await expect(page.locator('.row').filter({ hasText: 'QA synthetic provider' })).toContainText('321 kWh');
  await page.locator('.row').filter({ hasText: 'QA synthetic provider' }).getByRole('button', { name: 'Edit bill', exact: true }).click();
  await expect(page.getByLabel('Bill due date', { exact: true })).toHaveValue('2026-11-15');
  await expect(page.getByRole('spinbutton', { name: 'Printed billing days', exact: true })).toHaveValue('31');
  await expect(page.getByRole('textbox', { name: 'Printed tariff details', exact: true })).toHaveValue('Synthetic printed rate: 8 INR/kWh');
  await page.goto('/dashboard?demo=1');
  await expect(page.locator('.metric').filter({ hasText: 'Actual billed energy' })).toContainText('321');
  await expect(page.getByText('Unexplained difference')).toBeVisible();
});

test('simulator recalculates, saves, compares, reverts and never edits baseline', async ({ page }) => {
  await page.goto('/simulator?demo=1');
  const hours = page.getByRole('spinbutton', { name: 'Split AC Hours/day', exact: true });
  await expect(hours).toHaveValue('6');
  await page.getByRole('combobox', { name: 'Split AC scenario preset', exact: true }).selectOption('High');
  await expect(hours).toHaveValue('10');
  await hours.fill('4');
  await expect(page.locator('.metric').filter({ hasText: 'Energy saved' })).toContainText('56.4');
  await page.getByRole('textbox', { name: 'Scenario name' }).fill('QA reduced AC');
  await page.getByRole('button', { name: 'Save scenario', exact: true }).click();
  await expect(page.getByRole('status')).toContainText('Scenario saved');
  await page.getByRole('button', { name: 'Revert to baseline' }).click();
  await expect(hours).toHaveValue('6');
  await page.reload();
  await expect(page.getByText('QA reduced AC', { exact: true })).toBeVisible();
  await page.locator('.row').filter({ hasText: 'QA reduced AC' }).getByRole('button', { name: 'Compare', exact: true }).click();
  await expect(hours).toHaveValue('4');
  await page.goto('/appliances?demo=1');
  await expect(page.getByRole('row').filter({ has: page.getByRole('button', { name: 'Edit Split AC', exact: true }) })).toContainText('6 h/day');
});

test('new properties keep appliances and bills isolated from the seeded demo home', async ({ page }) => {
  await page.goto('/properties?demo=1');
  await page.getByRole('textbox', { name: 'Property name', exact: true }).fill('QA empty office');
  await page.getByRole('button', { name: 'Create property', exact: true }).click();
  await expect(page.getByRole('status')).toContainText('Property created');
  await page.goto('/appliances?demo=1');
  await expect(page.getByText('No appliances yet. Build your energy twin.')).toBeVisible();
  await page.goto('/bills?demo=1');
  await expect(page.getByText('No bills yet. Upload or enter your first bill.')).toBeVisible();
  await page.getByRole('combobox', { name: 'Selected property' }).selectOption({ label: 'Greenwood Home' });
  await expect(page.getByText('Synthetic utility · example only')).toBeVisible();
  await page.goto('/appliances?demo=1');
  await expect(page.getByRole('button', { name: 'Edit Split AC', exact: true })).toBeVisible();
});

test('catalogue multi-select and bulk removal operate on the selected property', async ({ page }) => {
  await page.goto('/properties?demo=1');
  await page.getByRole('textbox', { name: 'Property name', exact: true }).fill('QA bulk room');
  await page.getByRole('button', { name: 'Create property', exact: true }).click();
  await expect(page.getByRole('status')).toContainText('Property created');
  await page.goto('/catalogue?demo=1');
  await page.getByRole('textbox', { name: 'Search catalogue' }).fill('LED');
  await page.getByRole('checkbox', { name: 'Select LED bulb', exact: true }).check();
  await page.getByRole('checkbox', { name: 'Select LED tube', exact: true }).check();
  await page.getByRole('button', { name: 'Add selected (2)', exact: true }).click();
  await expect(page.getByRole('status')).toContainText('2 appliances added');
  await page.goto('/appliances?demo=1');
  await expect(page.getByRole('button', { name: /^Edit / })).toHaveCount(2);
  await page.getByRole('checkbox', { name: 'Select LED bulb', exact: true }).check();
  await page.getByRole('checkbox', { name: 'Select LED tube', exact: true }).check();
  await page.getByRole('button', { name: 'Remove selected', exact: true }).click();
  await expect(page.getByText('No appliances yet. Build your energy twin.')).toBeVisible();
  await page.reload();
  await expect(page.getByText('No appliances yet. Build your energy twin.')).toBeVisible();
});

test('reviewed bills can be reassigned between properties with persistent scoping', async ({ page }) => {
  await page.goto('/properties?demo=1');
  await page.getByRole('textbox', { name: 'Property name', exact: true }).fill('QA bill destination');
  await page.getByRole('button', { name: 'Create property', exact: true }).click();
  await expect(page.getByRole('status')).toContainText('Property created');
  await page.getByRole('combobox', { name: 'Selected property' }).selectOption({ label: 'Greenwood Home' });
  await page.goto('/bills?demo=1');
  await page.getByRole('combobox', { name: 'Move bill Synthetic utility · example only to property', exact: true }).selectOption({ label: 'QA bill destination' });
  await expect(page.getByText('Synthetic utility · example only', {exact:true})).toHaveCount(0);
  await page.getByRole('combobox', { name: 'Selected property' }).selectOption({ label: 'QA bill destination' });
  await expect(page.getByText('Synthetic utility · example only', { exact: true })).toBeVisible();
  await page.reload();
  await expect(page.getByText('Synthetic utility · example only', { exact: true })).toBeVisible();
});

test('multi-file bill selection supports grouping and removal and demo refuses fake OCR', async ({ page }) => {
  await page.goto('/bills?demo=1');
  const content = Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVQIHWP4z8DwHwAFgAI/ScLbtAAAAABJRU5ErkJggg==', 'base64');
  await page.getByLabel('Choose bill files').setInputFiles([{ name: 'page-one.png', mimeType: 'image/png', buffer: content }, { name: 'page-two.png', mimeType: 'image/png', buffer: content }]);
  await page.getByRole('combobox', { name: 'Bill grouping' }).selectOption('separate');
  await expect(page.getByRole('button', { name: 'Remove file page-one.png' })).toBeVisible();
  await page.getByRole('button', { name: 'Remove file page-two.png' }).click();
  await expect(page.getByRole('button', { name: 'Remove file page-two.png' })).toHaveCount(0);
  await page.getByRole('button', { name: 'Upload privately' }).click();
  await expect(page.locator('main').getByRole('alert')).toContainText('Real OCR requires an authenticated account');
});

test('mobile navigation and current-property CSV export work', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto('/dashboard?demo=1');
  await page.getByRole('button', { name: 'Toggle navigation' }).click();
  await page.getByRole('link', { name: 'Settings & tariff' }).click();
  const downloading = page.waitForEvent('download');
  await page.getByRole('button', { name: 'Export CSV', exact: true }).click();
  const download = await downloading;
  expect(download.suggestedFilename()).toBe('wattwise-report.csv');
  await download.saveAs('test-results/wattwise-report.csv');
  const csv = await readFile('test-results/wattwise-report.csv', 'utf8');
  expect(csv).toContain('SYNTHETIC');
  expect(csv).toContain('Greenwood Home');
  expect(csv).toContain('Generated');
});

test('forecast, replacement calculation, contextual demo assistant and PDF export are functional', async ({ page }) => {
  await page.goto('/forecasting?demo=1');
  await expect(page.getByRole('table')).toBeVisible();
  await expect(page.getByRole('row')).toHaveCount(7);
  await page.goto('/replacement?demo=1');
  await page.getByRole('spinbutton', { name: 'Current annual kWh', exact: true }).fill('600');
  await page.getByRole('spinbutton', { name: 'Replacement annual kWh', exact: true }).fill('300');
  await page.getByRole('spinbutton', { name: 'Purchase price', exact: true }).fill('20000');
  await page.getByRole('spinbutton', { name: 'Repair cost', exact: true }).fill('5000');
  await page.getByRole('spinbutton', { name: 'Energy rate per kWh', exact: true }).fill('10');
  await expect(page.getByText('5 years', { exact: true })).toBeVisible();
  await page.getByRole('button', { name: 'Save comparison', exact: true }).click();
  await expect(page.getByRole('status')).toContainText('Replacement comparison saved');
  await page.goto('/assistant?demo=1');
  await page.getByRole('button', { name: 'What if I reduce AC use by two hours daily?', exact: true }).click();
  await expect(page).toHaveURL(/simulator/);
  await expect(page.locator('.metric').filter({hasText:'Energy saved'})).toContainText('56.4');
  await expect(page.getByLabel('Split AC Hours/day',{exact:true})).toHaveValue('4');
  await page.goto('/dashboard?demo=1');
  const downloading = page.waitForEvent('download');
  await page.getByRole('button', { name: 'Export report', exact: true }).click();
  const download = await downloading;
  expect(download.suggestedFilename()).toBe('wattwise-report.pdf');
  await download.saveAs('test-results/wattwise-report.pdf');
  const report = await PDFDocument.load(await readFile('test-results/wattwise-report.pdf'));
  expect(report.getPageCount()).toBeGreaterThan(0);
});

test('desktop and mobile dashboard render without browser errors or horizontal overflow', async ({ page }) => {
  const errors: string[] = [];
  const warnings: string[] = [];
  page.on('pageerror', error => errors.push(error.message));
  page.on('console', message => {
    if (message.type() === 'error') errors.push(message.text());
    if (message.type() === 'warning') warnings.push(message.text());
  });
  await page.setViewportSize({ width: 1440, height: 1000 });
  await page.goto('/dashboard?demo=1');
  await expect(page.getByText('Where your energy goes', { exact: true })).toBeVisible();
  await expect(page.locator('.recharts-wrapper').first()).toBeVisible();
  await waitForChartAnimation(page);
  await page.screenshot({ path: 'test-results/dashboard-desktop.png', fullPage: true, animations: 'disabled' });
  await page.setViewportSize({ width: 390, height: 844 });
  await waitForChartAnimation(page);
  await page.screenshot({ path: 'test-results/dashboard-mobile.png', fullPage: true, animations: 'disabled' });
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)).toBe(true);
  await test.info().attach('browser-warnings', { body: JSON.stringify(warnings, null, 2), contentType: 'application/json' });
  expect(errors).toEqual([]);
  expect(warnings).toEqual([]);
});

test('recommendation action carries its calculated change into the simulator', async ({ page }) => {
  await page.goto('/recommendations?demo=1');
  await page.locator('article').filter({ has: page.getByRole('heading', { name: 'Split AC', exact: true }) }).getByRole('link', { name: 'Explore in simulator' }).click();
  await expect(page).toHaveURL(/simulator/);
  await expect(page.getByRole('spinbutton', { name: 'Split AC Hours/day', exact: true })).toHaveValue('5');
  await expect(page.locator('.metric').filter({ hasText: 'Energy saved' })).toContainText('28.2');
});

test('auth callback preserves the browser host instead of redirecting to the bind address',async({page,request,baseURL})=>{
  const response=await request.get('/auth/callback',{maxRedirects:0});
  expect(response.status()).toBe(303);
  expect(response.headers().location).toBe('/login?error=auth_callback');
  await page.goto('/auth/callback');
  expect(new URL(page.url()).origin).toBe(new URL(baseURL!).origin);
  await expect(page.locator('.auth [role="alert"]')).toContainText('may have expired');
});

test('expired email links and missing auth configuration have actionable recovery states', async ({ page }) => {
  await page.goto('/login?error=auth_callback');
  await expect(page.locator('.auth [role="alert"]')).toContainText('may have expired');
  await page.getByRole('button',{name:'Forgot password?'}).click();
  await expect(page.getByRole('heading',{name:'Reset your password'})).toBeVisible();
  // Live credential-backed authentication is covered separately; never fabricate
  // an authenticated session to make this local configuration test pass.
  const unconfigured=await page.getByText('Supabase is not configured. Explore Demo works without credentials.',{exact:true}).isVisible();
  test.skip(!unconfigured,'Missing-configuration test is only applicable without Supabase credentials.');
  await page.getByRole('textbox',{name:'Email',exact:true}).fill('auth-fixture@example.com');
  await page.getByRole('button',{name:'Send recovery email',exact:true}).click();
  await expect(page.locator('.auth [role="alert"]')).toContainText('Supabase credentials are missing');
  await page.goto('/signup');
  await page.getByRole('button',{name:'Forgot password?'}).click();
  await expect(page.getByRole('textbox',{name:'Your name',exact:true})).toHaveCount(0);
  await expect(page.getByRole('button',{name:'Send recovery email',exact:true})).toBeVisible();
});


test('demo profile persists and invalid periods cannot create a calculation snapshot',async({page})=>{
 await page.goto('/settings?demo=1');await page.getByLabel('Display name',{exact:true}).fill('Demo judge');await page.getByRole('button',{name:'Update profile',exact:true}).click();await expect(page.getByRole('status')).toContainText('Demo profile saved');await page.reload();await expect(page.getByLabel('Display name',{exact:true})).toHaveValue('Demo judge');await expect(page.getByLabel('New password',{exact:true})).toBeDisabled();await page.goto('/analysis?demo=1');await page.getByLabel('Period end',{exact:true}).fill('2026-09-01');await expect(page.getByRole('button',{name:'Save snapshot',exact:true})).toBeDisabled();
});
