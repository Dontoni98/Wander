# WanderTag

**NFC-powered pet identification.** When someone finds a lost pet, they tap the WanderTag on its collar with their phone and get the pet's profile plus a way to contact the owner. The finder needs no app.

WanderTag is a personal product project. It covers the full chain: a physical NFC tag, a secure activation flow, an owner dashboard and a public scan page. The web app is built with Next.js and TypeScript, and the backend runs on Supabase (Postgres, Auth, Edge Functions, Row Level Security).

## How it works

1. **Provisioning.** A Python tool generates a unique public code and a one-time activation code for each tag. Only a SHA-256 hash of the activation code is stored in the database. The raw code is printed on the packaging insert.
2. **Activation.** The owner creates an account and enters the activation code. The `claim-tag` Edge Function checks the hash, creates an ownership record and marks the code as used.
3. **Setup.** The owner adds pet profiles and assigns a tag to a pet from the dashboard.
4. **Scan.** A finder taps the tag (NTAG213), which opens `/t/{public_code}`. The page shows public pet info only. The finder can contact the owner without seeing their personal details, and can choose to share their location.
5. **Lost pet.** When a pet is marked as lost, the public page shows a warning, and the owner can follow scans and last-seen locations.

## Features

- Secure claim flow with hashed, one-time activation codes
- Public pet profile at `/t/{public_code}` that never exposes private owner data
- Contact-the-owner form, sent through an Edge Function
- Scan logging, with optional location when the finder allows it
- Owner dashboard for pets, tags, scans and messages
- Tag and pet status: lost, stolen or disabled tags, and safe, lost, found or deceased pets
- Ownership history, and tag release so a new owner can claim the tag
- Admin panel for tag provisioning, with QR code generation
- Groundwork for a subscription webhook (premium features)

## Tech stack

| Layer | Technology |
| --- | --- |
| Frontend | Next.js 16 (App Router), React 19, TypeScript, Tailwind CSS 4 |
| Backend | Supabase: Postgres, Auth, Edge Functions (Deno/TypeScript) |
| Security | Row Level Security on all tables; privileged operations only through Edge Functions |
| Tooling | Python 3.11+ with `uv` for offline tag provisioning |
| Hardware | NTAG213 NFC tags, paired with an FDX-B microchip number |

## Project structure

```
wander/
├── wandertag/                  # Next.js web app
│   ├── src/app/
│   │   ├── t/[public_code]/    # Public scan page (contact form, scan logger)
│   │   ├── activate/           # Owner activation flow
│   │   ├── auth/               # Login, signup, callback
│   │   ├── dashboard/          # Owner dashboard: pets, tags, scans, messages
│   │   └── admin/              # Admin panel for tags
│   ├── src/utils/supabase/     # Supabase clients (browser, server, middleware)
│   └── supabase/
│       ├── functions/          # Edge Functions
│       └── migrations/         # SQL schema, RLS and grants
├── tools/generate_tags.py      # Batch tag provisioning (generate + push)
└── WanderAppDocumentation/     # Data model and platform documentation
```

### Edge Functions

| Function | Purpose |
| --- | --- |
| `claim-tag` | Validates an activation code and assigns tag ownership |
| `transfer-tag` | Releases a tag from its current owner so a new owner can claim it |
| `log-scan` | Records a scan event, with optional location |
| `contact-owner` | Sends a finder's message to the owner by email |
| `report-lost-pet` | Marks a pet as lost |
| `report-lost-tag` / `report-stolen-tag` | Marks a tag as lost or stolen |
| `subscription-webhook` | Handles subscription events from the payment provider |

## Data model

The main tables are `profiles`, `pets`, `nfc_tags`, `activation_codes`, `tag_ownerships`, `tag_assignments`, `tag_scans` and `subscriptions`. Ownership and pet assignments are kept as history, with a unique index that allows only one active owner and one active pet per tag. The full model is described in [`WanderAppDocumentation/WanderTag_Platform_Documentation.txt`](WanderAppDocumentation/WanderTag_Platform_Documentation.txt).

## Getting started

### Prerequisites

- Node.js 20+
- A Supabase project and the [Supabase CLI](https://supabase.com/docs/guides/cli)
- Python 3.11+ and [uv](https://docs.astral.sh/uv/) (only for tag provisioning)

### 1. Run the web app

```bash
cd wandertag
npm install
```

Create `wandertag/.env.local`:

```
NEXT_PUBLIC_SUPABASE_URL=https://<your-project>.supabase.co
NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY=<your-publishable-key>
NEXT_PUBLIC_NFC_BASE_URL=<base URL encoded on the tags>
```

```bash
npm run dev
```

The app runs at http://localhost:3000.

### 2. Set up the database and Edge Functions

```bash
cd wandertag
supabase link --project-ref <your-project-ref>
supabase db push
supabase functions deploy claim-tag   # repeat for each function
```

Set these secrets in the Supabase dashboard under Edge Functions → Secrets:

- `SUPABASE_SERVICE_ROLE_KEY`
- `RESEND_API_KEY` and `EMAIL_FROM` (email to owners)
- `STRIPE_WEBHOOK_SECRET` (subscriptions, optional)

### 3. Provision tags

```bash
cd tools
uv run generate_tags.py generate 100 --output tags.csv
```

Fill in the `nfc_uid` column (and `fdxb_chip_number` if used) from the manufacturer's chip list. Then add `SUPABASE_URL` and `SUPABASE_SERVICE_ROLE_KEY` to `tools/.env` and push:

```bash
uv run generate_tags.py push tags.csv
```

The generated CSV holds raw activation codes for printing. It is ignored by Git and should never be committed.

## Security

- Raw activation codes are never stored, only their SHA-256 hash, and each code works once.
- Row Level Security is enabled on every table. Users see only their own records, and the public sees only the public pet profile.
- Owner contact details are never shown on the scan page. Finders reach the owner through an Edge Function.
- The service role key is used only in Edge Functions and the local provisioning tool, never in the browser.

## Roadmap

- iOS and Android apps
- Push notifications for scans of lost pets
- Premium features: scan history and maps, family sharing, vet records
- Integrations with vets, shelters and microchip registries

## Author

André D'Antoni · [github.com/Dontoni98](https://github.com/Dontoni98)
