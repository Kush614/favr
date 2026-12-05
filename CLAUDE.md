# Favr

Favr is a native mobile app that keeps a shared ledger of favors between
friends. Friendships run on favors (airport rides, dog-sitting, hosting,
help moving) and nobody keeps track. Favr does.

Built for the Draki Pink Hackathon. Submissions close at 8:45 PM tonight.

## Hackathon rules that constrain the build

- It must be a consumer mobile app that runs natively on a phone.
  Target device: iPhone 16 Pro.
- The GitHub repo must be public. Never commit a secret.
- The app must be fully pink. The brand colour is #FFBAFF.
- Judging: is the idea new, is it clear and fast on a phone, does it
  actually work. A working core beats a broken feature.

## Stack

- Expo (latest stable SDK) + React Native + TypeScript, Expo Router.
- Supabase: auth (anonymous sign-in plus a display name), Postgres,
  Realtime, Storage, Edge Functions.
- All third-party API calls go through Supabase Edge Functions. The
  mobile app never holds a sponsor API key.
- State: TanStack Query for server data, plain React state otherwise.
- Animation: react-native-reanimated. Haptics: expo-haptics.

Check the current Expo and Supabase docs before choosing package
versions. Do not rely on remembered versions.

## Design system

| Token | Value | Use |
|---|---|---|
| bg | #FFBAFF | Background of every screen |
| ink | #4A1048 | All text and icons |
| accent | #E0409F | Primary buttons, active states (white text) |
| card | #FFFFFF | Cards and sheets |
| soft | #FFE0FF | Secondary buttons, chips, input fields |
| ok | #B8206F | Positive balance (still pink, never green) |

- No colour outside this table. No white or grey screens, including
  splash, loading and error states. Status bar uses dark content.
- Corners: 24 on cards, fully round on buttons.
- Type: system font, large. Titles 32 bold, body 17, minimum 15.
- One primary action per screen, placed within thumb reach.
- Respect the safe area and the Dynamic Island on iPhone 16 Pro.
- App icon and splash: #FFBAFF background with the wordmark "favr" in ink.
- When both people confirm a favor: confetti in pinks plus a success haptic.

## Vocabulary

- A **favor** is one thing one person did for another.
- **favrs** are the currency. 1 favr is roughly $1 of real-world value.
- A favor is **pending** until the receiver confirms it.
- **Even** means two people owe each other nothing.

## Data model (Supabase)

- `profiles`: id (auth user), display_name, avatar_emoji
- `groups`: id, name, invite_code (6 chars), created_by
- `group_members`: group_id, user_id, joined_at
- `favors`: id, group_id, doer_id, receiver_id, description, value_favrs,
  value_reason, value_source_url, status (pending | confirmed | declined),
  card_image_url, created_by, created_at
- `settlements`: id, group_id, from_id, to_id, amount_favrs,
  method (favor | cash | agent), note, created_at
- `requests`: id, group_id, requester_id, text, status (open | claimed |
  done), claimed_by, created_at

Row-level security: a user can read and write rows only for groups they
are a member of. Enable Realtime on favors, settlements and requests.

Balance rule: a member's net = confirmed favors done minus confirmed
favors received, adjusted by settlements. Pending favors do not count.
"Who owes whom" is simplified to the fewest transfers (greedy match of
largest creditor against largest debtor).

## Screens

