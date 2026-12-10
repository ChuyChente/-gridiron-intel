# Gridiron Intel

A mobile-friendly NFL matchup analytics dashboard.

## First working release

- Automatically detected NFL season, week and postseason round
- Automatic weekly scoreboard requests to ESPN's public feed
- Player Leaders page with season-long passing, rushing, receiving and defensive categories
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

## Player Leaders

Open the **Player Leaders** navigation tab, or visit the site's `#leaders` link. Rankings are requested from ESPN's unofficial season-leaders feed. If ESPN is unavailable, the page displays a clear error and offers an external ESPN stats page rather than inventing rankings. The Players Leaders section is intended to refresh when opened and when refreshed manually.
