/* Ashland Aura Farming - the only two grown-ups in this game.
 * maps.js reads G.TEACHERS while it builds the school, so this has to load
 * before it. Everybody else in the building is an elf, a skater, a cat...
 */
var G = window.G = window.G || {};

(function () {
  G.TEACHERS = {
    'm-walker': {
      name: 'Mrs. Walker',
      sprite: G.Sprites.cfgFrom({ style: 1, skin: 0, hairColor: 2, outfit: 11, glasses: false })
    }
  };
  // Mr. Piercey is in his own room, 217, cheering on the weight lifters.
  G.PIERCEY = {
    name: 'Mr. Piercey',
    sprite: G.Sprites.cfgFrom({ style: 0, skin: 0, hairColor: 1, outfit: 4, glasses: false })
  };
  // Mr. Richards is the GIANT ELF. He lives behind the Giant Door, not in a
  // room, so he is not in G.TEACHERS (maps.js would put him in room 216).
  G.RICHARDS = {
    name: 'Mr. Richards',
    sprite: G.Sprites.cfgFrom({ style: 3, skin: 5, hairColor: 0, outfit: 0, glasses: false })
  };
})();
