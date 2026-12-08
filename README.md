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
node tools/kid.mjs anyname new solo --goal=share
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

## Credits

Scenery and villagers: generated illustrations. Picture icons: Twemoji (CC-BY 4.0). Font: Andika (SIL OFL).
