# PROJECT STATUS

Updated: 2026-12-05, v0.5.6 (phase 4 complete + graphics pass 1)

## Working now
- World generation: 10x10 block grid, roads, footpaths, lane markings, instanced buildings,
  window bands, signboards, streetlights, trees, landmarks (police, hospital, market, park,
  petrol pump), railway corridor, station, moving local train
- Player: third/first person, walk/sprint/jump, building collision, camera collision
- Vehicles: 8 Indian vehicle types, arcade physics, enter/exit, damage-free collisions
- Traffic AI: graph-following cars, traffic signals, avoidance; pedestrians on footpaths
- Wanted system: stars, police pursuit, arrest and fine, decay, roadblocks at 3+ stars
- Weapons: fists, lathi, pistol (dev-granted; shop access planned)
- Life systems: general store (vada pav heal), vehicle showroom (buy scooters/cars), garage
  (store/bring out vehicles), flat purchase with rest/save, petrol refuelling with fuel drain
- Missions: Welcome to Bhayander, First Ride, repeatable delivery job; chai stall heal
- HUD: money, stars, health, speed, objective, prompts, minimap; full map with click waypoints
- Day/night cycle, engine/horn audio, save/load, settings, autosave
- Characters: articulated humans with painted canvas faces, hair, clothes; walk/run/idle
  animation for the player and near-field pedestrians (LOD); cars have glass window bands
- Buildings: canvas facade textures with lit windows; text signboards on landmark shops

## Known limitations (honest list)
- Roads and rails are real OSM geometry; buildings and landmark buildings are procedural
  approximations near their real locations
- Minimap draws a 560 m local window; full map shows the whole 13 x 11 km city
- Streetlamp brightness does not yet change at night; no weather yet; no interiors
- Traffic signals use one global phase, not per-junction timing
- Combat is unarmed/lathi/pistol only; no melee weapon shop yet
- Police escalation exists (1-5 stars, roadblocks) but no helicopter-style pursuit
- No weather yet (rain/fog planned); streetlamp brightness does not yet change at night
- No interior buildings; station area is exterior only
- Traffic signal timing is global, not per-intersection

## 2026-12-05 - v0.6.0 day/night full system (verified live)
- HUD clock pill top-center tracking the game clock through the whole cycle.
- Night headlight beams on all 8 vehicle types (additive cones, toggle with the night flag).
- Dashed centre lines on main roads (821 marks) + scenery counters in the debug line
  (lamps 420, trees 700, palms 19, zebra 175, dashes 821 - all confirmed built).
- Live verification (debug browser, new game): sunset red sky at 5:36 PM, blue hour at 6:38 PM,
  full night with stars and dark clouds by 7:35 PM, night lighting state flipped past 8:00 PM.
  No console errors. Streetlight glow cones render; camera-angle confirmation of beams pending a street view.
- Docs suite added per the master development prompt: PROJECT_AUDIT, GAMEPLAY_AUDIT, GRAPHICS_AUDIT,
  ASSET_INVENTORY, DEVELOPMENT_ROADMAP, BHAYANDER_REFERENCE_DATABASE, ASSET_LICENSES.
- Engine stays Three.js/WebGL (browser game, 8 GB RAM target, no migration necessity).

## 2026-12-05 - v0.7.0 mobile touch support
- Game is now playable on phones: joystick + buttons + drag-look, light graphics profile on touch devices.
- Desktop untouched; ?touch=1 previews the controls. Verification below in TEST_REPORT.

## 2026-12-05 - v0.8.0 Phase G1 material pass (verified live)
- Procedural facade texture system (canvas, seeded): 4x4 window tiles with per-window
  variety, sills, AC boxes under windows, rain-grime streaks, age blotches; 6 palette
  variants across all instanced buildings plus gentle per-building brightness jitter.
- Buildings bucketed by variant x texture repeat so window scale stays true per size;
  one instanced draw call per bucket (draw-call cost roughly flat).
