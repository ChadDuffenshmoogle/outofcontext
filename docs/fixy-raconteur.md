# Fixy Raconteur (name pending)

Design notes and the owner's preferences for the Fixy Raconteur game in this fork. Read this before
changing the game, its replay, or its example stories. Everything here was asked for explicitly;
if a change would break one of these points, check with the owner first.

Code: `core/games/fixy.ts` (server rules), `client/src/games/fixy/` (screens),
`client/src/locales/<lang>/game-fixy.json` (all wording, English copied to the other languages),
`client/src/games/fixy/previewExamples.ts` (example structure) and its test.

## The game

- Every player starts a story. Each round the stories rotate one seat; with rounds up to the number
  of players nobody sees a story twice, so the ending surprises everyone. More rounds than players
  is allowed (the stories come back around).
- On your turn you see the whole story and can insert text anywhere, including in the middle of a
  word. You can never delete anyone else's text. Your own text from this turn can be edited until
  you submit; after that it is locked for good.
- Limits are typed numbers, not dropdowns: turn time in seconds (0 = none), words per turn
  (0 = none), characters per turn (1-500). 500 characters per turn is a hard cap regardless.
  Longer stories get 15 extra seconds per 500 characters of reading time.
- While editing, text new since you last saw the story is highlighted, and your own additions are
  highlighted in another colour. When time runs out, what you typed is submitted automatically.
- A player who leaves mid-game: their story is parked and skips rounds rather than stalling.
- No voting.

## The replay

- A Replay setting (on by default) turns it off entirely; off goes straight to the stories.
- Nothing animates until the host presses Play, one story at a time; everyone watches the same
  story at the same moment. Stories stay hidden until played. Host also gets Next and Skip. If the
  host is away, any player can press Play so the game cannot get stuck.
- Each round's text types itself in, in reading order, with a thin blinking caret where the typing
  is. The caret takes no width.
- Nothing may give away where text is about to appear: an insertion that has not started typing
  renders nothing at all, and there are no rounded corners, outlines or gaps in the highlight.
- Colours belong to the player, never to the order they wrote in: the same player has the same
  colour in every story, in the replay and in the results.
- At the end every story is listed with a Copy button, Copy All, and Show Authors (same colours
  and legend as the replay).

## Headings

- Wherever "Fixy Raconteur" is a heading, a small grey "(name pending)" follows it
  (`titleNote` in the locale file; delete that key to remove it).

## The example replay (lobby and How to Play)

Shown right under the game's one-line description in the lobby and on the How to Play page. It
loops: a random example each time, never the same one twice in a row. Small, subtle pause and next
buttons sit beside it (next skips to another random example).

Example stories must follow all of these:

- Four made-up players per example. The first three have names starting with A, B and C, different
  in every example. The fourth is always Toby.
- Voices: A is plain and spare. B adds sensory detail. C is lyrical. All three write well; they are
  professional writers with slightly different styles, not professions.
- Toby writes in his own style: lowercase, random CAPS, typos, ASCII emoticons like `:)`, `>:/`,
  `;D`, eccentric asides, but always readable. Model: cheerful, oblivious, self-centred non
  sequiturs ("i would know", "RUDE", "ur welcome"). Never copy any real person's text.
- Stories make sense and are interesting, not funny. Toby is the only comic relief.
- Nothing is a plain append. B inserts mid-sentence. Every one of C's insertions is a real mid-word
  split: it lands strictly inside a word, and the result could not be made by typing at either edge
  of that word (so "no|thing" to "no voices, no music, nothing" does not count; "c|at" to "chocolate
  fountain that" does). C's splits should be creative, and C sometimes makes several.
- Toby's lines tend toward the end: usually appended after the story or tucked in just before the
  final full stop, occasionally mid-story.
- Players sometimes make several insertions in one turn. At least one example has four insertions
  from each of B, C and Toby (the ferry story).
- Every stage of every example must read sensibly (except where the point is that it does not, see
  below).

The keyboard-mash example (example 10):

- Toby writes first: a long keyboard-mash with nonsense punctuation, ending in exactly
  `q2=+Wq~)><^3pO54dsoooooooooooooo toby rocks!` (the owner's string).
- A, B and C each work through the whole thing and do about the same amount of typing. A and B both
  fail to make it make sense; only C's round does.
- Every change must be motivated. Players only type words they mean; every leftover error comes from
  someone misreading Toby's letters (A guesses "clng" is "cling"), never from a typo in someone's own
  new words. Nobody leaves something they obviously could have fixed.
- Toby's symbols and o's must genuinely be made sense of, not just quoted.
- A, B and C type at about real-time speed in this example, with a longer pause after Toby's mash
  and at the end, so people can follow it.

## Repo rules that apply

- No decorative unicode anywhere (see `.claude/CLAUDE.md`); examples are ASCII only.
- All copy is translated: example words live in `preview.examples.eN`, names in
  `preview.names.eN`. Locale files hold strings only; numbers and structure go in code
  (a number in a locale file crashed the whole site once).
