# Zonos 2

## Script Shape

Write clean, speakable prose with real punctuation:

```
She read the last line twice, then closed the book. It was already too late.
```

- Punctuation drives prosody — `…` adds hesitation, `—` breaks a thought, `!`/`?` shape intonation.
- Pre-expand numbers, currency, dates, abbreviations to spoken form ("$1,000" → "one thousand dollars").
- Nothing but the words — a stage direction in the `script` is read aloud.

## Language

- Inferred from the `script`; there is no language input.
- English, Mandarin and Japanese are the model's strongest tier; Korean, Russian, Italian, Portuguese, French and Spanish the next.
- Mixed scripts in one line read unevenly — split them.
- A wrong accent or intonation moves with the seed — reroll before respelling.

## The Reference Clip

- 5–30 seconds of clear, single-speaker speech; past 60 seconds the clip is cut.
- Whatever is in the clip clones — music, room tone and reverb come across as part of the voice.
- Accent and delivery follow the clip more than the `script`.
- `cleanSpeakerBackground` asserts the clip is noise-free — leave it off for any audible room tone, or the model treats the noise as intended.
- A clip designed by a voice-design model works — a mispronunciation in the sample does not carry.

## Length

- One or a few sentences per generation. Split longer narration at sentence boundaries, then stitch in the composition.
- `maxTokens` is a ceiling — the 1024 default caps a take near 12 seconds. Raise it only when a long line comes back cut off.
- `repetitionPenalty` above 1.0 breaks a stutter or a trailing hum at its source; the default 1.2 already leans that way.

## Avoid

- Negative text — the model takes none; steer by rewriting the `script` or changing the reference clip.
- Rerolling to fix the voice — the seed varies delivery, not the speaker; change the clip.
