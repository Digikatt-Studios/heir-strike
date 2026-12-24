# Heir Strike: Prototype Blueprint

Working draft, December 23, 2026. Items marked *(proposed)* are starting points to test, not locked decisions.

## The pitch

A top-down multiplayer party battle arena inspired by the Game Boy Advance era of Zelda, especially The Minish Cap, with room for competitive play. You spawn somewhere random in a ruined kingdom, gather, hunt creeps, craft, grow stronger and fight your friends. The match ends in a standoff at the castle.

## Lore *(proposed)*

The kingdom once prospered, until its greedy king hoarded everything and a curse broke it. His ghost, the Cursed King, still haunts the castle and guards his blade. The players are would-be heirs, and those who fall become ghosts like him.

## Current duel build

The latest playable prototype: one player against an easier computer rival.

- Sword, shield, bow (hold to charge), 8 bombs and 5 traps, with four items equipped at a time.
- Hold V for the inventory. Slot 1 is J or left click, slot 2 is K or right click.
- Dash (about 0.65 seconds cooldown) and a stamina-based sprint.
- Facing locks while charging the bow or blocking.
- Hit effects: freeze, flash, knockback, sound, particles and screen shake.
- No backstab.

## Platform

A browser game played on PC. Players are assigned to a lobby, and each has a separate screen.

*(Proposed)* The server does not send a hidden player's identity to other clients.

## Art style

Bright GBA-style pixel art with original characters and art. All tiles come from one tileset of 32×32 tiles.

- *(Proposed)* Chunky sprites with dark outlines and saturated colors.
- *(Proposed)* A smoothly scrolling camera, 8-direction movement and 4-direction sprites.
- *(Proposed)* Clear wind-ups on attacks.

## Core rules

- Random spawn points. Some are lucky, some are not.
- Each player has 3 lives and respawns at a random point.
- You start with nothing: no sword, shield, rocks or other items. You can still move, sprint and dash.
- The last heir standing wins.
- 2 to 6 players, about 10 minutes *(proposed)*.

### Death

- A death costs one life and your resources, including carried food and potions.
- You keep crafted gear, levels, stats and XP.
- The killer gets your resources and XP. *(Proposed)* If their bag is full, the rest drops on the ground.

### Ghosts

After losing your last life, you become a ghost. This is pure spectator mode.

- Roam the whole map and pass through obstacles.
- No attacking, blocking others or touching anything.
- Invisible to the living.
- *(Proposed)* Ghosts see hidden players the same way the living do.

## Map (7x7)

```
S S M M M D D
S S M M M D D
F P X C X P V
F F C C C V V
F P X C X P V
F F W W W V V
F F W W W V V

S Snow     M Mines    D Desert
F Forest   V Village  P Field
W Swamp    X Dungeon  C Castle
```

| Area | Resources and character |
| --- | --- |
| Mines | Iron and coal |
| Village | Food and loot |
| Forest | Animals and wood |
| Field | Farmable creeps, rusty sword |
| Swamp | Potion ingredients, ogre parts |
| Dungeon | Best XP, most danger |
| Desert | Salt, little else, one mini-boss |
| Snow | Little to gather, one mini-boss |
| Castle | The Cursed King |

Rocks are scattered across the whole map *(proposed)*.

## Inventory and crafting

- **Hand:** 4 equipped items.
- **Bag:** 10 slots, stacking to 16, like Minecraft.
- *(Proposed)* Armor is worn and takes no bag space.
- Every item is crafted from materials alone. No item requires an earlier tier.
- The game does not pause while crafting. *(Proposed)* One press opens it, one click crafts.

### Swords

| Sword | How to get it | Damage |
| --- | --- | --- |
| Wooden | 4 wood | 20 |
| Stone | 5 rocks, 2 wood | 30 |
| Rusty | Found in the Field | 40 |
| Iron | 6 iron, 2 wood | 50 |
| Steel | 8 iron, 6 coal, 1 ogre part | 60 |
| Heir's blade | Grab it after the Cursed King falls | 80 |

*(Proposed)* The Heir's blade fires a sword beam while you are at full health.

### Shield

Not a starting item. How you get one is still to be decided.

### Ranged

Charging makes a throw or shot travel farther and faster and hit harder.

| Weapon | How to get it | Damage | Range | Stun at full charge |
| --- | --- | --- | --- | --- |
| Thrown rock | Pick up rocks | 10 to 20 | 3 to 6 tiles | 25%, 0.5 s |
| Slingshot | 2 wood, 1 pelt | 10 to 30 | 5 to 9 tiles | 35%, 0.5 s |
| Bow | 2 wood, 1 silk | 10 to 40 | Longest | None |

Range, damage and stun numbers are *(proposed)*. Shields block rocks and prevent the stun.

### Armor

| Armor | Recipe | Resilience | Damage taken off |
| --- | --- | --- | --- |
| None | | 5 | 0% |
| Pelt | 3 pelt | 9 | 8% |
| Stone | 12 rocks | 12 | 14% |
| Iron | 10 iron, 2 coal | 15 | 20% |

### Other items

