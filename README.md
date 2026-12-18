# Ashland Aura Farming

A winter game designed by a 5th grade class at Ashland Elementary. It uses the
same school floor layout as Ashland the Game.

Walk around the frozen school, finish tasks to fill the **AURA METER**, and when
it reaches MAXIMUM, go tell **Mrs. Walker**. You can never lose.

## How to play

Open `index.html`, or serve the folder (`python3 -m http.server`) and open it
in a browser. Works with a keyboard or a touch screen.

| Action | Keys |
|---|---|
| Walk | Arrow keys or WASD |
| ENTER (talk, pick, throw snowballs) | Enter or Space (the ENTER button on a tablet) |
| Run | Hold Shift |
| Sound on/off | M or the music-note button |
| Walk somewhere / talk to someone | Click or tap them. The player walks over and starts talking. |

A yellow arrow points toward the next task (students can still go anywhere). A clock
runs until they tell Mrs. Walker; then they enter 3 initials and their time goes on the
leaderboard (the top 500, 20 per page), which is also on the title screen. Blocked initials are listed in `BLOCKED`
in `js/aura-main.js` and again in the Firestore rules (kept in the whereswaldo repo,
because both games share the `ashlandthegame` Firebase project).

Progress saves in the browser, so a student can close the tab and keep going later.

## What the class asked for, and where it is

| Idea | In the game |
|---|---|
| Collect Aura | The AURA METER on the right. It is full at 600 aura; the whole game holds about 1200, so nobody has to finish everything. |
| Steal the Pickle from an Elf | Dill the Elf has the Golden Pickle in the gym (lower floor). |
| Cartwheel battle, then snowball battle | Beat Twirl at cartwheels, then Dill's Snowball Squad. |
| Volcano | Mount Cocoa, a hot cocoa volcano, out the front doors. |
| Lose enough, throw snowballs at elves | 3 wipeouts unlocks Snowball Frenzy (Flurry the Elf runs it after that). |
| Giant Elf boss is Mr. Richards | Behind the Giant Door. Fill his Jolly Meter to shrink him back. |
| Jerry III | Room 217, Weight Lifting Battle. |
| Mr. Piercey | Also in Room 217. Gives a one-time aura bonus. |
| Comet the silver hedgehog | By the front doors. Talk to him for hints. |
| SUS Guy | Cafeteria. He makes it rain sweets. |
| Skaters | Gliding around the icy hallways and the pond. |
| Giant Door | On the far side of Mount Cocoa. The pickle is the key. |
| Light Bulbs | 12 to find. Each one switches on more hallway string lights. |
| Weight Lifting Battle | Jerry III. |
| Super Sonic Snowballs | Tag 5 elves to charge one up. |
| Raining Sweets | SUS Guy's game, and the last part of the Giant Elf showdown. |
| Hidden items | Power Mittens (stronger snowballs) and Cocoa Mugs (more warmth). Look for a tiny sparkle. |
| Find the Cats | Whiskers the elf in the library lost six cats. |
| (Easter egg) Santa Skeleton | Click a desk in Mr. Richards' room (216). +20 aura the first time. |
| (Joke) Clicking walls | "That's a wall." ... "Despite how hard you try, it's still a wall." The 11th click gives 1 aura. |

## Files

- `js/tiles.js`, `sprites.js`, `rooms.js`, `room-overrides.js`, `maps.js`: the
  school layout, copied from Ashland the Game. To pick up layout changes, copy
  those five files over again.
- `js/aura-*.js`: this game. `aura-main.js` has the story and all the words
  characters say; `aura-games.js` has the battles; `aura-world.js` decides
  where everything is placed; `aura-art.js` is the pixel art.
