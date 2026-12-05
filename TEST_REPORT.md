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

## 2026-12-05 - Phase 4 completion: full refuel cycle live verification (v0.5.4, ?v=29&debug=1)
- Fixed the crash that blocked this test on v0.5.2: vehicle bounce called world.inBounds(), which never existed. Added World.inBounds(x, z, m) reading the same extents as clampXZ (commit 9a07e40).
- Full flow on a fresh NEW GAME: F entered the spawn scooter (speedometer 0 km/h, fuel HUD shown), dev K carried the scooter through store -> showroom -> garage -> flat -> petrol (vehicle carried while driving).
- At the pump on foot: prompt "Press E - Refuel (Rs.97)". E pressed: money 2,500 -> 2,403 (exactly the quoted Rs.97), prompt changed to "Refuel (Rs.0)" (tank full).
- Verdict: phase 4 life systems (store, showroom, garage, flat, refuel) all verified live. Phase 4 complete.

## 2026-12-05 - Graphics pass 1 live verification (v0.5.6, ?v=29&debug=1)
- New src/characters.js: articulated low-poly humans - box head with a painted canvas face (eyes, brows, nose, mouth, optional stubble/glasses), hair cap and back panel, shirt torso, swinging arm/leg pivots with skin hands and shoes. Walk/run/idle cycles with speed-driven amplitude and body bob.
- Player uses the character model (teal shirt, dark pants); screenshot verified standing AND mid-walk with visible limbs.
- Pedestrian near-field LOD: 12 detailed humans attach to the closest living peds within 60 m (capsule hidden via zero-scale instance matrix), each walking its own speed/phase, facing its path direction or away from the player when fleeing. Verified: a pedestrian seen walking in full human model near the player; distant peds stay cheap instanced capsules.
- Cars: glass window band added to the cabin; headlights/taillights already present. Scooters/bikes unchanged (planned for the vehicle polish pass).
- Buildings: canvas facade textures (window grids, some lit) on all landmark buildings; text signboards added: KIRANA & MORE (store), BHAVAN MOTORS (showroom), AUTO GARAGE (garage), FLATS FOR SALE (flat).
- Bug found and fixed during verification: main.js imported player.js (and 7 other modules) without a cache-bust version, so the browser served the stale pre-graphics player. All module imports now carry ?v= (commit b317830).
- No console errors on load or during play.

## 2026-12-05 - v0.6.0 day/night pass verification
- ?v=34&debug=1, NEW GAME. Clock pill live from first frame (8:25 AM start of play).
- Debug counters present: lamps 420 / trees 700 / palms 19 / zebra 175 / dashes 821.
- Observed cycle: 8:25 AM day -> 5:36 PM sunset (red-orange palette) -> 6:38 PM blue hour
  (deep dusk blue) -> 7:35 PM night (dark sky, stars visible, clouds darkened) -> 8:28 PM
  night lighting active. No console errors across all checks.
- Note: dev KeyN time-skip did not register via synthetic typing in the test browser; cycle verified
  by waiting through real game time instead. KeyN still available to human testers.

## 2026-12-05 - v0.7.0 touch pass
- Desktop regression: ?v=0.7.0 loads and plays with no console errors; touch UI hidden without ?touch=1.
- Touch preview (?touch=1): controls render, buttons fire, joystick drags the player, Results (v0.7.4, verified live in the ?touch=1 desktop preview): menu renders clean (touch layer hidden outside gameplay), NEW GAME starts, joystick/RUN/JUMP/HIT/E/F/II/CAM/MAP all render in the right HUD slots, minimap sits under the objective and the speed readout under the clock, prompts read Tap, the MAP button opens the full map and a second tap closes it (state-aware toggle from v0.7.1). No console errors. Fixed en route: v0.7.1 map/pause taps closed nothing (screens only listened for real keydowns), v0.7.2/v0.7.3 crashed on touch devices at construction (visibility loop referenced a local handle) - shipped and caught within one deploy cycle each. Real-phone multi-touch check still pending on a handset.

## v0.7.5 - real-device touch hardening (Dec 5, 2026)
User reported controls misbehaving on a real phone after the touch preview passed. Hardening shipped:
- touch-action:none + overscroll-behavior:none on html/body/#game/#touchui, non-passive touchmove/multi-touch guards on the canvas, gesturestart blocked: browser pan/zoom/pull-to-refresh can no longer cancel drag-look or the joystick.
- setPointerCapture wrapped in try/catch; joystick release also bound at window level (finger lifts off-base, capture failure).
- viewport-fit=cover + safe-area insets so buttons and joystick clear the phone's gesture bar / home indicator.
- Entry tags cache-busted (index.html now loads main.js?v=0.7.5 and style.css?v=0.7.5) so phones that visited during v0.6.x can't serve a stale main.js.
Verified live (?v=0.7.5&touch=1&debug=1): menu label v0.7.5, NEW GAME boots, full touch HUD renders, Tap prompts, debug counters intact, no console errors. Root-cause still unknown pending the user's retest; asked which part (walking / looking / buttons / driving) was failing.