| Item | Recipe *(proposed amounts)* | Effect |
| --- | --- | --- |
| 5 arrows | 1 wood, 1 iron | Bow ammo |
| Bomb | 1 salt, 1 coal, 1 iron | 3x3 blast after 2 seconds, 80 damage, hurts you too |
| Trap | 2 iron, 1 silk | Roots an enemy for 2 seconds |
| Cooked meal | 2 meat, 1 salt | Restores 100 health over 5 seconds, cancelled by a hit |
| Potion | 2 slime goo | Restores 50 health, cures poison and slow |

*(Proposed)* There is no natural health recovery. Ogre parts also upgrade weapons.

## Stats

All stats start at 5. Maximum level is 6 *(proposed)*. Health and damage use a x10 scale.

| Stat | Effect | Raised by |
| --- | --- | --- |
| Strength | +10 weapon damage per 4 points above 5, up to +20 | Kills |
| Vitality | Health = 100 + 20 × Vitality (200 at start) | Kills |
| Courage | Stamina = 50 + 10 × Courage (100 at start) | Kills |
| Resilience | 2% less damage per point above 5 | Armor only |

### Growth from kills

Each level-up gives 3 points, based only on the kills made during that level.

| Stat | Creeps |
| --- | --- |
| Strength | Ent, ogre, cave spider, skeleton |
| Vitality | Boar, green slime, zombie |
| Courage | Wolf, bat, elven archer |

- The stat with the most XP earned gets 2 points, and the runner-up gets 1.
- With only one type hunted, the third point goes to your lowest stat.
- *(Proposed)* A level earned from player kills alone gives 1 point to each.
- *(Proposed)* A mini-boss kill gives 1 bonus point to your lowest stat.
- *(Proposed)* Three small bars under the XP bar preview the next level's stats.

### Tiredness

Running out of stamina makes you tired.

- *(Proposed)* No sprinting, dashing or charging, and you walk 20% slower.
- *(Proposed)* You can still swing and block.
- *(Proposed)* It ends when stamina refills to 30%. Opponents can see that you are tired.

## Creeps and bosses

| Area | Enemy | Behavior | Drops |
| --- | --- | --- | --- |
| Field | Elven archer | Keeps distance and shoots | Arrows |
| Field | Field boar | Trots back and forth, charges | Meat |
| Forest | Wolf | Ambush predator | Pelt |
| Forest | Ent | Tanky, slow, hits hard | Wood |
| Village | Angry villagers | Attack if they catch you stealing | Nothing |
| Mines | Cave spider | Drops from above, webs | Silk |
| Mines | Bat | Erratic swoops | XP only |
| Swamp | Green slime | Hops, leaves slowing trail | Slime goo |
| Swamp | Ogre | Heavy club smash | Ogre parts |
| Swamp | **Kelpie** (mini-boss) | Lures, then drags into water | Big loot |
| Desert | **Sand serpent** (mini-boss) | Tunnels, ripples before erupting | Big loot |
| Snow | **Great predatory bird** (mini-boss) | Dives and gusts | Big loot |
| Dungeon | Skeletons, zombies, slimes, wolves | Tougher creeps | High XP |
| Dungeon | **Drake** (mini-boss) | Fire sweep, tail whip, hallway charge | Best loot |
| Castle | **The Cursed King** (final boss) | To be designed | Heir's blade |

## Match pacing *(proposed)*

| Level up | XP needed | Total XP |
| --- | --- | --- |
| 1 to 2 | 50 | 50 |
| 2 to 3 | 90 | 140 |
| 3 to 4 | 130 | 270 |
| 4 to 5 | 170 | 440 |
| 5 to 6 | 210 | 650 |

- Creeps give 10 (small), 25 (tough) or 150 (mini-boss) XP.
- Kill XP = 20 + 25% of the fallen player's total XP.
- Creeps return after 45 seconds, never while a player is nearby.
- Mini-bosses appear at 2:00, once each.

| Time | Event |
| --- | --- |
| 0:00 | Full 7x7 |
| 4:00 | Area shrinks to 5x5 |
| 7:00 | Area shrinks to 3x3, gates open, the Cursed King wakes, respawns stop |
| 10:00 | The curse closes on the throne room |

## Later updates

- **Spells and mana**, including Wisdom, Fireball and Tree form.
- **Pick 1 of 3 level-up skills**, added only if matches start to feel the same.
- **Creep and boss skills** tied to those systems: piercing shot, knockback charge, web trap, echo pulse, slowing trail, ground slam, block one killing blow, heal on hit, Kelp Trail, Burrow, Flight and Dragon Breath.

## Prototype order *(proposed)*

1. Duel room: movement, sword, shield, dash and items. Playable now.
2. Tileset, tile labeller and two neighbouring map blocks.
3. Gathering, bag and crafting.
4. Creeps, XP, stats and tiredness.
5. Online multiplayer, lives and ghosts.
6. Full 7x7 map, curse, mini-bosses and the Cursed King.
7. Later updates.

## Open questions

- How do players get a shield?
- Is there a team mode?
- How much do ogre part upgrades add, and to which weapons?
- How does the Cursed King fight?
- Are thrown rocks and sword beams balanced against armor?
