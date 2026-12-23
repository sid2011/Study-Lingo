# Study Lingo

A gamified study app for school science (Physics, Chemistry and Biology).
Each topic is split into short steps: a small theory card, then one question
about that theory. Students earn XP, daily streaks and diamonds, and can listen
to the explanations. Lessons are generated once from textbook chapters with
Gemini, reviewed by an admin, and then published.

Built for students who find studying hard, so the steps are small and the
feedback is immediate.

Live app: https://study-lingo.vercel.app

## Features
<p align="center">
  <img src=".github/images/home_screenshot.png" alt="Home page" width="48%" />
  <img src=".github/images/lesson_screenshot.png" alt="Lesson page" width="48%" />
</p>
- Short theory steps, each followed by one practice question
- Question types: multiple choice, fill in the blank, numeric (with unit and tolerance)
- Answers are checked on the server; correct answers are never sent to the browser early
- Hearts, XP, daily streak, and diamond rewards at streak milestones (7, 14, 28, 50, 100 and 200 days)
- "Listen" button that reads theory and questions aloud (browser speech, free)
- Sounds for right and wrong answers, confetti on finishing a topic
- Works on phones, tablets and desktops (stats bar on small screens)
- Admin panel at `/admin` for generating lessons from textbook chapters,
  reviewing drafts and publishing them

## How lessons are made

1. The admin uploads a chapter PDF and picks the subject, language and page range.
2. The app cuts the pages into pieces of about 3 pages.
3. Each piece is sent to Gemini once, and the result is saved as a **draft**.
4. The admin reviews the draft and publishes it.
5. Students only ever see published content. Gemini is never called when a student studies.

The same pipeline can be run from the command line:

```bash
pnpm generate --chapter new:"Work and Energy" --file "./textbooks/physics/textbook.pdf" --from 30 --to 38 --lang en --syllabus "Standard 9" --pages-per-chunk 3
```

Put textbooks in `textbooks/physics`, `textbooks/chemistry` or `textbooks/biology`.
The folder name decides the subject, so a chapter cannot end up in the wrong subject.
The `textbooks` folder is ignored by git. Do not commit textbook files.

## Tech stack

Next.js (App Router), React, TypeScript, Tailwind CSS, Drizzle ORM,
PostgreSQL on Neon, Clerk (authentication), react-admin (admin panel),
Google Gemini (content generation), Jest, Vercel.

## Getting started

1. Install Git, Node.js 22 and pnpm.
2. Clone the repository and run `pnpm install`.
3. Create `.env.local` in the project root:

```env
# disable telemetry
DO_NOT_TRACK="1"
NEXT_TELEMETRY_DISABLED="1"
CLERK_TELEMETRY_DISABLED="1"

# Clerk authentication
NEXT_PUBLIC_CLERK_PUBLISHABLE_KEY=pk_test_...
CLERK_SECRET_KEY=sk_test_...

# Neon PostgreSQL
DATABASE_URL="postgresql://<user>:<password>@<host>/<db>?sslmode=require"

# Stripe (only if you use the shop)
STRIPE_API_SECRET_KEY=sk_test_...
STRIPE_WEBHOOK_SECRET=whsec_...

# public app URL
NEXT_PUBLIC_APP_URL=http://localhost:3000

# Clerk user ids that may use /admin, separated by commas
CLERK_ADMIN_IDS="user_xxx"

# Gemini (server side only, never expose these to the browser)
GEMINI_API_KEY=...
GEMINI_MODEL=...
```

4. Create the tables: `pnpm db:push`
5. Start the app: `pnpm dev`

Use a separate Neon branch for development, so test data never touches the live database.

### Commands

| Command | What it does |
| --- | --- |
| `pnpm dev` | Start the app locally |
| `pnpm build` | Production build |
| `pnpm test` | Run the unit tests |
| `pnpm exec tsc --noEmit` | Type check |
| `pnpm db:push` | Apply the schema to the database |
| `pnpm db:studio` | Browse the database |
| `pnpm generate` | Generate draft lessons from a textbook PDF |
| `pnpm seed` | Add the small demo science course (for testing only) |

**Warning:** `pnpm db:prod` is the original template's seed script. It deletes
and recreates the course tables. Never run it against a database that holds real data.

## Security notes

- Every admin API route checks `getIsAdmin()` on the server.
- Admin ids are set in `CLERK_ADMIN_IDS`. Keep it non-empty.
- Keep `.env.local` out of git. Never put the Gemini key in client code.
- Correct answers and explanations are returned only after a student submits an answer.

## Acknowledgements

This project started from the open source Duolingo clone by
[Sanidhya Kumar Verma](https://github.com/sanidhyy/duolingo-clone), which
follows the tutorial by [Code with Antonio](https://codewithantonio.com/).
It is used under the MIT license (see `LICENSE`).

Assets: [Kenney](https://kenney.nl/), [Freesound](https://freesound.org/),
[Flagpack](https://flagpack.xyz/).

## License

MIT. See `LICENSE`.