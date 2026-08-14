# Bugs found while building this game

This is a running record of the real problems hit while building and testing
Battleship vs AI. Nothing here is invented, and each entry is written for a
reader who does not code. Four of the bugs (1, 2, 8 and 9) can be checked by
anyone in the browser; the rest were problems with the build, test and
deployment tooling that a player would never see, but they stopped the project
from being verified or published.

---

## Bug 1 — The fleet list claimed ships were on the board before they were placed

**What you would see:** On the opening screen, before placing a single ship, the
"Your fleet" panel listed all five ships as "5/5 afloat", "4/4 afloat", and so
on. It looked like the fleet was already deployed even though the board was
empty and the panel on the right still said "5 ships still to place".

**What should happen:** Before a ship is placed, it should be described as not
yet placed. Only ships actually on the board should report how much of them is
still afloat.

**Why it happened:** The fleet panel asks the board for each ship. When a ship
has not been placed yet, the board has nothing to return. The panel treated that
"nothing" as "undamaged" and printed the ship's full length as afloat, instead of
treating it as "this ship is not on the board yet".

**What was changed:** The fleet panel now distinguishes three states instead of
two: sunk, afloat (only when the ship really is on the board), and "Not placed".

**How it was tested:** A new automated test renders the game, checks that all
five ships read "Not placed", clicks A1 to place the Carrier, and then checks
that four ships still read "Not placed" while the Carrier reads "5/5 afloat".
Also confirmed by eye in the browser.

**Where:** commit `e854583` — "fix(ui): show unplaced ships as 'Not placed'
instead of afloat"; test: `src/App.test.tsx` → "reports ships as not placed until
they are on the board".

**You can reproduce it:** Not any more, but before the fix you only had to load
the game and look at the "Your fleet" panel before placing anything.

---

## Bug 2 — Clicking the enemy board during the AI's turn silently did nothing

**What you would see:** The AI waits about two-thirds of a second before it
fires, so it is easy to click your next target too early. Those clicks did
absolutely nothing: no shot, no marker, no message. During manual testing three
quick clicks in a row produced only one shot and no hint about why the other two
were ignored, which made the board feel broken or unresponsive.

**What should happen:** Firing out of turn must be refused — that part was
correct — but the game should say why, so the click does not look lost.

**Why it happened:** The game rules deliberately reject a player shot when it is
not the player's turn. The rejection returned the game state completely
unchanged, and the status line only ever changes when the state changes, so there
was nothing for the player to read.

**What was changed:** The shot is still refused, but the game now also updates
the status line to "Hold fire — the AI is still taking its turn." Nothing is
fired and no turn is used up.

**How it was tested:** An automated test fires once, then fires again while it is
the AI's turn, and checks that no new shot was recorded, the turn did not change,
and the status message appears.

**Where:** commit `64e91c3` — "fix(state): explain ignored shots fired during the
AI's turn"; test: `src/state/gameReducer.test.ts` → "explains, and fires nothing,
when the player clicks during the AI's turn".

**You can reproduce it:** Fire at any enemy square and immediately click a
second square. Before the fix nothing happened; now the status line explains it.
This fix was only half of the story — see bug 8, where hand-testing the live site
showed the message still never reached the screen.

---

## Bug 3 — The production build failed once the test settings were added

**What you would see:** Nothing as a player — the app could no longer be built
for release, which means it could not be deployed.

**What should happen:** `npm run build` should produce the files that get
published to GitHub Pages.

**Why it happened:** The test settings were put in the same configuration file
Vite uses to build the app. The build tool and the test runner are currently on
versions that describe that file in incompatible ways, so the build refused the
file with "Object literal may only specify known properties, and 'test' does not
exist".

**What was changed:** The test settings were moved into their own file
(`vitest.config.ts`) and the build configuration was left alone. Both tools were
then happy.

**How it was tested:** `npm run build` and `npm test` were both run again and
both passed; the same two commands now run on every push through GitHub Actions.

**Where:** commit `4bc13da` — "feat(ui): playable, accessible interface for both
boards" (which introduced `vitest.config.ts`).

---

## Bug 4 — The test suite would not start at all ("Cannot find native binding")

**What you would see:** Nothing as a player. `npm test` crashed immediately
without running a single test, so the game could not be verified.

**What should happen:** The tests should run.

**Why it happened:** A known flaw in the package installer (npm) can leave out a
platform-specific piece of the build tool when the installation is interrupted or
partially cached. The tool then cannot find its own compiled component.

**What was changed:** No application code. The installed packages were deleted
and reinstalled cleanly (`rm -rf node_modules package-lock.json && npm install`),
which restored the missing piece.

**How it was tested:** `npm test` then ran the whole suite successfully, and the
CI workflow installs from scratch on every push, so the problem cannot hide
locally.

---

## Bug 5 — One user-interface test hung and timed out instead of finishing

**What you would see:** Nothing as a player. The automated check for "player
fires, then the AI fires back" never completed and failed after five seconds.

**What should happen:** The test should simulate the AI's short thinking pause
and finish in well under a second.

**Why it happened:** The test froze the clock so it could skip the AI's delay
instantly, but the library that simulates real typing and clicking also waits on
that same clock. Each side ended up waiting for the other.

**What was changed:** The test no longer freezes the clock. It clicks normally
and simply waits for the status line to say "Your turn" again, with a generous
time limit.

