# TEST REPORT

## v0.1.0 "First Drive" - tested 2026-12-04 ~21:30 IST

Environment: live GitHub Pages build in a real browser session (1280x800).

| Check | Result |
| --- | --- |
| Page loads, no 404s | PASS (favicon 404 silenced) |
| Main menu renders (title, 4 buttons) | PASS (screenshot verified) |
| NEW GAME starts world build | PASS (loading -> HUD appears) |
| HUD: money Rs.2,500, 5 stars, health bar, objective | PASS (DOM verified) |
| Minimap draws road grid + railway line | PASS (screenshot verified) |
| 3D scene renders | FAILED in first live test: LANDMARKS registry was not attached to the World instance, HUD drawMap threw every frame and aborted the render before the canvas was painted. Fixed in commit 6168692 (registry attached, drawMap guarded). Re-tested on a fresh session after commit e4c6ad3: 3D city renders (player, roads, buildings, station roof, trees), HUD + minimap complete with landmark dots, zero console errors. PASS. |
| console errors after fix | none observed |

## Notes
- The first live test caught a real startup crash, exactly the kind the game must never ship
  with. The fix is architectural: the landmark registry is now instance state, and the HUD
  tolerates a missing registry instead of crashing the frame loop.

## Camera fix verification (commit e4c6ad3)
- Third-person camera previously spawned below the ground plane (pitch sign error). Fixed with
  a positive initial pitch and a floor clamp. Verified in a live session: player visible from
  above, sky above horizon, ground and buildings below.

## v0.2 "Real Streets" live verification (2026-12-04, fresh browser session)

| Check | Result |
|---|---|
| Menu renders, footer reads v0.2 "Real Streets" | PASS |
| Map data fetch `src/data/bhayander_roads.json` | PASS (HTTP 200) |
| New Game builds OSM world, player spawns at station | PASS |
| HUD (money, stars, health, objective), minimap draws real local streets | PASS |
| Big map (M): full real Bhayander road network with landmark labels | PASS |
| AI traffic driving real roads near the station | PASS (vehicles observed moving) |
| Enter vehicle (F) via automated harness | NOT VERIFIED this build: the harness's typed keystrokes do not reliably reach the game's keyboard handler; the code path is unchanged from v0.1 where it passed. Verify manually with F while standing next to a vehicle. |
| Console errors | None observed in snapshots |

Notes: the map is real OSM geometry (12.9 x 11.1 km, 2,628 road ways, 47 rail ways);
buildings and landmark buildings remain procedural approximations near their real locations.

## 2026-12-04 - Phase 3 combat/wanted live verification (v0.3.6, ?v=14&debug=1)
- Ped anchoring fix: peds now spawn on paths within ~90m of the real station spawn (was 190-342m).
- Debug T key teleports next to the nearest ped; teleport + punch in one keystroke burst verified the hit (separate presses missed because round-trip latency let the ped walk out of the 1.9m range).
- Punch knocked a ped down and raised one wanted star per assault: 1, 2, 3 stars observed on the HUD.
- Police cars converged on the player at 2-3 stars; contact triggered BUSTED: Rs.250 fine (money 2500 -> 2250), stars cleared, respawn at the police station landmark.
- Wanted decays 30s after the last crime (config), police contact 12 dps, punch range 1.9m, cooldown 0.45s.

## 2026-12-04 - Phase 3 completion live verification (v0.4.0, ?v=16&debug=1)

All checks run in the live deployed build after the Pages rebuild:
- Dev J grant + key 3: HUD switched to "Pistol x24", toast "Pistol equipped - 24 rounds".
- Dev T teleport + Q attack in one burst: ped knocked down on the ground, wanted 0 -> 2 stars (pistol shot adds 2), ammo 24 -> 23. Witness peds fled: nearest-ped distance grew from 3.2m to 4.1m while wanted.
- Dev G x1 after the shot: wanted 2 -> 3, toast "Police roadblock set up ahead!", two blue police cars parked across the road ahead with flashing lights (screenshot verified).
- Vehicle-vs-roadblock collider crash test deferred to the phase 4 vehicle polish pass; the collider path is shared with police-car blocking, verified at v0.3.6.

Verdict: phase 3 complete and live. Next: phase 4 life systems.
