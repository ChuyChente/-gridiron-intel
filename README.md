# Gridiron Intel

A mobile-friendly NFL matchup analytics dashboard.

## First working release

- Automatically detected NFL season, week and postseason round
- Automatic weekly scoreboard requests to ESPN's public feed
- Clickable game cards with a detailed game-report dialog
- Team records, scores, kickoff times and venue
- Box-score and player leaders when available
- Injury listings and matchup information when supplied by ESPN
- Refresh button, game-status filters and automatic polling every two minutes
- Shareable game URLs using `#game=EVENT_ID&week=WEEK`
- Dark, responsive sports-analytics design

**Not yet included:** full historical head-to-head, guaranteed injury coverage, advanced EPA metrics, predictive game forecasts, custom news aggregation or a dedicated player rankings section. Those will require additional reliable data sources and development.

## Open the website

The repository holds a static website in:

- `index.html` — page layout
- `style.css` — visual design and responsive layouts
- `script.js` — scoreboard, filters and game reports

No npm dependencies or build step needed. The GitHub source is updated, but Cloudflare deployment requires a configured Git connection or manual deployment. You can preview locally by running `python -m http.server 8000` in the repository folder and visiting `http://localhost:8000`.

## Publish using Cloudflare Pages

1. Sign in at [Cloudflare Dashboard](https://dash.cloudflare.com/).
2. Open **Workers & Pages** and create a new Pages project by connecting GitHub.
3. Choose the repository `ChuyChente/-gridiron-intel`.
4. Set the production branch to `main`.
5. Select **no framework**. Leave the build command empty. Set the output directory to the project root (typically `/` or `.`).
6. Deploy and open the `*.pages.dev` address that Cloudflare assigns.

Cloudflare may adjust its dashboard labels; follow its current Pages instructions if the wording differs. Hosting on the free tier is subject to Cloudflare's current limits.

Once connected, pushes to `main` should trigger new deployments automatically.

## Data reliability

This website uses ESPN's **unofficial** publicly accessible JSON endpoints at `https://site.api.espn.com` for scoreboards and game summaries. They are free to access without API keys, but not officially supported or guaranteed. ESPN may change response formats, browser permissions, or access policies at any time. The site reports unavailable data instead of inventing results.

The dashboard automatically detects the current NFL season and active week (including preseason and postseason) using ESPN's scoreboard calendar. The week selector follows the current season. If the calendar request fails, a basic fallback is used.

Game summary injuries and leaders may be absent until close to or after kickoff. Official NFL injury reports should be used to confirm player availability.

This project is not affiliated with the NFL or ESPN.


## Game player leaders

Click a matchup to view individual game leaders when ESPN supplies their statistics. Before kickoff, or when game statistics are unavailable, the report explains the limitation rather than displaying blank player rows. There is no separate Player Leaders tab.

## Install as a mobile or desktop app (PWA)

Gridiron Intel includes a web app manifest, 192x192 and 512x512 PNG icons, a service worker, and an **Install App** button.

- **Windows (Microsoft Edge):** Visit the deployed site, click **Install App**. If the browser prompt is unavailable, open Edge's **…** menu → **Apps** → **Install this site as an app**.
- **Windows (Chrome):** Visit the deployed site and use the browser's install icon or menu.
- **Android:** Visit the site in Chrome and choose **Install app** or **Add to Home screen**.
- **iPhone:** Visit the site in Safari, tap **Share** → **Add to Home Screen** and enable **Open as Web App** when available.

The home screen icon and standalone window work after the latest Cloudflare deployment. The service worker can show cached app pages without a connection, but live NFL data requires internet access. If the Cloudflare Worker isn't configured for automatic GitHub deployments, redeploy your project manually. Publishing a PWA does not automatically list it in the Apple App Store or Google Play.

## Gridiron Pro preview (not for sale)

Open the **Gridiron Pro** tab at `#pro`, or click a game and choose one of its defenses from the **Defense vs. Position** preview in the game report.

- Choose a defense from the current NFL week's matchup teams.
- Switch between QB, RB, WR and TE to see which opponent-allowance metrics are planned.
- See the proposed Free ($0) and Pro ($4.99/month) tiers.

**No payments, accounts, or Pro entitlement checks have been implemented. Historical defense-vs-position averages are now connected; other advanced Pro features may still be previews.** The dashboard deliberately shows dashes and *Data pending* for metrics that do not have a verified underlying source. It does not generate odds, player prop predictions, or wagering recommendations.

Before enabling paid memberships, integrate reliable historical player-game data, build and validate the defense-vs-position aggregation logic, confirm commercial data licensing, implement secure billing/authentication on a backend, and provide the required subscription and privacy disclosures.

## Gridiron Pro visual redesign

The Pro workspace now has its own gold-accented analyst lab, scouting hero, position-specific QB/RB/WR/TE panels, defensive team selector, roadmap, and proposed membership preview. The original free matchup dashboard remains separate. Use `#pro` to open the scouting lab directly.

**Important:** This is a visually distinct product preview, not paid access. Opponent allowance metrics now derive from the nflverse player-stats release. Licensing and commercial readiness must be reviewed before a paid launch.

## Player Performance Lab (historical stats)

Gridiron Pro now includes a **Player Performance Lab** at `#player-lab` within the Pro page. It is accessible from a matchup report or by opening the Pro tab.

- Select a current-week NFL matchup and one of its offensive teams.
- Choose a QB, RB, WR, or TE loaded from that team's ESPN roster.
- Select passing, rushing, or receiving yards.
- If the unofficial ESPN player game-log feed is reachable and returns the required stat category, view recent game-by-game values, last-five-game average, season sample average, highest recent game, sample size, and historical chart.

The feature uses `/teams/{id}/roster` on ESPN's public Site API and `/athletes/{id}/gamelog?season={year}` on ESPN's unofficial Web API. **Browser accessibility and reliability are not guaranteed; when requests or stat fields fail, the UI shows an availability message instead of fabricated values.** Current values are *descriptive historical game statistics*, not predictions or individually recommended yardage targets. Defensive matchup allowances, true predictive modeling, backtesting, and paid memberships are not implemented. Any future commercial use of feeds must be reviewed for acceptable licensing.

## Matchup injury intelligence

Each game report now shows a **Key Injury Watch** (up to six reported players prioritized using listed availability status and a position-based heuristic) followed by expandable injury lists for **both teams without the prior 12-player cutoff**. Rows include reported status, position, and injury details when ESPN provides them. This watchlist is a quick research aid, not a verified impact score or definitive active/inactive designation.

The app tries ESPN's league-wide NFL injury report first, then falls back to the selected game's ESPN summary if the broader report is unavailable. If the provider returns no injuries, the interface says data is missing instead of assuming everyone is healthy. Injury statuses can change; confirm with official NFL/team game-status reports before relying on a listing. A service-worker cache bump refreshes installed apps.

## Automatic statistics freshness

Gridiron Intel has two refresh layers:

- **ESPN public feed (unofficial):** The weekly schedule, scores, team records, and matchup cards refresh about every two minutes while the website is open and visible. Opening a game fetches its available ESPN game summary and injuries again. An open game now refreshes its season leader view and injury report during the regular scoreboard polling cycle. Injury feed coverage can be incomplete and practice/game designations may lag official reports.
- **nflverse weekly player dataset:** GitHub Actions downloads the currently active NFL season's published regular-season stats and rebuilds `data/team-season-leaders-YEAR.json` (including snapshots prior to every week) and `data/defense-vs-position-YEAR.json`. Scheduled checks run daily at 09:25 UTC and on Mondays/Tuesdays at 18:25 UTC, plus manual workflow triggers. The workflow commits a change when available statistics change.
- **App data loading:** Season leaders and defensive statistics reload on a short cache interval and use GitHub's public raw data files as a fallback if the deployed site's `/data/` path is unavailable. Each section identifies the last available published data period. After a new release or site update, an installed PWA may need to reload to pick up new code.
- **Player history:** The player lab fetches ESPN player rosters/game logs when the user chooses a team, player and yardage category; it does not maintain an independent weekly historical cache.
- **Accuracy:** These are *published source figures*, not guaranteed immediate real-time availability. If nflverse, ESPN or the deployment is delayed/unavailable, the product cannot guarantee complete current statistics. The game injury reports in particular must be confirmed with official league/team sources. No fabricated values or guaranteed refresh success are claimed.

GitHub Actions: `.github/workflows/refresh-defense-stats.yml` runs `scripts/update_defense_stats.py` to regenerate both season-leader and defense-versus-position datasets.

## Defense vs Position: audited opponent production (December 2026)

The upgraded Pro scouting lab provides **real, source-derived regular-season defensive allowances** for all 32 NFL teams and four offensive positions (QB, RB, WR, TE). Each opponent defense has full-season, last-five, and last-three **per-game** statistical views. The drill-down includes each completed opponent/week, yards, targets, catches, carries, attempts, touchdowns where available, and expandable **individual player contributions**. A rank of **#1 most yards allowed** means the defense conceded the most in that position group, *not* the best defense.

The dataset uses one row per published player/game, grouped by the **opposing defense and offensive position**, with all players at that position added before dividing by completed defensive games. For example, "WR receiving yards allowed / game" is combined receiving yards by opposing wide receivers; it is **not the same as total team passing yards allowed**. Pro displays both the all-position receiving total and the opposing QB passing total for context, along with their reconciliation difference.

The computation is in `scripts/defense_detail.py`; automated regression checks are in `scripts/test_defense_detail.py`. The existing `scripts/update_defense_stats.py` produces this detailed schema as well as weekly team season leaders, and GitHub Actions updates both when the published upstream data changes. Optional missing stat columns display as unavailable rather than a fabricated zero. Each report shows its source coverage and date. Results are descriptive historical statistics, **not projections**. NFL official data and third-party providers can differ on accounting, stat corrections, position assignments, and update timing. This internal calculation/test process is not a guarantee of independent official-stat verification.

## Unified Pro defense workspace

The standalone **Defense** navigation tab and the additional separately scrolling Defense section have been removed. All of their statistics are now inside the existing **Gridiron Pro → Defensive Intelligence** workspace alongside the QB/RB/WR/TE position categories. Select **SACKS + INT** using the existing defensive-team selector to see:

- defensive sacks made and interceptions forced;
- offensive sacks allowed and interceptions thrown;
- full-season totals, per-game rates, latest three/five-game comparisons, season-wide ranking, and opponent-by-opponent logs;
- expandable passer contributions when the published player feed contains them.

The position-view menu and SACKS + INT share the same team selection, and old `#defense` and `#pro-defense` links route into the unified view. The daily published `data/team-pressure-turnovers-YEAR.json` remains the source. These statistics are historical, and the feed can lag or contain statistical revisions. There is no billing or paywall yet.

## Free homepage preview (featured matchup, advantages, players)

The free Matchups homepage now includes **Featured Matchup** (automatically chosen from the selected week's slate; upcoming matchups are preferred, then combined available win percentage, otherwise earliest kickoff) and **Players to Watch**, showing two teams' passing leaders plus one matchup-wide receiving leader when completed-game statistics exist. These are *season-to-date yardage totals, not projected game performance*.

Every available matchup card now previews two published defensive comparison metrics. Opening any matchup adds a free **Team Advantages & Players to Watch** view with up to three comparable defensive metrics and three players, followed by a link to the full Pro scouting workspace.

Free season leader data is bundled in `home-data.js` and built by `scripts/build_snapshot.py` using `data/team-season-leaders-YEAR.json`. For a regular-season Week N pregame preview the player data uses the **Week N snapshot**, which only includes games from earlier weeks. Defensive comparison data is drawn from the current published `stats-snapshot.js` and **is not shown for earlier weeks where it would leak future results**. Missing data is displayed as unavailable, not fabricated. The scheduled GitHub workflow refreshes both bundles when nflverse posts new weekly statistics. Stats and team records remain subject to source update timing, corrections and provider differences.

No Pro subscription or billing has been enabled, and no wagering recommendations or betting lines are included.

## Portrait-phone navigation and discoverability

The mobile layout (up to 700px viewport width) now includes a **persistent bottom navigation bar** with a prominent **Gridiron Pro** entry and a short **Explore Pro** preview on the Matchups screen. The app header shows a compact GI logo, while the score counters, week selector, filters and matchup cards have responsive touch sizes. On very narrow screens (375px and below), header/actions and promotional card stack vertically.

A new **Tap any matchup card** prompt sits above the featured matchups. Every game card has a large, visible **TAP TO VIEW FULL MATCHUP** action; the entire card remains clickable and keyboard accessible. On phones, matchup reports open as full-height dialogs with a sticky top bar/Close button, and the installed PWA reserves space for mobile navigation and bottom device safe areas. The view switcher also updates active navigation states and scrolls to the top when switching views.

There is no active subscription, billing or paywall. The Pro tab is currently an analytics preview; promotion copy explicitly says Explore Pro rather than claiming access must be purchased.

## Google search discovery and SEO

The homepage contains a descriptive page title, meta description, canonical HTTPS URL, social preview metadata, schema.org WebSite JSON-LD, and a readable paragraph describing the available NFL analytics. Root-level `robots.txt` permits indexing and advertises `sitemap.xml`, which includes only the canonical homepage. The Pro view is currently a JavaScript hash state (`#pro`), not a distinct crawlable URL, and therefore is not listed separately in the sitemap.

**To submit:** After verifying that the live Cloudflare site serves the latest version, open Google Search Console (https://search.google.com/search-console), add a **URL-prefix property** for `https://gridiron-intel.vtgrdinich.workers.dev/`, verify ownership using the verification method offered by Google, submit `https://gridiron-intel.vtgrdinich.workers.dev/sitemap.xml` under **Sitemaps**, then inspect and request indexing of `https://gridiron-intel.vtgrdinich.workers.dev/`. Verification must be completed by a site owner. These actions cannot be completed by committing to GitHub alone. Indexing and search placement are determined by Google and are not guaranteed.

Deployment caution: GitHub commits and passing statistics refresh actions do not prove Cloudflare Workers has published the latest site files. Check the live `/robots.txt` and `/sitemap.xml` URLs and Cloudflare deployment status before Search Console submission.

## Cloudflare Workers deployment setup (required for live Search Console verification)

This repository now includes `wrangler.json` and `scripts/build-site.mjs`, which copies the public website into `dist/`. The deploy bundle includes `index.html` (Google verification meta tag), `sitemap.xml`, `robots.txt`, JavaScript/CSS, icons and published JSON statistics. It excludes GitHub scripts and other repository internals.

For Cloudflare Workers Builds: connect GitHub repository `ChuyChente/-gridiron-intel`, production branch `main`, root directory `/`, Worker name `gridiron-intel`, build command `npm run build`, deploy command `npx wrangler deploy`. Ensure Git integration has the repository access it requires and that the builds produce a **deployment**, not merely a preview/version upload. If the Worker was originally created manually, verify carefully that attaching the Git integration to this existing Worker is supported and does not overwrite custom Worker routing/code you wish to preserve.

After the production deployment, test (in a private browser window):
- `https://gridiron-intel.vtgrdinich.workers.dev/` (View Source should contain the exact Google verification meta tag)
- `https://gridiron-intel.vtgrdinich.workers.dev/sitemap.xml` (XML, HTTP 200)
- `https://gridiron-intel.vtgrdinich.workers.dev/robots.txt` (plain text, HTTP 200)

Then click **Verify** in Google Search Console. The GitHub repository and GitHub stats workflow alone do **not** deploy this website. Until Cloudflare uses this new build configuration and deploys it, Search Console verification will still fail.

## Featured Matchup: expanded free weekly preview

The Featured Matchup on the public homepage is now a distinctly richer editorial feature than regular game cards. It retains matchup records, kickoff, game status and three season-to-date players to watch, and adds:

- **Why this game**: identifies same-division games or two winning-record teams when supported by the available scoreboard record, otherwise explains the published selection rule (upcoming first, highest combined win percentage).
- **Key statistical battles**: compares offensive sacks allowed with opponent defensive sacks made; interceptions thrown with defensive interceptions forced; QB passing yards and RB rushing yards allowed per game, using the published snapshots when available.
- **Recent form**: each side's most recent five verified completed regular-season results prior to the featured matchup, fetched from ESPN team schedule data.
- **Head-to-head history**: up to three verified earlier meetings from the selected season and the preceding two regular seasons via ESPN team schedules.

The expanded data only appears inside the Featured Matchup. Ordinary game cards remain quick and tappable. Older-week previews do not misuse later-week aggregate defensive statistics, and missing schedule comparisons are explicitly identified as unavailable. These historical comparisons are descriptive and not forecasts. ESPN's site API is unofficial and historical schedule availability may vary.
