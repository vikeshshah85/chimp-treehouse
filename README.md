# Chimp Treehouse

A private family tablet game for two young children about looking after your "chimp": the fast, feelings part of your brain. Each habit is rehearsed with the same three steps, **Stop, Hug, Choose**, and every session ends by practising "no means no" for real.

Inspired by the ideas in *My Hidden Chimp* by Prof Steve Peters. Not made or endorsed by the author or publisher. The characters, words and pictures here are original.

## Run it

```
npm install
npm run build
npm run preview      # then open the address it prints
```

Nothing is stored anywhere except on the device that plays it.

## Check it

With `npm run preview` running:

```
node tools/playtest.mjs solo    # plays the whole game with touch taps, one child
node tools/playtest.mjs duo     # two children together
node tools/checks.mjs           # grown-ups' corner, two fingers at once, hold-to-hug, dragging
```

To play it the way a child who cannot read would, from pictures and the spoken voice only:

```
node tools/kid.mjs serve                        # leave running
node tools/kid.mjs anyname new solo --goal=try
node tools/kid.mjs anyname tap 1165 580 , listen
node tools/kid.mjs report                       # touch statistics for every run in shots/kid
```

Each step prints what was said aloud and the path of a picture of the screen, with all writing turned to dots. The full list of commands is at the top of `tools/kid.mjs`.

## Voices

Lines are spoken by the tablet's own voice until recordings exist. To record them with ElevenLabs, put voice ids in `tools/voices.json`, then:

```
ELEVENLABS_API_KEY=... npm run voice
```

Every spoken line lives in `src/content/lines.ts`.

## Publishing to Cloudflare Pages

The game is also built for Cloudflare Pages (in addition to GitHub Pages). All paths in the build are relative, so the same source works under a GitHub Pages sub-path and at the root of a Cloudflare address; no base-path setting is needed. Cloudflare reads the Node version from `.node-version` (20, the same as the GitHub workflow).

Cloudflare's own Git integration does the building, so there are no passwords or tokens to keep in GitHub, and nothing extra to maintain: every push to `main` is built and published by Cloudflare.

**Important:** the Pages site is PUBLIC from the moment it is first deployed until Cloudflare Access is switched on (below). Do the two parts in one sitting. The GitHub Pages copy stays public regardless; if the aim is a site only you can open, switch GitHub Pages off once the Cloudflare copy works (repository Settings, Pages, then set the source to nothing / unpublish).

### 1. Create the Pages project

1. Sign in at dash.cloudflare.com (create a free account first if needed).
2. Workers & Pages, Create, choose the Pages tab, Connect to Git. Authorise Cloudflare to read the GitHub repository for this game (you can limit it to that one repository).
3. Pick the repository, production branch `main`, and type in:
   - Framework preset: None
   - Build command: `npm run build`
   - Build output directory: `dist`
   - Root directory: leave empty
   - Environment variable (Production and Preview): `PWA_USE_CREDENTIALS` = `1` (makes the installable-app manifest work behind Access; harmless otherwise)
4. Save and Deploy. Note the address it gives, `something.pages.dev`. The wording of these screens changes now and then; check in the dashboard.
5. Open the address and play a little to check it works. It is public until step 2.

### 2. Put Cloudflare Access in front (free plan, one-time code by email)

1. In the Cloudflare dashboard open Zero Trust. The first time, it asks for a team name and the Free plan; choose Free (Cloudflare may ask for a payment card even for free; check in the dashboard).
2. Easiest route: Workers & Pages, open the project, Settings, General, "Access policy" (Enable). This creates an Access application covering both the `*.pages.dev` address and the preview addresses. If you do not see it, use the manual route below.
3. Manual route: Zero Trust, Access, Applications, Add an application, Self-hosted. Add two public hostnames for the application: `something.pages.dev` and `*.something.pages.dev` (the second covers every preview address). Without it, preview deployments stay public.
4. Policy: action Allow; Include, Emails, and type your email address (only that one). Do not add "Everyone".
5. Login method: One-time PIN (on by default). Under the application's settings you can lengthen the session so the tablet does not ask for a code every day.
6. Check: open the address in a private browser window. It must ask for your email and send a code. Also open a preview address (Pages project, Deployments, a Preview link) and check that it asks too.

If you add a custom domain later, add it to the Access application as well.

### Limits (as of writing; check in the dashboard)

Pages allows 20,000 files per site and 25 MiB per file; this game is about 430 files, the largest 0.23 MiB. The free plan allows 500 builds a month.

## Credits

Scenery and villagers: generated illustrations. Picture icons: Twemoji (CC-BY 4.0). Font: Andika (SIL OFL).
