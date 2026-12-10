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

Loop points live in `TITLE_THEME` in `src/tracks.ts`: loopStart 8.027392 s,
loopEnd 49.312381 s (41.285 s loop), onset 472 samples at 44.1 kHz. If the file is
ever re-encoded, keep those numbers in step.

## lab-theme.mp3 (Levels 1 and 2)

"The Lab Coat Hustle", from Nick via Gemini (Dec 10 2026). The original is 67.6 s:
a quiet build of about 6 s, a full section, a breakdown from 34 to 45 s, a second
full section, and a hard stop at 64.9 s. The best repeat is 7.415 s ↔ 53.759 s
(similarity 0.60, p99 0.41), and the 50 ms loudness envelopes on either side of
both points match. The last 11 s after 53.8 s are dropped. Same treatment as
the title: 80 ms crossfade, lead-in silence trimmed, mono, -3 dB, LAME -V6.
461 KB. `LAB_THEME`: loop 7.30551 to 53.649501 s (46.344 s), onset 608 samples.

## chem-theme.mp3 (Levels 3 to 5)

"Chemistry Class Calamity", from Nick via Gemini (Dec 10 2026). The original is
66.6 s, with a hard stop at 64.0 s and peaks at +1.3 dBFS. 10.944 s repeats at
60.585 s (similarity 0.79, p99 0.44), with matching envelopes. Left and right
correlate at 0.84, so folding to mono narrows it a little. Same treatment as
the others; 516 KB. `CHEM_THEME`: loop 10.752789 to 60.393787 s (49.641 s),
onset 1432 samples.

## dash-theme.mp3 (Levels 6 to 8)

"Lab Coat Dash", from Nick via Gemini (Dec 10 2026). The original is 78.2 s,
with a hard stop at 75.5 s and peaks at +0.8 dBFS. Its repeats are weaker than
the others' (best similarity 0.52, p99 0.40). 20.790 s ↔ 64.904 s was chosen
because the loudness envelopes on either side of both points correlate at 0.94.
The lead-in is long (20.7 s) and the last 10.6 s are dropped. 555 KB.
`DASH_THEME`: loop 20.728209 to 64.8422 s (44.114 s), onset 762 samples.

## boss-theme.mp3 (Level 9 and the Brassman)

"March of the Clockwork Statue", from Nick via Gemini (Dec 10 2026). The original
is 65.5 s, with a hard stop at 63.8 s and peaks at +0.3 dBFS. 17.399 s repeats at
52.296 s (similarity 0.64, p99 0.42, envelope correlation 0.82). Both points sit
in a short quiet gap just before a hit. The gap is deeper on the loop-start side
(-40 dB against -25 dB for about 100 ms), so the join may sound like a brief breath
before the downbeat. 398 KB. `BOSS_THEME`: loop 17.313673 to 52.21068 s
(34.897 s), onset 697 samples.

## ending-theme.mp3 (after the last level is won)

"Gold Medal Experiment", from Nick via Gemini (Dec 10 2026). The original is 67.2 s,
with a hard stop at 64.5 s and peaks at +0.5 dBFS. 11.966 s repeats at 59.958 s
(similarity 0.76, p99 0.45, envelope correlation 0.90). 514 KB, played at 0.4.
`ENDING_THEME`: loop 11.879728 to 59.871723 s (47.992 s), onset 680 samples. For now
it plays during the last level's exit scene and the final results card
(`levelMusicFor` in src/tracks.ts). Move it there when the real ending scene is built.

## opening-theme.mp3 (the opening scene before Level 1)

"Safety Goggles Required", from Nick via Gemini (Dec 10 2026). It was asked for at
about 80 s, but Gemini made 179 s: a quiet start, then full from 8 s, with dips at
104-119 s and 168-176 s, and peaks at +0.8 dBFS. Nothing near 80 s is a natural
break. It plays once, not looped: the first 90 s (lead-in silence trimmed), faded
over the last 4.5 s, mono, -3 dB, LAME -V7 (a little lower than the others, for
size). 670 KB. If the scene is skipped, the music fades with it. If the scene runs
past 90 s, it finishes in silence. `OPENING_THEME` in src/tracks.ts; it is keyed
to the scene id 'intro', which PR 36's new opening keeps.

Level tracks play at 0.35 gain, the title at 0.5. A track downloads only when
it is wanted with the sound on, so a level's music is fetched when that level
starts.

Usage terms: Google's generative AI terms say Google does not claim ownership
of what you generate; check the terms for the Gemini plan used before publishing.
Lyria output carries an inaudible SynthID watermark.
