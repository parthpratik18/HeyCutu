# Premium wish mailer

This function is intentionally not deployed by this PR. Deploy it only after reviewing and merging the premium-orders changes.

Required Supabase function secrets:
- `RESEND_API_KEY`: API key from Resend.
- `PREMIUM_WISH_FROM`: sender address on a domain verified in Resend, e.g. `HeyCutu <wishes@your-verified-domain>`.
- `PREMIUM_WISH_SITE_URL`: public site origin, e.g. `https://heycutu-app.vercel.app`.

Supabase supplies `SUPABASE_URL`, `SUPABASE_ANON_KEY`, and `SUPABASE_SERVICE_ROLE_KEY` to deployed Edge Functions. Never put the service-role key or Resend key in Vite client variables.

Actions:
- `submit-reference`: customer bearer token + UTR; updates the matching order to pending review.
- `fetch`: approved access token; returns the wish and a time-limited signed image URL.
- `approved`: requires an authenticated user whose app metadata role is admin; sends the approved wish link.

Payment is not automatically verified. Admin must confirm the UPI receipt before setting an order to approved.
