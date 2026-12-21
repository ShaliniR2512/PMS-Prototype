# PMS prototype: rules for further development

Follow **§4.5 Implementation principles** in `../PMS_High_Level_UI_Design.md` (I1–I18) for every new screen. The rules most often broken:

- **Two portals, two CSS bundles.** ESS and ERP are different real applications with different compiled CSS. `src/shared/portalCss.ts` keeps exactly one set active per tab (toggled with `media`, not `disabled`, because Chrome ignores `disabled` on a link that hasn't loaded yet). Never add a static `<link>` to `index.html`, and never import one portal's CSS from the other.
- **Dialogs:**
  - ESS: always use `src/shared/components/AppDialog.tsx`, never a raw PrimeReact `Dialog`. The ESS CSS zeroes `.p-dialog-content` padding.
  - ERP: always use `ErpModal` from `src/erp/ui/kit.tsx` (react-bootstrap markup: `.modal-dialog-centered`, `.modal-header` + floating `.btn-close`). Confirmations in ERP render PrimeReact `ConfirmDialog` through `useConfirm()` (feedback.tsx picks it by portal).
- **Styles:** never edit `public/ess/app/*` or `public/erp/app/*` (the apps' real compiled CSS).
  - Shared styles go in `public/pms.css` with a `pms-` prefix.
  - ERP-only styles go in `public/pms-erp.css` with a `pms-erp-` prefix.
  - Use direct-child selectors.
- **ERP screens** are built from `src/erp/ui/kit.tsx` (PageHeader, Card, Guide, Grid, ErpModal, Field inputs, FormButtons, RowActions, Badge), so grids, forms and badges match `../erp-ui-reference/`.
  - Gate every action with `can(feature, action)` from `useErp()`, with `NO_PERM` as the disabled tooltip.
  - Scope HRBP data with `inScope()`.
  - Write an `audit()` entry for admin changes.
- **App components that drop down in place** (column chooser, filter panel): render an inline absolute div with the app's class, not an OverlayPanel.
- **Logic** lives in `src/domain` (pure functions; ERP admin logic in `domain/admin.ts`), called through `run()` from `src/store/db.ts`. Zustand selectors must not return new arrays or objects; derive with `useMemo`.
- **Data shape changes:** bump `SCHEMA_VERSION` in `src/domain/seed.ts` (currently 3; the Part 2 scenario is driven through the domain functions in `src/domain/seedReview.ts`) and seed the new scenario.
- **Done means:**
  - `npx tsc -b` and `pnpm build` pass.
  - The flow has been clicked through in a browser with no console errors, in **both** portals if shared CSS or components changed.
  - Every new pop-up has been looked at.

Visual references: `../ess-ui-reference/` (ESS) and `../erp-ui-reference/` (ERP; see its CLAUDE.md for class conventions).
