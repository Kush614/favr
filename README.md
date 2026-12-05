<p align="center">
  <img src="docs/images/icon.png" width="120" alt="favr app icon" />
</p>

<h1 align="center">favr</h1>

<p align="center"><b>Favr remembers every kindness your friends show you. Just say it or snap a photo, and AI helps you return it with something thoughtful.</b></p>

<p align="center">
  Native iPhone app · Expo + React Native · Supabase · OpenAI · NYTE TrustedRouter · Context.dev · Runware · Boat<br/>
  Built for the <b>Draki Pink Hackathon</b>. Fully pink, every screen.
</p>

<p align="center">
  <img src="docs/images/card-airport.jpg" width="200" alt="IOU card: an airport ride" />
  <img src="docs/images/card-dogsit.jpg" width="200" alt="IOU card: dog-sitting" />
  <img src="docs/images/card-hosting.jpg" width="200" alt="IOU card: hosting parents" />
  <img src="docs/images/card-cake.jpg" width="200" alt="IOU card: a birthday cake" />
</p>
<p align="center"><i>Real IOU cards drawn by Runware inside the app when a favor was confirmed.</i></p>

---

## Screenshots

Captured from the running app at iPhone 16 Pro size (393 × 852 pt), against the live Supabase backend and sponsor APIs.

<p align="center">
  <img src="docs/screenshots/01-welcome.png" width="240" alt="Welcome" />
  <img src="docs/screenshots/02-join.png" width="240" alt="Join with a code" />
  <img src="docs/screenshots/03-home.png" width="240" alt="Group home" />
</p>
<p align="center"><i>Welcome · Join with a code · Group home with balances</i></p>

<p align="center">
  <img src="docs/screenshots/04-home-balances.png" width="240" alt="Who owes whom" />
  <img src="docs/screenshots/05-home-favors.png" width="240" alt="Favors list" />
  <img src="docs/screenshots/12-activity.png" width="240" alt="Activity feed" />
</p>
<p align="center"><i>Who owes whom (simplified) · Favors list · Activity feed</i></p>

---

## Why

Friendships run on small kindnesses: the 5 am airport ride, the weekend of dog-sitting, the couch carried up four floors. They matter, and they're easy to forget. Favr keeps a warm, shared memory of who showed up for whom, so you can show up for them back. It isn't about owing money. It's about not letting kindness go unnoticed.

## Features

### 1. Capture a favor three ways: voice, camera or gallery
<p align="center">
  <img src="docs/screenshots/06-add-favor-ai.png" width="240" alt="Add favor with AI fill-in" />
</p>

On **Add a favor**, three round buttons sit at the top: **🎙️ Say it**, **📷 Camera** and **🖼️ Gallery**.

- **Voice:** say *"I drove Sam to the airport"*. OpenAI `gpt-4o-mini-transcribe` turns it into text, and the extraction step fills in **who did it**, **for whom** and **what happened**, matched against the group's members.
- **Photo or receipt:** snap it, or upload from the gallery. OpenAI vision reads the favor from the picture, and from a receipt it also reads the amount.
- **Text:** type it and tap **✨ Fill in from this**.

Tested live:

| Input | Result |
|---|---|
| 🎙️ *"I drove Sam to the airport this morning."* | Kush → Sam · "Drove to the airport" |
| ⌨️ *"Sam walked my dog twice while I was sick"* | Sam → Kush · "Walked the dog twice while sick" |
| 🧾 Restaurant receipt marked *"Paid: VISA (Priya)"* | Priya → Kush · "Paid for a restaurant meal" · read value **86.90** |

### 2. 🔒 A privacy receipt for every AI call (NYTE TrustedRouter)
<p align="center"><i>See the privacy receipt under the form in the screenshot above.</i></p>

Prompts about friendships are personal. Every text AI call goes through **NYTE TrustedRouter**'s OpenAI-compatible endpoint, and the app shows TrustedRouter's own report right under the form:

> 🔒 **Read privately via NYTE TrustedRouter**
> Prompt not logged · deepseek-flash · $0.00017

The flag and the cost come straight from TrustedRouter's usage data (`contains_prompt_or_completion: false`). They aren't hard-coded.

### 3. 📊 What a favor is worth, researched live (Context.dev)
<p align="center">
  <img src="docs/screenshots/07-add-favor-value.png" width="240" alt="Context.dev price range and comparisons" />
