# WattWise AI 2.0 demonstration

Open http://localhost:3000/demo/walkthrough.html for the recorded demonstration and simple presentation guide. Open http://localhost:3000/dashboard?demo=1&tour=hackathon for the repeatable filled household. No signup is needed. The dedicated synthetic fixture is added once to browser demo storage without replacing other demo households.

The example uses one AC, three ceiling fans, six LED bulbs, and a refrigerator; a reviewed synthetic October bill of 280 kWh / INR 2,200; and an illustrative INR 7.50/kWh + INR 100 fixed tariff.

The actual app shows 247.2 modeled kWh versus 280 billed kWh, a 32.8 kWh unexplained difference. Reducing the AC from 6 to 4 hours/day at a 0.65 duty factor changes modeled consumption to 190.8 kWh and saves 56.4 kWh / approximately INR 423 for 31 days. These are scenario calculations, not measured appliance readings or guaranteed savings. Do not subtract this scenario directly from the actual bill and claim a guaranteed future invoice.

The sample-preview button loads a fictional local document. No private upload or OCR runs in demo mode. Users manually review the visible values and confirm the form. Real OCR/assistant provider keys remain unconfigured.

The recorded Chromium walkthrough passed its assertions, previewed the synthetic bill, entered/reviewed bill values, displayed calculations, visited forecasting and exported the app report. The source test is the `hackathon walkthrough` case in `tests/e2e.spec.ts`. Re-record with PowerShell:

```powershell
$env:WATTWISE_E2E_PRODUCTION='1'
$env:WATTWISE_RECORD_DEMO='1'
npx playwright test --grep 'hackathon walkthrough'
```

The production build and TypeScript passed after the app changes. The automated suite passed 67 tests with 5 hosted tests skipped before recording. The recording-specific browser test passed in 37.5 seconds. No deployment, paid provider call or production user-data change was made.

Explain the value this way: “A bill tells a family the total. WattWise helps them understand the modeled contributors and compare practical changes before deciding what to do.” The app cannot infer precise device readings from a utility bill. Its feasibility comes from ordinary appliance inputs, transparent deterministic formulas, editable tariffs, and the existing authenticated persistence backend. Estimate quality still depends on input quality and needs comparison with future bills.
