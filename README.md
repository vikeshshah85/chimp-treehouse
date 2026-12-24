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
node tools/run-checks.mjs       # every check, several sections at a time (add letters to run only some, such as X Y Z)
```

A play-through can be split so that the parts run side by side: `node tools/playtest.mjs duo --places=snow,tale:buggy`.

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

Every spoken line lives in `src/content/lines.ts`, except the island's stories, which keep their own.

## Add a story to the island

Make a folder in `src/stories` with two files, and the island finds it by itself:

- `lines.ts`: what is said (`lines`), and what the grown-up reads on the last card (`shown`)
- `story.ts`: the picture, the creatures, what they remember next time, and what happens (`story`)

`src/scenes/story.ts` has the helpers a story is told with (listen, swap, invite, cheer). `src/stories/buggy` is the example. Then run `npm run voice` and add its scene, `tale:<folder>`, to the list in `tools/playtest.mjs`.

## Publishing to Cloudflare

The game can also be published on Cloudflare, in addition to GitHub Pages, so that it can sit behind a login. All paths in the build are relative, so the same source works under a GitHub Pages sub-path and at the root of a Cloudflare address. `wrangler.jsonc` tells Cloudflare to publish the built `dist/` folder as plain files, and `.node-version` pins Node 20, the same as the GitHub workflow.

Cloudflare connects to the GitHub repository and builds on every push to `main`. In the dashboard: Workers & Pages, Create, import the repository, then on "Set up your application":

- Project name: `chimp-treehouse` (it must match `name` in `wrangler.jsonc`)
- Build command: `npm run build`
- Deploy command: `npx wrangler deploy`
- Path: `/`
- **Protect with Cloudflare Access: ON**, if the site is to be private. Without it the site is public from the first deploy.
- Build variable: `PWA_USE_CREDENTIALS` = `1` (lets the installable-app manifest load behind the login; it does nothing otherwise)

After the first deploy, check in a private browser window that the address asks you to sign in, and in Zero Trust, Access, that the application's policy allows only your email address. Check a preview address too. The GitHub Pages copy stays public regardless; to have only the private site, unpublish GitHub Pages in the repository's settings.

The dashboard's wording changes now and then; if a screen differs from this, go by the screen.

## Credits

Scenery and villagers: generated illustrations. Picture icons: Twemoji (CC-BY 4.0). Font: Andika (SIL OFL). Island music: made with ElevenLabs Music.
