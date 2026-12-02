# Mobile-friendly HiroCross web app

## Goal
Make the existing web app comfortable to use on Android and iPhone without changing its features or data flows.

## Work
- Refine the shared app shell for narrow screens: compact header, usable menu drawer, safe-area-aware spacing, and no content hidden behind floating controls.
- Apply consistent small-screen spacing and flexible widths across the main routes, with special attention to dense coach, training-session, and load–velocity screens.
- Keep tables readable with deliberate horizontal scrolling where needed; let forms, dialogs, charts, and action buttons fit and remain easy to tap.
- Check the home page and core app routes at phone, tablet, and desktop sizes, correcting overflow or clipped content found in the preview.

## Technical details
- Reuse the current React, Tailwind, shadcn, and sidebar patterns; prefer responsive utilities and existing semantic tokens.
- Preserve all current desktop behavior and business logic. This is responsive web work, not a native app or installable-PWA conversion.
- Verify rendering and horizontal overflow at common Android/iPhone viewport widths and at tablet/desktop widths.
