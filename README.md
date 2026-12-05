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

## 🎬 Demo

https://github.com/user-attachments/assets/b828a1ca-0ad9-4b0b-a9f9-1cef7396135e

<p align="center">
  <a href="https://github.com/user-attachments/assets/b828a1ca-0ad9-4b0b-a9f9-1cef7396135e"><img src="docs/demo/poster.jpg" width="720" alt="Watch the 3-minute favr demo" /></a>
</p>
<p align="center"><i>3:30 narrated walkthrough of every feature: voice, receipt upload, Runware cards, confetti, the Boat agent with its map, how-to videos, the kindness map and Friendship Wrapped.</i></p>

<p align="center"><img src="docs/demo/highlights.gif" width="720" alt="favr highlights" /></p>

## 🏆 How favr uses every sponsor

Every sponsor powers a real, visible feature, and each one was verified live against the deployed app. All sponsor calls run in **Supabase Edge Functions**, so no key ever reaches the phone, and **every one has a fallback**, so the app keeps working if a service is down.

| | Sponsor | What it powers in favr |
|---|---|---|
| 🎙️ | [**OpenAI**](#openai) | Voice → favor, photo/receipt → favor |
| 🔒 | [**NYTE TrustedRouter**](#nyte-trustedrouter) | Every text AI call, unlogged, with an in-app privacy receipt |
| 🔎 | [**Context.dev**](#contextdev) | Live local prices, YouTube how-tos, the kindness map |
| 🎨 | [**Runware**](#runware) | Illustrated IOU cards and the Friendship Wrapped cover |
| 🤖 | [**Boat**](#boat) | An agent in a cloud browser that finds a thank-you treat, on a map |
| ⚡ | [**Supabase**](#supabase) | Auth, Postgres + RLS, Realtime, Storage, 7 Edge Functions |

### OpenAI
**Powers:** capturing a favor by **voice** and by **photo or receipt** (camera or gallery upload).
- **Voice:** `gpt-4o-mini-transcribe` turns speech into text, then the favor is extracted and matched to group members.
- **Photo / receipt:** `gpt-5.4-mini` vision reads the favor and the amount straight from the picture.
- **Also:** `gpt-5.4-mini` is the backup text model if TrustedRouter is unreachable.
- **Where:** `parse-favor` Edge Function → *Add a favor* screen (🎙️ Say it · 📷 Camera · 🖼️ Gallery).
- **Verified live:** *"I drove Sam to the airport this morning"* → Kush → Sam, "Drove to the airport". A real Chipotle receipt → "bought takeout and guacamole", **$13.76 → 14 favrs**.
- **Fallback:** a built-in text parser, and you can always type it.

<p align="center"><img src="docs/screenshots/06-add-favor-ai.png" width="200" alt="Voice fill-in" /> <img src="docs/screenshots/27-receipt-upload.png" width="200" alt="Receipt read by OpenAI vision: $13.76 → 14 favrs" /></p>

### NYTE TrustedRouter
**Powers:** every text LLM call in the app, so prompts about people's friendships are **not logged**.
- **Model:** `deepseek/deepseek-flash` through TrustedRouter's OpenAI-compatible `/v1/chat/completions`.
- **Used for:** extracting who did what (`parse-favor`), the price estimate fallback (`value-favor`), writing the wordless scene for each card (`favor-card`), writing the Friendship Wrapped story (`wrapped`) and the map placement fallback (`locate-favors`).
- **Visible in the app:** a 🔒 **privacy receipt** under every AI fill-in, read from TrustedRouter's own usage data: *"Read privately via NYTE TrustedRouter · Prompt not logged · deepseek-flash · $0.00017"*. Wrapped shows "Written privately via NYTE TrustedRouter".
- **Fallback:** OpenAI directly (`LLM_PROVIDER=openai` flips the order), and each route falls back to the other.

<p align="center"><img src="docs/screenshots/06-add-favor-ai.png" width="200" alt="Privacy receipt under the AI fill-in" /> <img src="docs/screenshots/20-wrapped-1.png" width="200" alt="Wrapped story written via TrustedRouter" /></p>

### Context.dev
**Powers:** three features, all through the **Answers API** (`POST /v1/web/answers`, fast mode, structured `json_format`).
1. **What a favor is worth** (`value-favor`): the local value, the market **low-high range** and **real local alternatives** with a source link, drawn as a pink range bar and comparison bars. *Verified:* an airport ride in San Francisco → **$30–$140**, UberX to SFO $55, Lyft $40, black car $135.
2. **▶︎ Show me how** on requests (`how-to`, sources limited to YouTube): a beginner tutorial shown as a thumbnail card. *Verified:* "carry a mattress" → *How to Move a Mattress* (The Home Depot); "IKEA PAX wardrobe" → *How To Assemble IKEA Pax Wardrobe* (Property by Phil).
3. **🗺️ Kindness map** (`locate-favors`): one batched call finds a real place with coordinates for each favor. *Verified:* all 16 demo favors placed: SFO for airport rides, IKEA on Market St, Golden Gate Bakery for the cake, and more.
- **Fallbacks:** an AI estimate clearly labelled *Estimate*; a YouTube search link; AI placement via TrustedRouter.

<p align="center"><img src="docs/screenshots/07-add-favor-value.png" width="200" alt="Context.dev price range and alternatives" /> <img src="docs/screenshots/11-requests-howto.png" width="200" alt="YouTube how-to found by Context.dev" /> <img src="docs/screenshots/17-kindness-map.png" width="200" alt="Kindness map placed by Context.dev" /></p>

### Runware
**Powers:** the art.
- **IOU cards** (`favor-card`): when a favor is confirmed, TrustedRouter writes a wordless visual scene and Runware renders it (`imageInference`, `bfl:flux@3-image-klein`, 768×768, all-pink palette) in about 6 seconds. The image is stored in Supabase Storage and appears on the favor live, with **📸 Share card to Instagram**.
- **Friendship Wrapped cover** (`wrapped`): a 768×1152 pink illustration of the group, used on the story and its share card.
- **Why wordless:** image models garble text, so the app draws "IOU" and the favor text itself.
- **Fallback:** the app's own pink IOU card.

<p align="center"><img src="docs/screenshots/09-favor-card.png" width="200" alt="Runware IOU card" /> <img src="docs/screenshots/19-wrapped-cover.png" width="200" alt="Runware Wrapped cover" /> <img src="docs/screenshots/25-wrapped-share.png" width="200" alt="Wrapped share card" /></p>

### Boat
**Powers:** **✨ Settle for me** and **💗 Who should I thank?**, an AI agent in a **Boat cloud VM browser**.
- **How:** `settle-agent` creates a sandbox (`POST /sandboxes`), prompts the agent (`POST /sandboxes/{id}/prompt`), and the app polls progress (`GET …/prompts/{promptId}`, `GET …/events`). The agent returns a link, a summary, the price, the place, its address and coordinates, and the sandbox is stopped when it finishes, even on failure.
- **Safety:** the agent is told to **never log in, order or pay**. It stops before checkout and you finish it yourself.
- **Visible in the app:** live progress, then the place **pinned on a map** (Apple Maps on iPhone; the address is geocoded if the agent gives none).
- **Verified live:** La Boulangerie, Hayes Valley (2325 Pine St), chocolate croissant delivery about $9; 620 Jones (620 Jones St), date-night prix fixe $62; Le Marais Bakery (498 Sanchez St), croissants about $24.
- **Fallback:** *Return a favor* and *Paid in cash* always work.

<p align="center"><img src="docs/screenshots/16-home-wow.png" width="200" alt="Who should I thank? nudge" /> <img src="docs/screenshots/14-settle-agent-running.png" width="200" alt="Boat agent running" /> <img src="docs/screenshots/15-settle-agent-result.png" width="200" alt="Boat result pinned on a map" /></p>

### Supabase
**Powers:** the whole backend.
- **Auth:** anonymous sign-in plus a display name and emoji, so joining takes seconds.
- **Postgres + row-level security:** members can only read and write their own groups' rows; only the receiver can confirm a favor; group create/join and confirmations run as `security definer` RPCs.
- **Realtime:** favors, settlements, requests and members update instantly on every phone.
- **Storage:** the public `cards` bucket holds the Runware images.
- **Edge Functions (7):** `parse-favor`, `value-favor`, `favor-card`, `how-to`, `locate-favors`, `wrapped`, `settle-agent`. All sponsor keys live there as secrets.

<p align="center"><img src="docs/screenshots/03-home.png" width="200" alt="Group home" /> <img src="docs/screenshots/12-activity.png" width="200" alt="Live activity feed" /></p>

*LingCode is also a hackathon sponsor, but it's an app builder rather than an API; favr was built with Claude Code instead.*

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

<p align="center">
  <img src="docs/screenshots/16-home-wow.png" width="240" alt="Home: Wrapped, map, thank-you nudge" />
  <img src="docs/screenshots/19-wrapped-cover.png" width="240" alt="Friendship Wrapped cover" />
  <img src="docs/screenshots/25-wrapped-share.png" width="240" alt="Wrapped share card" />
</p>
<p align="center"><i>New: home with Wrapped, kindness map and "Who should I thank?" · Friendship Wrapped · Wrapped share card</i></p>

<p align="center">
  <img src="docs/screenshots/20-wrapped-1.png" width="240" alt="Wrapped: the big tally" />
  <img src="docs/screenshots/17-kindness-map.png" width="240" alt="Kindness map" />
  <img src="docs/screenshots/26-kindness-map-city.png" width="240" alt="Kindness map, city zoom" />
</p>
<p align="center"><i>Wrapped story slide · Kindness map of every favor Context.dev placed · Zoomed into the city</i></p>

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
<p align="center"><i>Settle up · Boat agent running · Result on a street map: the live agent found <b>620 Jones</b> (620 Jones St, San Francisco), a date-night prix fixe for two at $62 for an 80-favr thank-you, and pinned it. Captured from the web build on OpenStreetMap; the iPhone shows the pin on a native Apple Map.</i></p>

Return the kindness without the hassle. **Settle for me** starts an agent in a **Boat** cloud VM browser. It finds a thoughtful treat near you for about the right amount, such as a pastry delivery to your friend or a dinner booking, and **stops before checkout. It never pays.** The app shows live progress, then:

- 📍 the place on an **Apple Map**, with a pin
- the name, address and a short summary
- **Open and finish**, so you complete it yourself

Tested live: *Le Marais Bakery (Castro), 498 Sanchez St*, four chocolate almond croissants for about $24, found in about 15 seconds; and *620 Jones, 620 Jones St*, a date-night prix fixe for two at $62 (shown below), each pinned on the map. The VM shuts down when the run ends, even if it fails.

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

### 10. 🎁 Friendship Wrapped (TrustedRouter + Runware)
A Spotify-Wrapped-style story about your group: tap through full-screen pink slides with animated graphics.
- **The big tally**: how many kindnesses the group shared, as a giant animated number.
- **MVP**: who showed up most, with bars for everyone.
- **Most-loved favor**: rides, food, pets & plants, home help, drawn as bubbles sized by count.
- **Sweetest pair**: who helps whom most.
- A closing line, then a **share card** you can post to Instagram Stories (captured as an image with `react-native-view-shot`).

The app computes the facts on the phone (counts only, never favr totals: it's about showing up, not owing). NYTE TrustedRouter writes the story copy without logging it, and Runware paints the cover. If the AI is unavailable, the story falls back to locally written slides.

<p align="center">
  <img src="docs/screenshots/19-wrapped-cover.png" width="240" alt="Wrapped cover by Runware" />
  <img src="docs/screenshots/20-wrapped-1.png" width="240" alt="The big tally" />
  <img src="docs/screenshots/25-wrapped-share.png" width="240" alt="Share card" />
</p>

### 11. 🗺️ Kindness map (Context.dev + Apple Maps)
Every favor pinned where it happened. On first open, **one batched Context.dev call** works out a real, plausible place in your city for each favor (SFO for airport rides, IKEA on Market St for the wardrobe, Golden Gate Bakery for the cake) with coordinates, and caches them on the favor. Anything it misses gets a second pass, with an AI estimate via TrustedRouter as the fallback.
- Pins are coloured by kind; filter with the chips.
- **▶︎ Replay our story** drops the pins one by one in the order the favors happened.
- **Where kindness happens most** ranks the top places.

<p align="center">
  <img src="docs/screenshots/17-kindness-map.png" width="240" alt="Kindness map: every favor Context.dev placed" />
  <img src="docs/screenshots/18-kindness-map-replay.png" width="240" alt="Tapping a place: Drove Priya to SFO" />
  <img src="docs/screenshots/26-kindness-map-city.png" width="240" alt="Filtered to home help, zoomed into the city" />
</p>
<p align="center"><i>All 16 favors where Context.dev placed them (SFO rides in the south, the rest across the city) · Tapping SFO, the top place · Filtered to home help, zoomed into the city. Captured from the web build on OpenStreetMap; the iPhone shows the same pins on a live Apple Map.</i></p>

### 12. 💗 "Who should I thank?" (Boat)
The group home surfaces the friend who has done the most for you lately, with their most recent favor, and a one-tap **✨ Find a thank-you** that jumps to Settle up and starts the Boat agent for them straight away.

<p align="center">
  <img src="docs/screenshots/16-home-wow.png" width="240" alt="Home with Wrapped, map and thank-you nudge" />
</p>

## Sponsor quick reference

Details, results and screenshots: [How favr uses every sponsor](#-how-favr-uses-every-sponsor).

| Sponsor | Edge Function | Role |
|---|---|---|
| **OpenAI** | `parse-favor` | Voice → text (`gpt-4o-mini-transcribe`), photo/receipt → favor (`gpt-5.4-mini` vision). |
| **NYTE TrustedRouter** | `parse-favor`, `value-favor`, `favor-card`, `wrapped`, `locate-favors` | Every text LLM call (`deepseek/deepseek-flash`), not logged. The app shows the privacy receipt. `LLM_PROVIDER=openai` switches to OpenAI directly, and each route falls back to the other. |
| **Context.dev** | `value-favor`, `how-to`, `locate-favors` | Live local price research (value, range, alternatives, source) YouTube how-to discovery, and placing favors on the kindness map. |
| **Runware** | `favor-card`, `wrapped` | Pink illustrated IOU cards (stored in Supabase Storage) and the Friendship Wrapped cover. |
| **Boat** | `settle-agent` | Agent in a cloud VM browser that finds a treat, returns the place, address and coordinates for the map, and never pays. |
| **Supabase** | everything | Anonymous auth, Postgres with row-level security, Realtime, Storage, Edge Functions. |

LingCode is also a sponsor, but it's an app builder rather than an API. Favr was built with Claude Code instead.

**No sponsor key ever reaches the phone.** Every third-party call runs in a Supabase Edge Function. The app only holds the public Supabase URL and publishable key. Every step that calls an outside service has a fallback, so the core app keeps working if a sponsor is down.

## Architecture

```
iPhone (Expo Router · TanStack Query · Reanimated · expo-audio · expo-image-picker · react-native-maps · expo-sharing · react-native-view-shot)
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
        ├─ locate-favors Context.dev (places + coordinates) → favors.lat/lng
        ├─ wrapped ───── TrustedRouter (story copy) + Runware (cover)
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
supabase functions deploy parse-favor value-favor favor-card how-to settle-agent locate-favors wrapped --no-verify-jwt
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
