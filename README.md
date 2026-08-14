# Battleship vs AI

A polished, browser-based game of Battleship for one human player against a
computer opponent that hunts your fleet down. Built with React, TypeScript and
Vite, with the game rules written as pure functions that are unit tested
independently of the interface.

- **Play it:** https://joshcohen615.github.io/battleship/
- **Repository:** https://github.com/joshcohen615/battleship
- **Bug log:** [BUGS.md](BUGS.md)

![The game mid-battle: the player's fleet on the left, enemy waters in the middle, battle log and legend on the right](docs/screenshot.png)

<details>
<summary>Mobile layout</summary>

![The same game on a narrow phone-sized screen, with the boards stacked vertically](docs/screenshot-mobile.png)

</details>

## Features

- Standard 10×10 board with the classic five-ship fleet: Carrier (5),
  Battleship (4), Cruiser (3), Submarine (3), Destroyer (2).
- Manual placement with a live preview under the cursor: green where the ship
  fits, red with an ✕ where it does not. Rotate with the **Rotate** button or the
  **R** key, or fill the board instantly with **Randomize**.
- Placement is validated — ships can never overlap or hang off the board — and
  refusals are explained in plain language in the status line.
- The AI fleet is placed at random, and its ships stay hidden until they sink.
- Alternating turns with a short, readable pause before the AI fires.
- Hits, misses, sunk ships, whose turn it is, the per-ship fleet status, a battle
  log and the winner are all displayed.
- **Restart game** at any point returns to placement.
- Responsive layout: three columns on the desktop, stacked on a phone.

### Accessibility

- Every cell is a real `<button>` with a descriptive label such as
  "E5, hit on your Cruiser" or "D3, not fired at yet — fire here".
- Full keyboard play: **Tab** to a board, arrow keys (plus **Home**/**End**) to
  move, **Enter**/**Space** to place or fire, **R** to rotate while placing.
- Colour is never the only signal — misses show `•`, hits `✕`, sunk ships `☠`,
  and sunk cells also carry a stripe pattern.
- Status changes are announced through a polite live region; the result is
  announced as an alert.
- Visible focus outlines and a `prefers-reduced-motion` fallback.

## Technology

| Purpose        | Choice                                             |
| -------------- | -------------------------------------------------- |
| UI             | React 19 + TypeScript (strict)                     |
| Build / dev    | Vite 8                                             |
| Tests          | Vitest 3, jsdom, React Testing Library, user-event |
| Lint           | oxlint                                             |
| CI / hosting   | GitHub Actions → GitHub Pages                      |

## Local setup

Requires **Node.js 22.12.0** (the version in [`.nvmrc`](.nvmrc); older versions
break the test runner — see Bug 6 in [BUGS.md](BUGS.md)).

```bash
nvm use          # or install Node 22.12.0 another way
npm install
npm run dev      # http://localhost:5173/battleship/
```

Other scripts:

```bash
npm test         # unit and interface tests
npm run test:watch
npm run lint     # oxlint
npm run typecheck
npm run build    # production build into dist/
npm run preview  # serve the production build
```

## Tests

`npm test` runs 63 tests across five files:

| File                             | Covers                                                                                                        |
| -------------------------------- | ------------------------------------------------------------------------------------------------------------- |
| `src/game/board.test.ts`         | Placement validation, out-of-bounds and overlap prevention, removal, 300 seeded random fleets, hidden rendering |
| `src/game/attack.test.ts`        | Hit and miss detection, sinking, duplicate shots, off-board shots                                              |
| `src/game/ai.test.ts`            | Never repeating a shot (60 simulated games), parity hunting, targeting after a hit, queue clean-up on a sink   |
| `src/state/gameReducer.test.ts`  | Placement feedback, start gating, turn alternation, win and loss detection, restart                            |
| `src/App.test.tsx`               | Rendering both boards, placing by clicking, invalid-placement feedback, **R** to rotate, a full turn exchange, restart |

## How the AI plays

The AI has two modes and never fires at the same square twice.

1. **Hunt.** With no live leads it picks a random untried square on a
   checkerboard pattern (squares where row + column is even). Because the
   smallest ship is two cells long, every ship must touch at least one of those
   squares, so this finds ships roughly twice as fast as firing blindly.
2. **Target.** After a hit, the four squares above, below, left and right of it
   are queued. Once two hits line up, the queue prefers squares that continue
   that line, so long ships are finished off quickly instead of being nibbled at
   from all sides.

When a ship sinks, only the hits belonging to *that* ship are cleared. Queued
squares are kept if they still sit next to a hit on another ship that is still
afloat — otherwise a lucky sink would throw away a genuine lead on the ship next
door. There is a test for exactly that case.

The AI never inspects the player's board — it only ever sees the result of its own
shots, the same information a human opponent gets.

## Project structure

```text
src/
  game/      # pure rules: types, constants, board, attack, AI, seeded RNG
  state/     # gameReducer (pure state machine) + useGame React binding
  components/# presentational components: Board, Cell, PlacementPanel, …
  styles/
```

The `game/` and `state/` folders import nothing from React, which is why the
rules can be tested directly and quickly.

## Known limitations

- The game is not saved: refreshing the page starts a new game.
- Placement is click-to-place (with a preview) rather than drag-and-drop.
- No difficulty settings, sound, animation of shots, or two-player mode.
- The AI's hunting pattern is fixed; it does not reason about which ships remain
  afloat to rule out squares that are too tight for them.
- The board is fixed at 10×10 with the classic fleet.