- Rooftop clutter: water tanks kept, AC units and dishes added on mid/tall roofs.
- Roads and footpaths get a subtle asphalt grain (world-planar UVs, seamless across
  segments); open ground gets a dirt-grain tint.
- Live verification (new game, debug): window grids and lit windows visible across
  streetscapes, varied facades, grain on ground/roads, no console errors, counters intact.
- Next: Phase G2 street detail (cables, shutters, stalls, posters, drain covers, dogs).

## 2026-12-05 - v0.9.3 Phase G3 lighting pass (verified live)
- Real sun shadows: PCFSoftShadowMap, 2048x2048 sun shadow map sized for the 8 GB
  laptop (frustum +-85 around the player, sun target follows the player). Static
  world meshes, vehicles, the player and all pedestrians cast/receive shadows.
  Defaults ON on desktop, OFF on touch devices (pointer: coarse); toggle stays in
  settings. Additive glow quads excluded from shadow casting.
- Night lighting: emissive lit-window textures on facades (setFacadeNight), warm
  chai-stall glow quads plus real PointLights (0xffb264, range 17) on desktop only,
  lamp heads turn warm (0xffe2a0), lamp glow cones visible after dark, and v0.9.3
  adds warm light pools (one instanced additive mesh, all 420 lamps) on the road
  under each lamp at night - no per-lamp light cost.
- Dev aids: ?night=1 forces 9:07 PM on fresh games (also fixed a deploy-cache trap:
  main.js is now fetched under a fresh query string when its content changes under
  the same version).
- Fixed a real bug found live: street.js imported a nonexistent input path, which
  killed NEW GAME (57ba36e).
- Live verification (day, new game): sun shadows visible under player and parked
  cars, signboards near spawn ("...& GENERAL", "NEW FASHION TAILORS"), station shop
  strip counters the bare spawn wall, counters intact (shutters 1504, posters 1502,
  drains 260, wires 116, dogs 14, stalls 3), no console errors.
- Live verification (night, ?night=1, new game): 9:12 PM onward, dark sky with
  stars, lit windows visible on distant buildings, parked cars' headlight quads
  bright, scene readable, counters and debug normal, no console errors. Lamp light
  pools are live in the build but not yet seen in a captured frame (spawn view has
  no lamp in shot) - re-check at the next phase's night pass.
- Next: Phase G4 weather system per DEVELOPMENT_ROADMAP.md.

## 2026-12-05 (Sat) ~14:40 IST — Phase G4 COMPLETE: Weather system (v0.9.4c live)
Shipped (commit 723a372, weather.js + wiring in main.js/world/traffic/characters):
- Three weather states (clear / cloudy / rain) cycling every 25-55s with smooth per-state blends and a rain-chain rule (rain can roll into longer monsoon spells).
- Rain: 600 falling streaks (300 on touch) in a box around the camera, wrap-around fall, additive textured Points, opacity scales with rain weight.
- Sky: weather tints the gradient sky-dome uniforms + cloud puffs grey, lerps fog color and pulls the fog wall 38% closer in rain, dims sun/hemi. Tints are applied AFTER the day/night palette each frame, so every hour of the day weathers correctly.
- Wet roads: road-mesh color lerps toward a darker bluish wet tint; ~300 flat puddle discs (140 touch) appear near lamps; traffic slows up to 45% in rain.
- Thunder: random lightning flash overlay (screen-space, cheap) while raining; umbrellas on some pedestrians.
- Dev params: ?weather=rain (also ?rain=1) forces a state and starts it fully settled for instant verification; ?night=1 composes with it.
Verification (live, browser): day-rain boots show the overcast slate sky, dimmed sun and grey clouds with a clean console; night+rain boots show stars, lit windows and the dark rain sky with a clean console.
Fixed this phase: boot-time MORPHTARGETS shader error from the instanced puddle material — puddles are now one merged plain mesh.
Honest gaps: rain streaks are thin additive lines, hard to see in still frames (readable in motion); lamp light-pool night frame still not captured (carried from G3); thunder flash not verified visually.