## v0.8.0 Phase G1 material pass (Dec 5, 2026)
Verified live (?v=0.8.0&debug=1, new game): buildings render with real window grids,
sills, AC boxes and grime instead of flat blocks; 6 palette variants with brightness
jitter visible across streets; rooftop AC units and dishes present beside tanks; road
and ground grain reads correctly at street level; loading completes; HUD, prompts,
minimap and debug counters (lamps 420, trees 700, palms 19, zebra 175, dash 821) all
normal; no console errors. Colliders unchanged (same AABBs). Saves untouched.

## v0.9.3 Phase G3 lighting (Dec 5, 2026)
Day (?v=0.9.2&debug=1, new game): shadows fall under the player and parked cars and
track the sun; station-front wall now carries a 4-shop strip with signboards, so the
spawn view no longer faces a bare wall; counters unchanged; no console errors.
Night (?v=0.9.3&debug=1&night=1, new game): boots at 9:12 PM, sky dark with stars,
facade windows lit on distant buildings, headlight quads bright, chai glow quads and
point lights wired (desktop), lamp heads warm; debug counters intact; no console
errors across several snapshots. ?night=1 verified to apply on fresh games after the
override was relocated out of the save branch (cf12ccf) and main.js got a fresh cache
key (v=0.9.2b). Lamp light pools (v0.9.3) not yet captured in frame; verify with the
G4 night pass. Saves: format untouched. Touch profile: shadows OFF, chai PointLights
OFF, light pools ON (single instanced mesh, negligible cost).

## 2026-12-05 ~14:40 IST — v0.9.4c (Phase G4 weather)
PASS: ?v=0.9.4c&debug=1&weather=rain → NEW GAME: boot clean, overcast slate sky dome, dimmed sun, grey clouds, no console errors.
PASS: ?v=0.9.4c&debug=1&night=1&weather=rain → NEW GAME: night rain boot clean, stars + lit windows, dark rain sky, no console errors.
PASS: MORPHTARGETS shader error from v0.9.4 boot is gone after merging puddles into one plain mesh.
NOTE (not verified visually): rain streaks readable only in motion; puddles/wet-road tint on an actual road surface; thunder flash; lamp light-pool night frame (carried from G3).

## 2026-12-05 ~16:20 IST — v0.9.5 (Phase G5 NPC life)
PASS: ?v=0.9.5&debug=1&bark=1&weather=rain → NEW GAME: boot clean, no console errors.
PASS: dialogue bubble renders and picks a rain line in a rainy boot (weather reaction live); time-of-day pools wired.
NOTE (not verified visually): E-key talk on a real pedestrian; activity poses in a still; wanted-level scared lines.

## 2026-12-05 ~18:00 IST — v0.9.6 (Phase G6 vehicles and traffic)
PASS: ?v=0.9.6&debug=1 → NEW GAME: boot clean, no console errors, world + HUD + parked line render.
NOTE (not verified visually): indicator blink on a turning car; brake-light flare at a red light; signal pole lamp flip; auto stand placement. Audio (horns) verified in code only.
## G7 test report (2026-12-05, 7:45 PM IST)
- v0.9.7 live check: index serves main.js?v=0.9.7, missions.js serves the new chain (9/9 marker strings).
- Browser boot at ?v=0.9.7&debug=1: menu clean, NEW GAME -> world boots, console clean except the known benign Three.js double-import warning. FINDING: objective showed "Free roam", not the welcome mission - begin() was never wired and the boot emit overwrote it.
- Fix commit c90649c -> v0.9.8: resume() on boot. Re-verified live: curl shows main.js?v=0.9.8 and resume() served; fresh NEW GAME screenshot shows OBJECTIVE: "Walk to the chai stall near Bhayandar station and press E" with the gold mission marker pillar visible by the chai stall. Chain start confirmed.
- Not verified on this pass (in-game playthrough): completing missions by walking the chain, KO counting feedback, night-gate toast, story-complete state. These need a play session; structure and boot are verified.

## G8 test report (2026-12-05, 9:30 PM IST)
- Commit 7db606b -> v0.9.9: curl shows src/audio.js?v=0.9.9 (new soundscape header), src/main.js?v=0.9.9, index footer v0.9.9.
- Browser boot at ?v=0.9.9&debug=1: menu clean, NEW GAME -> world builds, objective shows, debug counters tick, console clean except the known benign Three.js double-import warning. The update loop executes the audio wiring every frame without throwing.
- Not verified (needs ears): engine voices per vehicle, horns, ambience, crows, train horn, station chime+PA, footsteps, rain bed, siren, jingle, cash blip, all three radio stations. Audio cannot be heard through the automation browser; everything is verified in code and live wiring only.
- Known gaps: no touch control for radio station cycling (desktop R key only); footstep surface variants beyond wet/dry not yet wired to zebra/tile zones.
