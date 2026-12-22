# Hoardfall: Prototype Blueprint

Working draft, December 22, 2026. Items marked *(proposed)* are starting points to test, not locked decisions.

## The pitch

A top-down multiplayer party battle arena inspired by the Game Boy Advance era of Zelda, especially The Minish Cap, with room for competitive play. You spawn somewhere random in a ruined kingdom, gather, hunt creeps, craft, learn skills from what you kill, and fight your friends. The match ends in a standoff at the castle.

*(Proposed lore)* A greedy king hoarded everything until a curse broke his kingdom. The players are would-be heirs, and the curse turns the fallen into bears.

## Platform

A browser game played on PC. Players are assigned to a lobby, and each has a separate screen.

*(Proposed)* The server does not send a hidden player’s identity to other clients, so nobody can dig through game data to find the trees.

## Art style

Bright GBA-style pixel art in the spirit of The Minish Cap, with original characters and art.

- *(Proposed)* Chunky, expressive sprites with dark outlines and saturated colors.
- *(Proposed)* A smoothly scrolling camera that follows your player, with 8-direction movement and 4-direction sprites.
- *(Proposed)* Clear wind-ups on attacks, and tree players that look almost exactly like real trees.

## Core rules

- Random spawn points. Some are lucky, some are not.
- Each player has 3 lives and respawns at a random point.
- Everyone starts with a sword, a front-facing shield and a dash *(proposed)*.
- The last heir standing wins.
- 2 to 6 players, about 10 minutes *(proposed)*.

### Death

- A death costs one life and your resources. Nothing else is lost: you keep crafted items, levels, skills and XP.
- The killer gets your resources, plus XP based on your total XP (formula under Leveling and skills).
- *(Proposed)* If the killer’s bag is full, resources drop on the ground.

### Revenge bear

A player who loses all 3 lives comes back as a bear.

- The bear can hurt anyone.
- It can stagger and body-block, but cannot land the final hit.
- Killing it gives no XP. It returns about 20 seconds later.
- *(Proposed)* Swipe, a charge with a clear wind-up, and a roar that reveals its killer.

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
| Mines | Lots of iron for weapons |
| Village | Food and loot |
| Forest | Animals and wood |
| Field | Somewhat neutral, rich in farmable creeps |
| Swamp | Potion ingredients |
| Dungeon | Best XP, most danger |
| Desert | Unlucky: little to gather, one big boss |
| Snow | Unlucky: little to gather, one big boss |

### Shrinking curse *(proposed)*

| Time | Playable area |
| --- | --- |
| 0:00 | Full 7x7 |
| 4:00 | 5x5 |
| 7:00 | 3x3, castle gates open, respawns stop |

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
| Swamp | Ogre | Heavy club smash | Weapon parts |
| Swamp | **Kelpie** (mini-boss) | Lures, then drags into water | Big loot |
| Desert | **Sand serpent** (mini-boss) | Tunnels, ripples before erupting | Big loot |
| Snow | **Great predatory bird** (mini-boss) | Dives and gusts | Big loot |
| Dungeon | Skeletons, zombies, slimes, wolves | Tougher creeps | High XP |
| Dungeon | **Drake** (mini-boss) | Fire sweep, tail whip, hallway charge | Best loot |

## Inventory and crafting

The inventory is small: 6 slots *(proposed)*, materials stacking to 5. Press **Craft** and craftable items light up while the rest are grayed out. The game does not pause.

| Item *(proposed)* | Recipe | Effect |
| --- | --- | --- |
| Iron sword | 3 iron, 1 wood | +5 Strength |
| Bow | 2 wood, 1 silk | Ranged attack |
| 5 arrows | 1 wood, 1 iron | Ammo |
| Pelt armor | 3 pelt | +4 Resilience |
| Cooked meal | 2 meat | Restore health |
| Potion | 2 slime goo | Cure poison and slow |
| Trap | 2 iron, 1 silk | Root an enemy |

## Leveling and skills

There are no skill paths. On each level-up you get 3 random skills based on the creeps you have killed, and keep 1.

*(Proposed)* Max level 6, up to 2 active skills, odds based on your last 10 kills. A mini-boss guarantees its skill at your next level-up. PvP kills give XP only.

| Kill | Skill |
| --- | --- |
| Elven archer | Piercing shot *(proposed)* |
| Field boar | Knockback charge *(proposed)* |
| Wolf | Backstab bonus *(proposed)* |
| Ent | Tree form: hide, then ambush |
| Cave spider | Web trap *(proposed)* |
| Bat | Echo pulse that reveals hiders *(proposed)* |
| Green slime | Slowing trail *(proposed)* |
| Ogre | Ground slam *(proposed)* |
| Skeleton | Block one killing blow *(proposed)* |
| Zombie | Heal on hit *(proposed)* |
| Kelpie | **Kelp Trail:** ensnares anyone who steps on it |
| Sand serpent | **Burrow:** immune to attacks and faster underground |
| Great bird | **Flight:** fly anywhere, long cooldown |
| Drake | **Dragon Breath:** spammable fireballs with a 2-second burn |

### XP *(proposed)*

XP to the next level is 50 × level^1.5, rounded.

| Level up | XP needed | Total XP |
| --- | --- | --- |
| 1 to 2 | 50 | 50 |
| 2 to 3 | 140 | 190 |
| 3 to 4 | 260 | 450 |
| 4 to 5 | 400 | 850 |
| 5 to 6 | 560 | 1,410 |

**Kill XP = 20 + 25% of the fallen player’s total XP.** Creeps give 10 (small), 25 (tough) or 150 (mini-boss).

### Boss skill limits *(proposed)*

- **Kelp Trail:** lasts 5 seconds, roots for 1, can be cut.
- **Burrow:** 3 seconds, visible ripple, brief delay before attacking.
- **Flight:** 2-second takeoff that a hit cancels, landing shadow, no early castle entry.
- **Dragon Breath:** Each fireball costs 5 mana. Shields block it, water puts it out.

## Stats and combat *(proposed)*

There is no move speed stat. All four stats start at 5 and rise by 1 per level.

| Stat | Effect | Level 1 | Level 6 |
| --- | --- | --- | --- |
| Strength | Sword damage = 2 + 0.4 × STR | 4 damage | 6 damage |
| Vitality | Health = 10 + 2 × VIT | 20 health | 30 health |
| Resilience | 2% less damage per point above 5 | 0% | 10% |
| Wisdom | Mana = 4 × WIS | 20 mana | 40 mana |

| Combat rule | Value |
| --- | --- |
| Backstab | 3 × sword damage |
| Attacks per second | 2 |
| Dash cooldown | 3 seconds |
| Fireball | 1 on impact, 1 burn over 2 seconds |
| Mana regeneration | 2 per second |

| Skill | Mana cost |
| --- | --- |
| Fireball | 5 |
| Tree form | 8 |
| Kelp Trail | 8 |
| Burrow | 10 |
| Flight | 15, plus its long cooldown |

## Prototype order

1. One small room, 2 players, placeholder squares: move, sword, shield, dash, backstab. Play until the fighting feels good.
2. Add tree form and test the ambush.
3. Add boar, archer, XP and the pick-1-of-3 screen.
4. Add inventory and crafting.
5. Add lives and the revenge bear, with 3 or more players.
6. Build the 7x7 map, curse, biomes and bosses.

## Open questions

- Is there a team mode?
- What do the other skills cost in mana?