## 2026-12-05 (Sat) ~16:20 IST — Phase G5 COMPLETE: NPC life (v0.9.5 live)
Shipped (commits 60f178b + cache-bust fixes, src/npc.js + wiring):
- Time-of-day schedules: peds pick activities by daypart (morning chai crowds, day shopping, evening chai+market, quiet night with waiting).
- Activity states for the near-field humans: phone (arm to ear), chai (cup gesture), waiting, shopping; static activities stand their ground and stop their capsule; sitting-style waiting is only near the station platform. Distant peds stay instanced capsules (existing LOD handoff, now activity-aware).
- Street dialogue: a styled bubble with lines in Hindi/Marathi/English/Hinglish, picked by time of day, rain and wanted level; shown when the player presses E near a near-field pedestrian, plus a ?bark=1 dev param that cycles lines for demos and verification.
- Crowd reactions: fights (crime event) panic peds near the player; a wanted level keeps the nearby crowd on edge with scared lines.
Verification (live, browser): ?v=0.9.5&debug=1&bark=1&weather=rain boots clean and shows the dialogue bubble picking a rain line ("Baarish ne bheega diya, chhat dhundh.") because the test boot was raining - the weather and time reactions are confirmed live. Console clean.
Honest gaps: E-key talk path is wired (same bubble pipeline) but not keyboard-verified in the automation browser (printable keys need a resolvable selector on the WebGL page); activity poses not yet captured in a still frame; wanted-level lines verified in code only.

## 2026-12-05 (Sat) ~18:00 IST — Phase G6 COMPLETE: vehicles and traffic depth (v0.9.6 live)
Shipped (commit df5396b):
- Per-type handling curves: every vehicle now has its own turn and brake grip (bike/scooter agile, bus heavy and wide-turning, SUV sluggish, police sharp).
- Brake lights: tail lamps flare bright red whenever a car is slowing or held (player braking, red light, car ahead).
- Indicators: amber corner lamps that blink at ~2.2 Hz. Traffic cars signal the side of their planned turn as they approach it; the player's vehicle signals with steering. Turn side is computed from the actual next leg direction, so signals match real turns.
- Damage states: hp per vehicle, hard wall hits hurt it, paint darkens in steps, the body leans, top speed and acceleration fall with damage, a smoke plume puffs above the hood below 35 hp, and a one-time toast warns the driver. Bringing a vehicle out of the garage gives it a fresh state.
- Horn voices: WebAudio per-kind horns (low bus blast, classic car two-tone, tinny rickshaw double-beep, higher two-wheeler chirps). Stopped traffic near the player honks in frustration on a global throttle so it never spams.
- Junction signals: real signal poles at up to 8 junctions near the station with red/green lamp pairs that flip with the traffic light phase the cars already obey.
- Two-wheeler weaving: bikes and scooters sway within the lane and run faster cruise speeds than cars.
- Auto stand: a row of four angled rickshaws parked by the station that rotates (one leaves, drives off, and a fresh one pulls in).
- Parked rotation: the station parking line slowly re-skins (a slot becomes a different vehicle type and paint).
Verification (live, browser): ?v=0.9.6&debug=1 boots clean, NEW GAME runs with no console errors, HUD and debug counters live, parked line renders.
Honest gaps: indicators/brake lights/signals not yet captured in a still frame (they need a camera on a junction at a light change); horn audio cannot be heard through the automation browser - verified by code and wiring, needs Jitesh's ears.
## 2026-12-05, 7:45 PM IST - Phase G7 missions and narrative (v0.9.7 -> v0.9.8)
- 8 new story missions appended after First Ride, completing a 10-mission chain: A Local Delivery I/II (market pickup to hospital drop), The Garage (talk to Salam), The Missing Vehicle (police report), The Missing Vehicle II (recovery ride back to the garage), A Neighbourhood Dispute (scatter 2 rowdies, new ped-down knockout event from traffic), An Unusual Assignment (night-gated drive to the flat), A Night-time Chase (night-gated race to the west-side petrol pump, story finale).
- Night gates: night-gated missions only complete after dark (t >= 0.79 or t < 0.25); a throttled toast hints to come back after dark.
- Mission counter in the pass toast (3/10 style); story-complete state with its own objective and toast after the finale.
- Bug found and fixed while verifying: nothing ever called missions.begin(), and the boot path emitted a "Free roam" objective that overwrote the chain, so story missions never started. Added Missions.resume() called on every boot: fresh games start at Welcome to Bhayander, continued games restore the mission matching the saved storyIndex, completed games get the free-roam objective. (commit c90649c, v0.9.8)
- Menu footer version string corrected to v0.9.8.

