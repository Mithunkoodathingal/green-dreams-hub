# Remove demo labels from the invoice

Only one file changes: `src/components/operations.tsx` (the invoice preview). Nothing else is touched.

## Change 1 — Heading
Line 93: the heading text `'DEMO INVOICE'` becomes `'INVOICE'`. The existing `PROVISIONAL INVOICE` heading for offline-saved collections stays as it is.

## Change 2 — Disclaimer
Line 97: the line "Illustrative demo invoice. Not a valid tax invoice or payment receipt." is removed.
That same notice spot currently shows a different message for offline-saved collections ("Provisional local estimate. Awaiting server-confirmed invoice number..."). That message stays, so offline invoices are still clearly marked as provisional. For normal invoices the notice box simply no longer appears.

## Not changed
Calculations, GST, layout, styling, print, download, WhatsApp sharing, invoice numbers, customer data, backend, settings, and every other screen. The separate "Demo record" tag in the Payments history table is not part of the invoice and is left alone.

## Check
Confirm the edited lines read correctly and the app builds cleanly. I can't open a live invoice on screen, because that needs a staff sign-in to your company server.
