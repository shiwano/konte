# Kling 4.5

## Prompt Shape

```
[Who], [where], [doing what] in one sentence.
0–4s: [framing and camera move]. [One main action.] [How the beat ends.]
4–9s: [next move, or "hard cut to" a framing]. [Action.] [Ending.]
Look: [light, color, texture]. Sound: [ambience, foley]. No music.
```

- Write beats in screen order, one main action each, ending where the next begins. A short shot is one beat, in prose.
- The ranges cover the whole take — a story that runs out early leaves the model to fill the rest.
- Say "one continuous shot", or write "hard cut to …" at the second it falls on.
- Name the camera even when it holds — "locked camera".
- Describe the body, not the name of the move — "the knees bend, the heels leave the floor last". A small change in the eyes or mouth reads better than a named emotion.
- Describe a person or prop once, in full, and call it by the same name in every beat.
- Length and ratio written in the prompt are ignored.

## Pinned frames

- `startImage` alone: write only what moves.
- Both: write the change between them, one the action can complete in the shot's length.
- `endImage` alone: write what leads up to it, and close on "ends as in @image_2".

## Sound

- Every take carries audio; no input turns it off.
- Name each sound at its event. Close on `No music.` where the piece has its own bed.
- A line goes in double quotes, with its speaker, language and accent — `The old potter says in Japanese, "できたよ。"` — in the language's own script. Lead every line with its own speaking verb (says, asks, replies, whispers, shouts, sings); lettering in the frame takes `reads "OPEN"`.
- Speech starts 1.5–3s into its beat; allow another 2–3s per sentence. A line cut off at the end needs an earlier start or a longer shot.

## Cost ladder

- Open at `resolution: "480p"` — `"1080p"` once the prompt holds. The 1080p take is a new draw: whatever has to survive it is written in the prompt.
- Leave `duration` unset in a shot — konte passes the shortest length that holds it.

## Avoid

- Negative text — the model has no negative input; phrase every exclusion as what fills the space instead. `No music` is the one negation the prompt check takes.