## 2026-12-05, 9:30 PM IST - Phase G8 audio (v0.9.8 -> v0.9.9)
- Full WebAudio soundscape, still zero external files. Engine now has per-vehicle voices: bus drones low, two-wheelers buzz higher, the auto-rickshaw putt-putts with an amplitude wobble; volume and pitch track speed.
- City ambience bed: a low distant-traffic hum, crows in the morning (5-10) and evening (16:30-19:30) hours, a distant western-railway two-tone horn every couple of minutes, and near the station a two-ding chime followed by a synthesised garbled PA announcement every 40-85 seconds.
- Footsteps: noise-burst steps at a cadence tied to walk vs sprint, with a wet-splash variant when the rain weight is above 0.35.
- Rain sound: a looped filtered-noise rain bed whose level follows the weather system's rain weight.
- Police siren: a wailing two-layer siren that runs while any wanted level is active, stops when it clears.
- Mission jingle: an ascending four-note pass jingle on MISSION PASSED toasts, a longer fanfare on STORY COMPLETE. Cash blip on every positive money event.
- Procedural radio: three original stations (Bhayander FM mellow, City Beats upbeat with hats, Coastal Radio slow pads), chord/bass/arp/hat patterns scheduled with lookahead; auto-starts on entering a vehicle, R cycles through stations and off, stops on exit.
- Verification (live, browser): ?v=0.9.9&debug=1 boots clean, NEW GAME runs the world with no console errors beyond the known benign Three.js double-import warning; debug counters tick so the audio wiring runs each frame.
Honest gaps: audio cannot be heard through the automation browser - all sounds are verified by code and wiring, not by ear; needs Jitesh's ears. Radio station switching has no touch button yet (desktop R key only). Surface footsteps currently vary only by rain (wet vs dry), not by zebra/tile zones.

## Phase M1 - Real Bhayander city layers (2026-12-05, v0.10.0)

The City Pulse map project (repo `city-pulse`, city.json v3.3) is now the game's
geographical foundation, per the master build brief.

- Integrated: 31,215 true building footprints (OSM + Overture), water (sea,
  creek, lakes, rivers), landuse greens, 1,016 POIs and 18 neighbourhood
  names, all re-projected into game coordinates.
- Coordinate verification: the transform was fitted against osm_raw.json
  ground truth (Klon 105,000, Klat 110,700); road network match median 0.1 m;
  Mira Road station and Subhash Chandra Bose Ground POIs land on their
  osm_raw coordinates to 0.1 m. Roads, traffic, player and buildings share
  one coordinate system.
- Renderer: merged chunk meshes (256 m cells, 699 chunks), vertex-coloured
  walls with the facade tile + night emissive windows, rooftop clutter kept
  (tanks, AC units, dishes). Procedural skyline stays as automatic fallback.
- Colliders: footprint AABBs in the existing spatial hash.
- Data file: src/data/city_layers.json (2.67 MB), source and licences noted in
  ASSET_CREDITS.md.
- Live test: page loads, console confirms 31,215 buildings / 1,016 POIs, no
  page errors. Backup tag before the change: backup-pre-mapmerge.
