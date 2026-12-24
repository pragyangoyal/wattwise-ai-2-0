# Sidebar links clipped below Properties

The fixed sidebar exceeded shorter viewport heights and had no vertical overflow handling. Scrolling the main page could not reveal links outside the fixed sidebar.

Changed only `src/app/globals.css`: enable independent vertical sidebar scrolling, contain vertical scroll chaining, and prevent its flex children from shrinking. The existing layout, navigation labels, feature behavior and database are preserved.

Chromium checks passed at **1365×640**, **1024×600** and **390×640**: AI energy assistant, Settings & tariff and Setup guide scroll into the viewport; clicking Settings reaches Profile & settings. Scroll height exceeds viewport height as expected, and the lower links are reachable. The optimized production build and its TypeScript checks passed.

Synthetic Demo Mode screenshots: `output/sidebar-1365x640.png`, `output/sidebar-1024x600.png`, `output/sidebar-390x640.png`.

A preview deployment was requested for this CSS-only change. Production was not promoted, and preview protection/Auth settings were not changed. Final deployment verification is recorded below when complete.

## Deployment verification

- Preview: https://wattwise-ai-2-0-fcy6t2pjm-techz5.vercel.app
- Deployment: `dpl_8nkJog2kuUgTX7am5x5dxA2M5mCU`, **READY**, preview (`target: null`).
- Authorized browser verified the dashboard, all three lower links, and successful Settings navigation.
- A plain unauthenticated request still returns HTTP 302 to Vercel Authentication. Public-preview protection remains unchanged and pending its separate approval.
- Production still points to `dpl_7iwgQ8VmwKKSv4zypDtSWbpbXfBA`.
- Local optimized app restarted at http://localhost:3000.