**How it was tested:** The test now passes in under a second, and it still proves
the AI took its shot: exactly one incoming mark appears on the player's board.

**Where:** `src/App.test.tsx` → "randomizes a fleet, starts the battle and takes
alternating turns".

---

## Bug 6 — Tests crashed depending on which version of Node.js was used

**What you would see:** Nothing as a player. Running `npm test` in a fresh
terminal crashed with a long error about `require() of ES Module ... not
supported` and reported "no tests" — even though the identical command had passed
minutes earlier.

**What should happen:** The tests should behave the same way for everyone.

**Why it happened:** Two versions of Node.js were available on the machine (20
and 22). One of the testing libraries only works on Node 22 or newer. Whichever
version happened to be first in the terminal decided whether the tests ran or
crashed.

**What was changed:** The required version is now recorded in the project itself
(`.nvmrc` → `22.12.0`), the README tells contributors to use it, and the GitHub
Actions workflows read that file so CI always uses the same version. The README
also documents it under local setup.

**How it was tested:** With Node 22.12.0 the full suite passes (63 tests); the
GitHub Actions "CI" run for this branch passes lint, typecheck, tests and build
using the version from `.nvmrc`.

---

## Bug 7 — The first GitHub Pages deployment failed: the site had never been switched on

**What you would see:** The live game link returned a 404, because nothing had
been published yet.

**What should happen:** Pushing the branch should build the game and publish it
to `https://joshcohen615.github.io/battleship/`.

**Why it happened:** GitHub Pages has to be switched on for a repository before
anything can be published to it. The automated deployment tried to switch it on
itself and was refused ("Create Pages site failed. Error: Resource not accessible
by integration"), because the credentials this project's automation runs with are
not allowed to change repository settings — only a repository owner can.

**What was changed:** No application code. The deployment workflow
(`.github/workflows/deploy.yml`) builds the game and publishes it, and also
copies `index.html` to `404.html` so that refreshing any address under
`/battleship/` loads the game instead of a GitHub 404 page. The one-off setting
change (Settings → Pages → Source: **GitHub Actions**) has to be made by the
repository owner.

**How it was tested:** Once Pages is enabled, the deployment workflow is re-run
and the published URL is loaded in a browser, including a hard refresh, and the
browser console is checked for errors.

**Status:** fixed. The repository owner set Settings → Pages → Source to
**GitHub Actions**, the deployment ran, and the game is live at
https://joshcohen615.github.io/battleship/ — including after a hard refresh.

---

## Bug 8 — The "Hold fire" message from bug 2 never actually appeared on screen

**What you would see:** Fire at a square, then immediately click a second square
while the AI is thinking. The second click was correctly ignored, but the status
line still read "AI's turn — you missed at A5. The AI is taking aim." The
explanation added in bug 2 was never shown, so from the player's side the click
still looked lost.

**What should happen:** The status line should say "Hold fire — the AI is still
taking its turn."

**Why it happened:** Bug 2 was fixed in the game rules, and an automated test
proved the rules produced the message. But the screen never asked for it: while
it was the AI's turn the enemy board was switched off, so clicking a square did
not reach the rules at all. The fix was correct and unreachable at the same
time — which is exactly why the game had to be tested by hand as well as by
automated tests.

**What was changed:** The enemy board now passes clicks through to the game
rules for as long as a game is in progress, instead of only during the player's
turn. The rules still refuse the shot; they simply now get the chance to say so.
The board is still shown and announced as not-your-turn, so nothing about the
visual or screen-reader cues changed.

**How it was tested:** A new automated test plays a shot and then clicks a
second square during the AI's pause, and checks both that the message appears
and that the second square was not fired at. The test was confirmed to fail
against the old code and pass against the new code, then re-checked by hand on
the live site.

**Where:** test: `src/App.test.tsx` → "answers a shot clicked during the AI turn
instead of staying silent".

**You can reproduce it:** Fire at any enemy square and immediately click a
second one. You should now read "Hold fire — the AI is still taking its turn."

---

## Bug 9 — A rejected placement outline stayed on the board after restarting

**What you would see:** While placing ships, holding the cursor over a spot that
does not fit shows a red outline with an ✕. If you then restarted the game (or
pressed "Play again" after a result), the fresh, empty board still showed that
red ✕ in the old spot. It disappeared as soon as you moved onto any other
square, but until then a brand-new board looked like it was already rejecting a
placement.

**What should happen:** Restarting should clear the board completely, including
the placement outline.

**Why it happened:** The outline is drawn wherever the game thinks your cursor
is. That "where the cursor is" note is normally cleared when you move away, but
restarting does not move the cursor and does not produce a new cursor event, so
the game kept the old position and drew the outline against the new empty board.

**What was changed:** Restarting now clears the remembered cursor position at
the same time as it resets the game, so no outline can survive a restart.

**How it was tested:** A new automated test puts the cursor on an invalid spot,
confirms the rejected outline is drawn, restarts the game, and confirms the
outline is gone. It was confirmed to fail against the old code and pass against
the new code, then re-checked by hand on the live site.

**Where:** test: `src/App.test.tsx` → "drops the placement preview when the game
restarts".

**You can reproduce it:** Hover the Carrier over a square near the bottom-right
edge until the red ✕ appears, then press "Restart game". The new board should be
completely clear.
