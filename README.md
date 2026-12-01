# LiveLikeAMonk — Private Fitness, Nutrition, Mindfulness & Joyful Living OS

A single-owner personal wellness & joyful-living web app built for **GitHub Pages** static hosting, backed by isolated `life_*` tables in **Supabase Postgres** (`FORCE ROW LEVEL SECURITY` + single-owner lock + TOTP 2FA `aal2`) and a **Gemini 4 Edge Function (`life-coach`)**.

## Core Pillars
1. **Today Hub & Rolling 7-Day Monk Scorecard** — Morning 5-second readiness check-in (sleep, energy, soreness, mood), "Never Miss Twice" alerts, hydration/step quick-taps, and a 7-day rolling scale-weight moving average (EMA-style).
2. **Rolling Workout Planner (`Push → Pull → Legs → Core` + 15-Min Rescue)** — Non-rigid split queue, progressive overload memory (`Last: weight × reps` right next to today's sets), built-in rest timer, and a 1-tap 15-Minute Low-Energy Rescue routine.
3. **High-Leverage Nutrition & Smart Pantry** — Plain-English meal logging with **1-tap Gemini Macro Estimation**, high-protein presets, interactive pantry inventory (`In Stock` / `Running Low` / `Out`), and an auto-generated grocery shortlist.
4. **Calm Space Household Chores** — 10-Minute Tidy Sprint timer and cadence-based recurring rituals (`daily`, `every_3_days`, `weekly`, `biweekly`, `monthly`).
5. **Mindfulness, Monk Journal & HALT Urge Surfing** — 10-minute wave timer + Box Breathing guide (`4-4-4-4`), HALT trigger tagging (`Hungry / Angry-Stressed / Lonely-Bored / Tired`) with instant healthy swaps, and daily gratitude/reflection journaling.
6. **Joy & Hobby Menu** — Curated activities organized by time available (`5-Min Sparks`, `30-Min Flow`, `Weekend Adventures`) so free time turns into genuine joy rather than passive scrolling.
7. **Gemini 4 Kitchen Chef & Monk Coach (`life-coach` Edge Function)** — Powered by `gemini-4-hydrogen` (default), `gemini-4-neon`, `gemini-4-argon`, and `gemini-3.5-flash-lite` using your monthly Google Builders Hub Gen AI credits.

## Local Development

```bash
npm install
npm run dev
```

## Connecting Your $10/mo Google Gen AI Credits (`trademonkbilling`)
1. Open [Google AI Studio API Keys](https://aistudio.google.com/apikey) and create/copy an API key on a Google Cloud project linked to your `trademonkbilling` billing account.
2. In your [Supabase Edge Function Secrets](https://supabase.com/dashboard/project/ucrbocknokusjjayrgpf/functions/secrets), set:
   - `GEMINI_API_KEY` = `<your-ai-studio-api-key>`

## Deploying to GitHub Pages
A ready-to-run workflow is included at `.github/workflows/deploy.yml`:
1. Push this directory to a new GitHub repository (`livelikeamonk`).
2. In GitHub **Settings → Secrets and variables → Actions → Variables**, add:
   - `VITE_SUPABASE_URL`: `https://ucrbocknokusjjayrgpf.supabase.co`
   - `VITE_SUPABASE_PUBLISHABLE_KEY`: `sb_publishable_dzClPc1Qe24G0Zpo0nRVAg_TG__ERMy`
3. In GitHub **Settings → Pages**, set **Source** to **GitHub Actions**.
4. In [Supabase Auth URL Configuration](https://supabase.com/dashboard/project/ucrbocknokusjjayrgpf/auth/url-configuration), add `https://<your-username>.github.io/<your-repo>/` under **Redirect URLs**.

## iPhone Native App (Capacitor 8 SPM + Free Apple ID in Xcode)
This project includes a native iOS wrapper at `ios/App/App.xcodeproj` using **Swift Package Manager (no CocoaPods needed)** with native **Face ID** auto-prompt on launch, **Local Notifications** (morning check-in, workout nudge, bedtime phone-out-of-bedroom reminder), **Haptics**, and an iOS mobile bottom tab bar.

1. Install **Xcode** from the Mac App Store (open it once to accept the license and install the iOS Simulator/platform).
2. Sync the latest web build into the iOS project:
   ```bash
   npm run ios:sync
   npm run ios:open
   ```
3. In Xcode:
   - Select **App** in the left sidebar → **Signing & Capabilities** → check **Automatically manage signing**.
   - Choose your **Personal Team** (your Free Apple ID under **Xcode → Settings → Accounts**).
   - Ensure **Bundle Identifier** is unique (default: `com.venkataships.livelikeamonk`).
4. Plug in your iPhone via USB (enable **Settings → Privacy & Security → Developer Mode** on iPhone if prompted), pick your iPhone at the top of Xcode, and click **▶ Run** (`⌘R`).
5. On your iPhone, open **Settings → General → VPN & Device Management**, tap your Apple ID under Developer App, and tap **Trust**.
6. *(Note on Free Apple ID)*: Personal Team sideloaded apps expire every **7 days** (just plug in and tap **▶ Run** in Xcode once a week to renew; your Supabase data stays safe in Postgres). HealthKit & remote Push entitlements require a paid \$99/yr Apple Developer account.
