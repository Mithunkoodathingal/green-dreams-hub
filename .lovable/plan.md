# Invoice still shows demo labels on greendreamswm.com

## What I found
The app code here no longer contains "DEMO INVOICE" or "Illustrative demo invoice. Not a valid tax invoice or payment receipt." Both were removed in the last change. Your screenshots come from www.greendreamswm.com, which is still running an older copy of the app built before that change.

## What to do (on your side, no code change needed)
1. In your local frontend folder, run `git pull` to get the updated `src/components/operations.tsx`.
2. Rebuild and redeploy the frontend that serves www.greendreamswm.com (e.g. `npm run build`, then upload/restart as you normally do).
3. Hard-refresh the invoice page (Ctrl+Shift+R). The app works offline, so if the old version still shows, close every open tab of the site and reopen it once so the new version takes over.

## Also visible in your screenshot
The invoice shows CGST 9% / SGST 9%. The heading change won't fix that: it comes from your company server's tax settings. If you expected 10%/10%, keep only the 10%/10% Settings row in Django admin and install the tax-settings fix I sent earlier (green-dreams-tax-settings-fix.zip).

## Optional
If you approve, I'll double-check the invoice screen code once more and add a small test confirming the demo labels never appear on a server-confirmed invoice.