</p>

Favr asks the **Context.dev Answers API** what the favor would cost to buy in your city. The app shows:

- **"Suggested: 50 favrs"** (1 favr ≈ $1), with the reason and a **source link**.
- A **pink range bar** with the local market low and high, and your value marked on it.
- **Comparison bars** for real local alternatives.

Tested live for *"Drove to the airport"* in San Francisco: range **$30–$140**, with UberX to SFO **$55**, Lyft Standard **$40** and a black-car sedan **$135**. You can always edit the value. If Context.dev can't answer, an AI estimate is used instead, clearly labelled *Estimate*.

### 4. Confirm together, with confetti and an IOU card (Runware)
<p align="center">
  <img src="docs/screenshots/09-favor-card.png" width="240" alt="Favor with Runware IOU card" />
  <img src="docs/screenshots/10-favor-card-share.png" width="240" alt="Share card to Instagram" />
</p>

A favor stays **pending** until the person who received it confirms it. Then:

- **Pink confetti** and a success haptic.
- **Runware** draws a wordless pink illustration of the favor (`bfl:flux@3-image-klein`). It's stored in Supabase Storage and appears on the favor in real time, as in the cards above.
- **📸 Share card to Instagram** sends the card image through the iOS share sheet, to Instagram Stories, Feed, Messages or WhatsApp.

The images are wordless on purpose: image models garble text, so the app draws "IOU" and the favor text itself.

### 5. Balances and the simplest way to get even
The group home shows every member's net balance (only confirmed favors count) and a **"who owes whom"** list, reduced to the fewest exchanges. For the seeded group: Maya → Priya 100, Leo → Priya 50, Leo → Sam 25.

### 6. ✨ Settle for me, with an AI agent and a map (Boat)
<p align="center">
  <img src="docs/screenshots/13-settle.png" width="240" alt="Settle up" />
  <img src="docs/screenshots/14-settle-agent-running.png" width="240" alt="Agent running" />
  <img src="docs/screenshots/15-settle-agent-result.png" width="240" alt="Agent result" />
