# Fish Audio Drama 3

The first take reads a 25 GB model from disk — leave it running.

## Script Shape

The line as it is spoken, with its cues written into it where they land:

```
[with barely contained anger] Why did you say nothing? [sighs] I waited, all this time.
```

- `[style]` at the start of the line sets the delivery of the whole line.
- `[sighs]`, `[laughs]`, `[pause]` put a sound or a pause exactly there.
- `<whisper>…</whisper>`, `<slow>…</slow>`, `<emphasis>…</emphasis>` shape only the words inside.
- `Direction: icy calm.` on one line, then `Line: …` on the next, gives a director's note.
- A cue is free natural language, written in English — a few words on one line, with no brackets inside.
- Text in round parentheses is spoken.
- konte reads the line with its cues cut — keep the words as `direction.ts` has them.

## Language

- Inferred from the `script`. `[language: ja]` after the line hints it and is not spoken.

## The Reference Clip

- 10–30 seconds of clean, fluent, single-speaker speech, cut between sentences.
- The take keeps the clip's pace and manner, and a cue acts on top of them.
- A take with no `referenceAudio` comes back a different person on every seed. Make a character's voice sample this way, rerolling until the voice is right, then pass the accepted sample on every line the character speaks.
- A cue on the sample's line sets whose voice it is — sex, age and pitch: `[an elderly man in his seventies with a low, gravelly voice]`.
- `thin` or `trembling` pulls a voice high — a man's voice says `low`.
- Clone an identifiable person's voice only with their consent.

## Continuing a Scene

- A line carries on the performance of the scene's last three lines before it — cue only a scene's first line and a line that turns it.
- Narration carries on from narration alone, across a change of location too, until story time jumps.

## Length

- One line per take; it ends where the speech does.
- `[audio tokens: 120]` after the line asks for a take of that many frames, 21.5 a second, and is not spoken. The words stay whole, said faster or slower.
- `shortenLongPauses` cuts the pauses a longer take is padded with — off for a line whose pause is the performance.
- A take that falls silent partway or stops early moves with the seed — reroll before rewriting.
- A line that opens on `[long pause]` can stay silent — put the pause in the composition.

## Avoid

- Negative text — the model takes none; steer by rewriting a cue or changing the reference clip.
- Speaker tags (`<|speaker:N|>`) — this adapter voices one speaker per take.
