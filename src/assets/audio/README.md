# Audio

## title-theme.mp3

"After School Alchemy", the title screen's theme. Nick generated it with Google
Gemini (Dec 10 2026) from a prompt asking for a seamless 30 to 60 s chiptune loop.
Gemini's file was 63.4 s, 192 kbps stereo: about 60 s of music, a decay, then
3 s of silence, with true peaks at +0.2 dBFS. Its own end does not loop.

What was done to it (scripts are not kept; the steps are simple to repeat with
numpy and ffmpeg):

- Tempo measured at about 126 BPM. A spectral search found the passage at
  8.06 s repeating at 49.34 s (similarity 0.64, where 99 % of position pairs in
  the track score under 0.42). Both points sit on a note onset.
- Cut at 49.343 s. The last 80 ms before the cut are an equal-power crossfade
  into the 80 ms before 8.058 s, so the jump back lands mid-phrase without a click.
  Half a second of what follows the loop start is kept after the cut, so the
  loop end is never past the end of a decoded buffer.
- The original's 1350 samples of lead-in silence were trimmed.
- Folded to mono (the left and right channels correlate at 0.998), turned down
  3.2 dB (peaks now -2.4 dBFS, -17 LUFS mono), and encoded with LAME VBR -V6:
  about 67 kbps, 419 KB.

Loop points live in `TITLE_THEME_TIMING` in `src/music.ts`: loopStart 8.027392 s,
loopEnd 49.312381 s (41.285 s loop), onset 472 samples at 44.1 kHz. If the file is
ever re-encoded, keep those numbers in step.

Usage terms: Google's generative AI terms say Google does not claim ownership
of what you generate; check the terms for the Gemini plan used before publishing.
Lyria output carries an inaudible SynthID watermark.