</p>
<p align="center"><i>Settle up · Boat agent running · Result (live run: Dianda's Bakery, 2883 Mission St). On the iPhone the place shows on a native Apple Map with a pin; these were captured from the web build, which shows a map card instead.</i></p>

Return the kindness without the hassle. **Settle for me** starts an agent in a **Boat** cloud VM browser. It finds a thoughtful treat near you for about the right amount, such as a pastry delivery to your friend or a dinner booking, and **stops before checkout. It never pays.** The app shows live progress, then:

- 📍 the place on an **Apple Map**, with a pin
- the name, address and a short summary
- **Open and finish**, so you complete it yourself

Tested live: *Le Marais Bakery (Castro), 498 Sanchez St*, four chocolate almond croissants for about $24, found in about 15 seconds and pinned on the map. The VM shuts down when the run ends, even if it fails.

### 7. 🙋 Requests with ▶︎ how-to videos (Context.dev + YouTube)
<p align="center">
  <img src="docs/screenshots/11-requests-howto.png" width="240" alt="Requests with a YouTube how-to card" />
</p>

Ask the group for help. The member with the most to give back gets the spotlight and an **"I'll do it"** button. **▶︎ Show me how** has Context.dev find a beginner YouTube tutorial for the task, shown as a thumbnail card that opens YouTube. If Context.dev can't pin down a single video, the card opens a YouTube search for the task instead.

Tested live: *"Need a hand carrying a mattress"* found *"How to Move a Mattress"* (The Home Depot), shown above, and *"Assemble an IKEA PAX wardrobe"* found *"How To Assemble IKEA Pax Wardrobe. Step by Step!"* by Property by Phil (checked through YouTube oEmbed).

### 8. Live for everyone, plus an activity feed
Two phones in the same group see favors, confirmations, requests and settlements appear instantly through Supabase Realtime. **Activity** is a single feed of joins, favors, asks and thank-yous.

### 9. Pink, everywhere
`#FFBAFF` background on every screen, including splash, loading, empty and error states. Ink `#4A1048` text, `#E0409F` primary buttons, white cards with 24 pt corners, fully round buttons, large system type, one primary action per screen within thumb reach, and safe-area and Dynamic Island aware.

## Which sponsor does what

| Sponsor | Edge Function | Role |
|---|---|---|
| **OpenAI** | `parse-favor` | Voice → text (`gpt-4o-mini-transcribe`), photo/receipt → favor (`gpt-5.4-mini` vision). |
| **NYTE TrustedRouter** | `parse-favor`, `value-favor`, `favor-card` | Every text LLM call (`deepseek/deepseek-flash`), not logged. The app shows the privacy receipt. `LLM_PROVIDER=openai` switches to OpenAI directly, and each route falls back to the other. |
| **Context.dev** | `value-favor`, `how-to` | Live local price research (value, range, alternatives, source) and YouTube how-to discovery. |
| **Runware** | `favor-card` | Pink illustrated IOU cards, stored in Supabase Storage. |
| **Boat** | `settle-agent` | Agent in a cloud VM browser that finds a treat, returns the place, address and coordinates for the map, and never pays. |
| **Supabase** | everything | Anonymous auth, Postgres with row-level security, Realtime, Storage, Edge Functions. |

LingCode is also a sponsor, but it's an app builder rather than an API. Favr was built with Claude Code instead.

**No sponsor key ever reaches the phone.** Every third-party call runs in a Supabase Edge Function. The app only holds the public Supabase URL and publishable key. Every step that calls an outside service has a fallback, so the core app keeps working if a sponsor is down.

## Architecture

```
iPhone (Expo Router · TanStack Query · Reanimated · expo-audio · expo-image-picker · react-native-maps · expo-sharing)
   │  supabase-js: anonymous auth, queries, realtime, functions.invoke
   ▼
Supabase
   ├─ Postgres + RLS ─ profiles · groups · group_members · favors · settlements · requests
   ├─ RPCs ────────── create_group · join_group · respond_favor · claim_request · complete_request
   ├─ Realtime ────── favors · settlements · requests · group_members
   ├─ Storage ─────── "cards" (public IOU images)
   └─ Edge Functions
        ├─ parse-favor ─ OpenAI (transcribe, vision) + TrustedRouter (extract)
        ├─ value-favor ─ Context.dev Answers (+ TrustedRouter estimate fallback)
        ├─ favor-card ── TrustedRouter (scene) + Runware (image) → Storage
        ├─ how-to ────── Context.dev (YouTube tutorial)
        └─ settle-agent  Boat sandbox + agent (start / status / cancel)
```

- **Access rules:** a user can read and write only the rows of groups they belong to. Only the receiver can confirm a favor. Creating and joining groups go through `security definer` RPCs. See `supabase/migrations/`.
- **Balances** (`src/lib/balances.ts`): net = confirmed favors done − confirmed favors received, adjusted by settlements. Pending favors don't count. "Who owes whom" is a greedy match of the largest debtor against the largest creditor.
- **Every network call** has a loading state, an error state and a timeout.

## Run it

```bash
npm install
cp .env.example .env            # EXPO_PUBLIC_SUPABASE_URL, EXPO_PUBLIC_SUPABASE_ANON_KEY
npx expo start                  # scan the QR with the iPhone camera (Expo Go, signed in)
```

Backend (your own Supabase project):

```bash
supabase db push --db-url "$SUPABASE_DB_URL"
supabase secrets set OPENAI_API_KEY=... CONTEXT_API_KEY=... RUNWARE_API_KEY=... \
  TRUSTEDROUTER_API_KEY=... BOAT_API_KEY=...
supabase functions deploy parse-favor value-favor favor-card how-to settle-agent --no-verify-jwt
```

Turn on **Authentication → Sign In / Providers → Allow anonymous sign-ins**. The functions check the caller's session themselves, hence `--no-verify-jwt`. Boat needs an agent (for example Codex) configured on its **Agents & Proxying** page.

Demo data and checks:

```bash
npm run seed      # "Flat 4B": 4 friends, 13 favors, a payment, 2 requests; prints the invite code
npm run e2e       # live: join by code, realtime, confirm rules, settle, RLS
npm run e2e:ai    # live: voice/text parsing, valuation, card generation, outsider refused
```

Seeded balances: **Sam +25, Priya +150, Leo −75, Maya −100**.

## Status

Every feature above was verified live against the deployed project. Known limits:

- The demo runs in **Expo Go**. An installed build needs Xcode, which this build machine didn't have.
- The city for price suggestions defaults to San Francisco and is editable on the add-favor screen. No location permission is requested.
- Boat agent results depend on live websites. The agent is told never to log in, order or pay.
