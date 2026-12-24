import { LINES, SHOWN, type Voice } from '../content/lines';
import type { Story } from '../scenes/story';

/**
 * The island's stories. Each one is a folder with two files, and nothing else has to be edited:
 *   <id>/lines.ts   what is said (`lines`) and what the grown-up reads on the last card (`shown`)
 *   <id>/story.ts   what happens (`story`)
 * tools/gen-voice.mjs finds the lines the same way, so a new story is recorded like the rest.
 */
const said = import.meta.glob<{ lines: Record<string, [Voice, string]>; shown: Record<string, string> }>('./*/lines.ts', { eager: true });
for (const m of Object.values(said)) {
  Object.assign(LINES, m.lines);
  Object.assign(SHOWN, m.shown);
}

const told = import.meta.glob<{ story: Story }>('./*/story.ts', { eager: true });
export const STORIES: Story[] = Object.values(told).map((m) => m.story).sort((a, b) => a.order - b.order);
