# GS Health · Live Well Dashboard

An animated TypeScript (React + Vite) dashboard for George Steuart Health's **Live Well: Care That Lasts** employee well-being programme, published on GitHub Pages.

The dashboard is built from **`GS_Health_Live_Well_Dashboard_Data.xlsx`** in the repo root. The workbook is also published with the site and can be downloaded from the header.

## Update the data

1. Edit or replace `GS_Health_Live_Well_Dashboard_Data.xlsx`. Keep the sheet names and column headers the same.
2. Optional: set profit or turnover per year in `dashboard.config.json` (LKR, or `null` to hide it).
3. Commit and push to `main`. GitHub Actions rebuilds and redeploys the site in about a minute.

Sheets the dashboard reads:

| Sheet | Used for |
|---|---|
| Program Register | Investment, programmes, participation, feedback (by pillar, month, programme) |
| Pulse Questions, Pulse Q1 2025 … Pulse Q4 2026 | Driver scores, % favourable, eNPS, group heatmap, comments |
| Pulse Summary | Eligible headcount per quarter |
| Pulse Action Log | "You said, we did" |
| Attendance Records | Absence rate, sick days, monthly trend |

To add a new quarter, add a sheet named `Pulse Q1 2027` (same columns), and it appears automatically.

## Run locally

```bash
npm install
npm run dev      # http://localhost:5173/wellbeing-dashboard/
npm run build    # outputs dist/
```

## Deploy

`.github/workflows/deploy.yml` builds and publishes to GitHub Pages on every push to `main`.
One-time setup: **Settings → Pages → Build and deployment → Source: GitHub Actions**.

Site URL: `https://<your-github-username>.github.io/<repo-name>/`. Paths are relative, so any repo name or custom domain works.

**Getting a 404?** Check Settings → Pages → Source is **GitHub Actions**, not "Deploy from a branch". Deploying from a branch publishes the raw source, which the browser cannot run.
