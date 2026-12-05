# DEVELOPMENT ROADMAP — BHAYANDER OPEN WORLD

Updated: 2026-12-05. Quality bar: GTA VI-inspired environmental storytelling and simulation depth,
built in Three.js for the browser on an 8 GB RAM laptop. Free/licensed assets only. Quality over speed.

## Done before this roadmap
- v0.1-v0.3: OSM streets, traffic, rail, station, landmarks, combat/wanted/roadblocks.
- v0.4-v0.5: life systems (store, scooter, showroom/garage, flat, petrol), economy, saves.
- v0.5.5-v0.5.9: graphics pass 1-2 (characters with faces, sky system, streetlights, trees, taxis, water tanks).
- v0.6.0: day/night full system (HUD clock, headlight beams, lane dashes, scenery counts).

## Phase G1 - Material quality pass
Canvas-generated facade texture sets with dirt/age variation, roof clutter (tanks, ACs, dishes), pavement tinting,
road surface noise. Budget: no new per-frame cost beyond texture memory.
## Phase G2 - Street detail layer (the GTA VI feel)
Hanging electric cables between poles, shuttered shop fronts, tea stalls and fruit carts, drain covers,
posters/decals, stray dogs (simple idle animals), parked scooters variety. Instanced/pooled; detail only near player.
## Phase G3 - Lighting pass
Near-field soft shadows for player+vehicles, warm/cool shop-window lights at night, interior glow through windows,
lamp flicker variety. Verify fps on target laptop.
## Phase G4 - Weather system
Cloudy/clear/rain states tied to the day cycle; rain particles, darkened wet roads with reflection tint, puddle
planes, umbrella variant for a share of NPCs, traffic slowdown in rain. Monsoon as the long-term state.
## Phase G5 - NPC life
Schedules by time of day, activity states (phone, chai, waiting, shopping, sitting), dialogue system with
Hindi/Marathi/English/Hinglish lines reacting to time/weather/wanted, crowd reactions to fights/police.
Distance-activation + pooling; distant NPCs stay instanced capsules.
## Phase G6 - Vehicles and traffic depth
Per-type handling curves, indicators, horns (WebAudio), damage states, brake lights, traffic signals at junctions,
parked-vehicle rotation. Indian traffic flow: two-wheelers weaving, auto stands.
## Phase G7 - Missions and narrative
10 original Bhayander missions (delivery run, missing person, vehicle recovery, market dispute, station meeting,
coastal run, night chase, neighbourhood storyline...), mission markers, rewards, quest HUD, save integration.
## Phase G8 - Audio
WebAudio: engine loops per vehicle type, horns, rain, market ambience, station announcements (synthesised or
CC0 samples), 2-3 original radio loops (Bhayander FM, City Beats, Coastal Radio). Footsteps on surfaces.
## Phase G9 - Interiors
Flat (furnished), kirana shop, garage, restaurant, police station. Enterable with simple interior sets + props.
## Phase G10 - QA and polish
Full regression: economy, police, saves, day/night, weather; performance pass to hold fps on the 8 GB laptop;
controls doc; credits screen.

## Rules for every phase
Play-verify in the live browser before marking done; keep saves backward-compatible or migrate them;
update PROJECT_STATUS.md, TEST_REPORT.md and ASSET_CREDITS.md; one commit per phase.

## Phase M1 - Mobile touch support (DONE, v0.7.0)
- Auto-detected on touch devices (or ?touch=1 preview on desktop): left virtual joystick
  (W/A/S/D with hysteresis), drag-to-look anywhere on the world, on-screen buttons
  (F enter/exit, E interact, HIT, JUMP/handbrake, RUN toggle, MAP, CAM, pause).
- HUD reflow on touch: minimap lifted under the objective panel, speed readout under the clock.
- Light performance profile on phones: antialias off, pixel ratio 1, traffic 16, peds 30, police 2.
- Pointer lock skipped on touch; desktop keyboard/mouse flow unchanged.


## Mega prompt mapping (Dec 5, 2026) - "MASTER MEGA PROMPT: PROJECT BHAYANDER"
The user's mega prompt restates and sharpens the master direction. Adjustments folded in:
- Scope priority: depth over area - a carefully detailed 2-4 km2 core, not a bigger map.
- G6 vehicles: minimum roster hatchback, sedan, SUV, motorcycle, auto-rickshaw, each with
  distinct handling curves; damage states and indicators where practical.
- G7 missions: adopt the prompt's starter list - First Day in Bhayander, A Local Delivery,
  The Garage, A Neighbourhood Dispute, The Missing Vehicle, An Unusual Assignment,
  A Night-time Chase - plus the framework (objectives, triggers, checkpoints, rewards,
  failure/restart) already planned.
- G5 NPC life: category list includes shopkeepers, security guards, delivery riders,
  street vendors, commuters, students, police; near-player rich behaviour, far-player
  simplified simulation.
- Adaptive graphics: settings profiles Low/Medium/High/Ultra with automatic device
  detection (feature detection, not user-agent); mobile target 30 FPS stable, desktop 60.
- Traffic: left-hand traffic direction stays; keep believable lane use, signals, honking.
- All work stays on the existing Three.js/WebGL architecture, free assets only,
  no spend, quality over speed, per project standing rules.
