# FlightFare

A flight search website for PC and phone. It finds the lowest fare for one-way, return and multi-city trips, then sends people to the airline's official site to book.

Created by Isuru Dilantha. Version 1.0.2.

It runs only on GitHub: GitHub Pages serves the site, and GitHub Actions fetches new prices every night. There is no server to rent.

## Put it on GitHub

GitHub Pages is free for **public** repositories, so anyone can read the code. Your token is never in the code.

1. On github.com/new, create a public repository named `flightfare`. Leave it empty.
2. In Terminal, inside this folder:

   ```bash
   git init -b main
   git add .
   git commit -m "FlightFare 1.0.2"
   git remote add origin https://github.com/YOUR-USERNAME/flightfare.git
   git push -u origin main
   ```

   If the push is refused because of a "workflow" scope, your access token needs the **workflow** permission. GitHub Desktop signs in with it already.
3. In the repository, open **Settings > Pages** and set **Source** to **GitHub Actions**.
4. Open **Actions > FlightFare site > Run workflow**. The first run, from your push, may have failed because Pages was still off. That is normal.

The workflow runs for a branch named `main` or `master`. If you use another name, change `branches` in `.github/workflows/site.yml`.

The site is then at `https://YOUR-USERNAME.github.io/flightfare/`, with sample fares.

## Turn on real prices

1. Open **Settings > Secrets and variables > Actions**.
2. Under **Secrets**, add `TRAVELPAYOUTS_TOKEN` with your Travelpayouts API token.
3. Optional: under **Variables**, add `TRAVELPAYOUTS_MARKER` with your partner ID, so bookings are credited to you.
4. Run the workflow again. Fetching takes about 6 minutes.

Open the finished run to see the price test: 20 routes from Colombo with Google Flights links to compare. The source is good enough when 15 or more are within 10%.

The label at the top of the site changes from "Sample fares" to "Real prices". New prices arrive every night at about 2 am Colombo time. If a night fails, the site keeps the prices it has and GitHub emails you.

## What to know

- These are the lowest fares other people found in recent days, not a fresh search. A gap is filled with an estimate and marked "Estimate".
- The connector was written from knowledge of the Travelpayouts Data API and tested against a stand-in. If the first real run fails, the reason is shown on the run's page, and `src/feed/travelpayouts.ts` is the file to fix.
- The price files are public, like the rest of the site. Read the partner's rules on showing and storing prices before you share the site widely.
- GitHub pauses nightly jobs after about 60 days without a change to the repository. Press **Enable workflow** on the Actions page to start them again. The site shows the date of its prices when they are more than three days old.
- The site asks search engines not to list it. To go public, delete the `robots` line in `src/index.html`.
- Sign-in and email alerts need a server, so they are not possible on GitHub Pages alone.

## Change what is fetched

`fares.config.json` decides which prices are real. Everything else is an estimate.

| Setting | Meaning |
| --- | --- |
| `homes` | Cities to fly from. Each one adds about 3 minutes |
| `months` | How many months ahead |
| `popular` | Destinations looked up one by one from each home |
| `multiCity` | Cities priced against each other for multi-city trips |
| `multiCityMonths` | How many months ahead for those |

## Run it on your computer

You need Node.js 22.9 or newer.

| Command | What it does |
| --- | --- |
| `npm install` | First time only |
| `npm run dev` | Site at http://localhost:3000 |
| `npm run fares` | Fetches real prices. Copy `.env.example` to `.env.local` and add your token first |
| `npm test` | 24 automated tests |
| `npm run build` | Builds the site into `dist/`, as GitHub does |
| `npm run one-file` | One HTML file with sample fares |

## Where things are

| Path | What it does |
| --- | --- |
| `.github/workflows/site.yml` | Builds the site and fetches prices |
| `scripts/fetch-fares.ts`, `src/feed/` | The nightly price job |
| `src/lib/engine.ts` | Fares: real ones first, estimates for gaps |
| `src/lib/multi.ts` | Best multi-city route, with nights or exact dates |
| `src/lib/deals.ts` | Discounts, card offers, long weekends |
| `src/lib/savers.ts` | Split tickets, nearby airports, stopovers, date shifts |
| `src/lib/visa.ts` | Transit notes for a Sri Lankan passport. Review them against official sources |
| `src/lib/airports.ts`, `airlines.ts` | Cities and airlines. Add a row to add one |
| `src/ui/` | One file for each screen |
| `src/styles.css` | Styles and the eight colour themes |
