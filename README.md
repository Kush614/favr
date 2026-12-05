# favr

**A shared ledger of favors between friends.** Friendships run on favors: airport rides, dog-sitting, hosting, help moving. Nobody keeps track. Favr does, and it's fully pink.

Built for the Draki Pink Hackathon as a native iPhone app (Expo + React Native + Supabase).

## What it does

- **Log a favor by talking or with a photo.** Tap the mic and say *"I drove Sam to the airport"*, or snap a photo (or upload one from your gallery) of a receipt or the moment. Favr fills in who did it, for whom, and what happened. From a receipt it also reads the amount.
- **Know what it's worth.** Favr looks up local prices (a rideshare to SFO, a night of pet-sitting) and suggests a value in **favrs** (1 favr ≈ $1), with the reason and a source link. You can always edit it.
- **Both sides agree.** A favor is *pending* until the person who received it confirms it. Confirming plays pink confetti with a success haptic, and Favr draws an illustrated pink IOU card you can post straight to Instagram Stories (or anywhere in the share sheet).
- **See who owes whom.** Every member's net balance, plus the simplest set of paybacks: the group needs the fewest transfers to get **even**.
- **Settle up.** Return a favor, record cash, or tap **✨ Settle for me**: an AI agent in a cloud browser finds a treat to send your friend (a pastry delivery or a dinner booking near you) for about what you owe. It stops before checkout and never pays. You finish it yourself.
- **Requests.** Ask the group for help. The member who owes the most gets the spotlight and an **"I'll do it"** button. **▶︎ Show me how** has Context.dev find a YouTube tutorial for the task, shown with its thumbnail.
- **Live.** Two phones in the same group see favors, confirmations and payments appear instantly.

## Which sponsor does what

| Sponsor | Where | What it does |
|---|---|---|
| **OpenAI** | `parse-favor` | `gpt-4o-mini-transcribe` turns the voice recording into text. Photos go to `gpt-5.4-mini` vision, which reads the favor (and a receipt total, if there is one) straight from the picture. |
| **NYTE TrustedRouter** | `parse-favor`, `value-favor`, `favor-card` | All text LLM calls (`deepseek/deepseek-flash`) go through TrustedRouter's OpenAI-compatible endpoint, so prompts about people's friendships aren't logged. `LLM_PROVIDER=openai` switches to OpenAI directly, and each route falls back to the other. |
| **Context.dev** | `value-favor`, `how-to` | The Answers API researches what the favor would cost to buy in the user's city and returns `{value_usd, reason, source_url}`. Fallback: an LLM estimate, labelled *Estimate* in the app. It also returns the market low/high and local alternatives (drawn as a range bar), and `how-to` finds a YouTube tutorial for a request. |
| **Runware** | `favor-card` | On confirmation, draws a wordless pink illustration of the favor (`bfl:flux@3-image-klein`), stored in Supabase Storage and saved on the favor. Fallback: the app's locally rendered pink IOU card. |
| **Boat** | `settle-agent` | "Settle for me" starts an agent in a Boat VM that finds a way to repay roughly the owed amount, stops before any payment or confirm step, and returns a link and a summary. The app polls for progress. The VM is stopped as soon as the run ends or fails. |
| **Supabase** | everything | Anonymous auth, Postgres with row-level security, Realtime, Storage and Edge Functions. |

LingCode is also a sponsor, but it's an app builder rather than an API. This project was built with Claude Code instead.

**No sponsor key ever reaches the phone.** Every third-party call runs in a Supabase Edge Function. The app only holds the public Supabase URL and publishable key.

## How it's built

```
iPhone (Expo Router, TanStack Query, Reanimated, expo-audio, expo-haptics)
   │  Supabase JS: auth, queries, realtime, functions.invoke
   ▼
Supabase
   ├─ Postgres + RLS: profiles, groups, group_members, favors, settlements, requests
   ├─ RPCs: create_group, join_group, respond_favor, claim_request, complete_request
   ├─ Realtime on favors, settlements, requests, group_members
   ├─ Storage bucket "cards"
   └─ Edge Functions: parse-favor · value-favor · favor-card · settle-agent
          └─ OpenAI · TrustedRouter · Context.dev · Runware · Boat
```

- **Access rules:** a user can read and write only the rows of groups they belong to. Only the receiver can confirm a favor. Creating and joining groups go through `security definer` RPCs. See `supabase/migrations/`.
- **Balances** (`src/lib/balances.ts`): net = confirmed favors done − confirmed favors received, adjusted by settlements. Pending favors don't count. "Who owes whom" is a greedy match of the largest debtor against the largest creditor.
- **Every network call** has a loading state, an error state and a timeout. Every AI step has a fallback, so the core app works even if a sponsor is down.

## Run it

```bash
npm install
cp .env.example .env            # EXPO_PUBLIC_SUPABASE_URL, EXPO_PUBLIC_SUPABASE_ANON_KEY
npx expo start                  # scan the QR code with the iPhone camera (Expo Go)
```

Backend (your own Supabase project):

```bash
supabase db push --db-url "$SUPABASE_DB_URL"        # schema, RLS, realtime, storage bucket
supabase secrets set OPENAI_API_KEY=... CONTEXT_API_KEY=... RUNWARE_API_KEY=... \
  TRUSTEDROUTER_API_KEY=... BOAT_API_KEY=...
supabase functions deploy parse-favor value-favor favor-card settle-agent --no-verify-jwt
```

In the Supabase dashboard, turn on **Authentication → Sign In / Providers → Allow anonymous sign-ins**. The functions check the caller's session themselves, hence `--no-verify-jwt`.

Demo data and checks:

```bash
npm run seed      # "Flat 4B": 4 friends, 13 favors, a payment, 2 requests; prints the invite code
npm run e2e       # two live users: join by code, realtime, confirm rules, settle, RLS
npm run e2e:ai    # deployed functions: voice/text parsing, valuation, card generation
```

The seeded group's expected balances are **Sam +25, Priya +150, Leo −75, Maya −100**. The simplified plan is Maya → Priya 100, Leo → Priya 50, Leo → Sam 25.

## Status

Everything in the build plan is working against the live project:

- Core (steps 1–7): verified with `npm run e2e` and the seeded group.
- OpenAI, TrustedRouter, Context.dev, Runware: verified live with `npm run e2e:ai`. Voice: "I drove Sam to the airport" → doer, receiver, "Drove to the airport", suggested 45 favrs with a source.
- Boat: verified live. A run found a pastry delivery near San Francisco for about $17 in 15 seconds and returned a DoorDash link. Nothing is ordered or paid.

Multimodal: voice in (OpenAI transcription), photo in (OpenAI vision), images out (Runware IOU cards), and a browser-using agent (Boat).

Known limits:

- The demo runs in **Expo Go**. An installed build needs Xcode, which this build machine didn't have.
- Card illustrations are wordless on purpose. Image models garble text, so the app draws "IOU" and the favor text itself.
- The city for price suggestions defaults to San Francisco and is editable on the add-favor screen. The app doesn't ask for location access.
