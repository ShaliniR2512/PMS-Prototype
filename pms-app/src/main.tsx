import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import App from './App.tsx'
import { applyPortalCss, portalFromHash } from './shared/portalCss'

// Styles are per portal (ESS and ERP are different real apps with different CSS bundles):
// see shared/portalCss.ts. Pick the right set before the first render to avoid a flash.
applyPortalCss(portalFromHash(location.hash))

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <App />
  </StrictMode>,
)