1. **Welcome**: name and emoji, then create a group or join by code.
2. **Group home**: balance list (each member's net favrs), a "who owes
   whom" summary, pending cards that need my confirmation at the top.
3. **Add favor**: mic button and text field, doer, receiver, description,
   suggested value with reason, editable.
4. **Favor detail**: the IOU card, status, share button.
5. **Settle up**: return favor, paid in cash, or "Settle for me".
6. **Requests**: open asks; the member who owes the most is highlighted
   with an "I'll do it" button.
7. **Activity**: reverse-chronological feed of the group.

## Build order

Commit after each step. Do not start a step until the previous one works
on the phone.

### Phase 1: core, no AI

1. Expo app boots on the iPhone with a pink welcome screen. Stop here
   and tell me how to open it on my phone.
2. Supabase schema, RLS, anonymous auth, profile creation.
3. Create group, join by invite code.
4. Add favor manually, pending and confirm flow, realtime updates.
5. Balances and simplified "who owes whom".
6. Settle up (return favor or cash), requests, activity feed.
7. Seed script: a demo group of four friends with about a dozen favors.

### Phase 2: sponsor integrations

Read each provider's current docs before writing code. Do not guess
endpoints, model names or parameters. Each one is an Edge Function with
a typed response and a fallback so the app keeps working if it fails.

8. **OpenAI** (`parse-favor`): record audio in the app, transcribe it,
   then extract `{doer, receiver, description}` matched against group
   members. Pre-fills the add-favor form. Typed text uses the same
   extraction.
9. **Context.dev** (`value-favor`): call the Answers API with the favor
   description and the user's city, asking for
   `{value_usd, reason, source_url}`. Show "Suggested: N favrs" with the
   reason. Fallback: an LLM estimate labelled as an estimate.
10. **Runware** (`favor-card`): on confirmation, generate a pink
    illustrated IOU card for the favor, store it in Supabase Storage,
    save the URL on the favor. Fallback: a locally rendered pink card.
11. **NYTE TrustedRouter**: route the text LLM calls in steps 8 and 9
    through its OpenAI-compatible endpoint, so prompts about users'
    friendships are not logged. Keep a direct OpenAI path behind an env
    flag in case of trouble.
12. **Boat** (`settle-agent`): "Settle for me". Start an agent in a Boat
    VM browser that finds a way to repay roughly the owed amount (coffee
    delivery or a dinner booking near the user), goes up to the final
    confirm step and returns a link plus a short summary. It never pays.
    The user finishes it. Show progress in the app while it runs.

LingCode is a sponsor too, but it is an app builder, not an API. This
project is built with Claude Code instead, so there is no LingCode step.

### Phase 3: polish

13. Empty, loading and error states for every screen, all pink.
14. App icon, splash screen, haptics, confirm animation.
15. README: what Favr is, screenshots, setup, which sponsor does what.

## Environment

App (`.env`, safe to ship in the bundle):

```
EXPO_PUBLIC_SUPABASE_URL=
EXPO_PUBLIC_SUPABASE_ANON_KEY=
```

Edge Functions (set with `supabase secrets set`, never in the repo):

```
OPENAI_API_KEY=
CONTEXT_API_KEY=
RUNWARE_API_KEY=
TRUSTEDROUTER_API_KEY=
BOAT_API_KEY=
```

- `.env` and `supabase/.env` are gitignored from the first commit.
- Keep `.env.example` up to date with names only.
- Anything prefixed `EXPO_PUBLIC_` is readable by anyone with the app.
  Only the Supabase URL and anon key may use that prefix.
- Before every push, search the diff for key-like strings.

## Commands

```
npx expo start                 # dev server, open in Expo Go by QR code
npx expo run:ios --device      # build and install on a plugged-in iPhone
npx tsc --noEmit               # type check
supabase db push               # apply migrations
supabase functions deploy      # deploy Edge Functions
npm run seed                   # load the demo group
```

## Running on the iPhone 16 Pro

Two ways. Use the first while building and the second for the demo.

**Expo Go (fastest):** install Expo Go from the App Store, run
`npx expo start`, scan the QR code with the iPhone camera. Phone and
laptop must be on the same network. If the venue Wi-Fi blocks it, use
`npx expo start --tunnel`.

**Installed build (for judging):** needs a Mac with Xcode and a cable.
Plug in the iPhone, run `npx expo run:ios --device`, pick the phone.
This installs Favr with its own icon. In release configuration
(`--configuration Release`) it runs without the laptop.

## Working rules for Claude

- Keep the app runnable at every commit. Never leave the main branch
  broken.
- Prefer the simplest thing that works. No extra abstractions, no
  libraries beyond the stack above without a reason.
- Never invent an API shape. If the docs are unclear, say so and ask.
- Every network call has a loading state, an error state and a timeout.
- If a sponsor step is not working after two attempts, switch on its
  fallback, note it in the README and move on.
- Test each step on the real phone, not only in the simulator.
- Small commits with clear messages. The repo is public and judges may
  read the history.

## Definition of done

- Two phones in the same group see each other's favors appear live.
- Saying "I drove Sam to the airport" produces a filled-in favor with a
  suggested value and a reason.
- Confirming a favor plays the animation and produces a shareable card.
- The balance screen is correct for the seeded group.
- Every screen is pink, with no layout broken by the Dynamic Island.
- The repo is public and contains no secrets.
