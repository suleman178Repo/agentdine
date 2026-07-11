# Meta Setup Checklist — WhatsApp Embedded Signup

**For:** Hassnain (platform owner). This is the one-time Meta-side setup that
activates one-click WhatsApp onboarding. The backend is already built and lies
dormant (returns 503) until you fill in the three env vars at the end.

Until this is approved, real pilot restaurants use the **managed fallback**
(they submit their number via "Request setup", you connect it by hand — see
"Managed onboarding" at the bottom).

---

## Phase 1 — Create the platform Meta App (do now, free)

1. Go to **developers.facebook.com** → *My Apps* → **Create App** → type **Business**.
2. Name it (e.g. "AgentDine Platform"), attach your **Meta Business Portfolio**
   (create one at business.facebook.com if you don't have it).
3. In the app dashboard, **Add Product → WhatsApp**. This gives you:
   - a **test number** (usable immediately in Development Mode),
   - the WhatsApp API setup page.
4. **Add Product → Facebook Login for Business** (required for Embedded Signup).
5. App settings → Basic: note the **App ID** and **App Secret**
   → these become `META_APP_ID` / `META_APP_SECRET`.

## Phase 2 — Webhook (points every restaurant's messages at us)

1. WhatsApp → Configuration → **Webhook**:
   - Callback URL: `https://<your-deployed-api>/webhook`
   - Verify token: the `WHATSAPP_VERIFY_TOKEN` from your `.env`
2. Subscribe to the **messages** field.
3. (Dev testing: expose your local API with `ngrok http 8000` and use that URL.)

## Phase 3 — Embedded Signup configuration

1. Facebook Login for Business → **Configurations** → *Create configuration*.
2. Choose login variant **WhatsApp Embedded Signup**.
3. Assets: WhatsApp Business Accounts; Permissions: `whatsapp_business_management`
   + `whatsapp_business_messaging`.
4. Save → copy the **Configuration ID** → this is `META_CONFIG_ID`.
5. Facebook Login for Business → Settings → **Allowed Domains for the JavaScript SDK**:
   add your dashboard's domain (and `http://localhost:3000` for dev).

## Phase 4 — Business Verification + App Review (the slow part; start early)

1. **Business Verification** (business.facebook.com → Security Centre):
   requires a registered business name + document (registration certificate,
   tax document, or utility bill matching the business). *This is the main
   blocker for students — if you don't have a registered business yet, stay on
   the managed fallback and file this when you register one.*
2. **App Review**: request Advanced Access for
   `whatsapp_business_management` and `whatsapp_business_messaging`.
   Provide a screencast of the Connect-WhatsApp flow in your dashboard.
3. Optional but recommended once live: register as a **Tech Provider**
   (WhatsApp → Solutions) — the formal multi-tenant provider status.

**Development Mode note:** before approval, the whole ES flow works for
*app-role users* (you, Suleman as testers) with Meta **test numbers** — enough
for the FYP demo.

## Phase 5 — Activate the backend

Add to the server's `.env` and restart:

```
META_APP_ID=<from Phase 1>
META_APP_SECRET=<from Phase 1>
META_CONFIG_ID=<from Phase 3>
```

That's it — `GET /restaurant/whatsapp/es-config` starts returning
`configured: true`, the dashboard button goes live, and
`POST /restaurant/whatsapp/embedded-signup` performs the full exchange
(token → WABA → phone number → webhook subscribe → register).

---

## Managed onboarding (works today, no Meta approval needed)

While ES approval is pending, onboard pilot restaurants white-glove:

1. Owner clicks "Request setup" in the dashboard → `POST /restaurant/whatsapp/request-setup`
   with their WhatsApp number (their profile then shows *pending*).
2. You add that number to **your** WABA in the Meta console
   (WhatsApp → API Setup → Add phone number; owner receives an OTP — do this
   step together on a call).
3. Copy the number's **Phone number ID**, then connect it to their restaurant:
   `PATCH /restaurant/whatsapp` (as them) or directly in the DB.
4. Their profile flips to *connected*; messages start routing automatically.

This is exactly how most WhatsApp SaaS products onboard their first customers.
