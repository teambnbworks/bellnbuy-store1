# BELLnBUY store setup

This branch is the working implementation: `feature/bellnbuy-complete-storefront`.
The production `main` branch is intentionally left unchanged until the storefront build has passed.

## Included

- Supabase-backed product catalogue and New Arrivals.
- Admin dashboard for product creation, editing, visibility, inventory, image upload, order status and review moderation.
- Cash on Delivery checkout with a fixed Rs.200 countrywide delivery charge.
- Order numbers, order-item snapshots and inventory decrement inside a single database transaction.
- Customer reviews accepted only when the supplied order number and phone match a delivered order containing that product.
- Public product images in the `product-images` Storage bucket; uploads are administrator-only.
- Server-side administrator claim restricted to `teambnbworks@gmail.com`.

## First administrator login

1. Open the storefront and select **Admin Login** in the footer.
2. Use **Create first admin account** with `teambnbworks@gmail.com` and a strong password.
3. If email confirmation is enabled, verify the inbox first.
4. Sign in. The deployed `claim-admin` Edge Function checks the signed-in email against the allowlist and assigns the administrator role in trusted app metadata.
5. The dashboard will then load products, orders and reviews.

Do not set `role=admin` in user-editable user metadata. The database checks the trusted `app_metadata.role` claim.

## Order email notifications

Order creation works independently of email delivery. To send an email to `teambnbworks@gmail.com`, add this secret in Supabase **Project Settings → Edge Functions → Secrets**:

- `RESEND_API_KEY`: an API key from Resend.

The function uses Resend’s `onboarding@resend.dev` sender by default. If you have a verified BELLnBUY sending domain, optionally set `RESEND_FROM_EMAIL` to that verified sender address.

The `order-notification` Edge Function is already deployed. It verifies the order number and customer phone, and only sends one notification for a recent order. Without `RESEND_API_KEY`, orders are still saved, but the admin email notification will report that email setup is pending.

## Product photography and brand assets

The six starter products currently use temporary editorial stock photos so the catalogue can render immediately. Replace these with the actual BELLnBUY front/back product photographs from the dashboard before accepting public orders. The original `BNB-10-10.png` logo was not present in this repository's `public` folder, so the current wordmark remains until the original PNG is added. Do not redraw or substitute the logo.

## Database notes

The migrations are additive and were applied to the existing project `odmpuxpahvzuckenscyd`. Existing tables and historical orders were preserved. The old historical order with a Rs.199 delivery fee was not modified; all new COD orders are charged Rs.200 by the order RPC.

## Build and local run

```bash
npm ci
npm run build
npm run dev
```

The Supabase browser URL and publishable key are configured as safe public fallbacks in `src/lib/supabase.ts`. A publishable key is intended for browser use; never put a service-role or secret key in `VITE_*` variables or frontend source.
