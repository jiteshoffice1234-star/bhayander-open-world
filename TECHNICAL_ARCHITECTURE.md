# TECHNICAL ARCHITECTURE

- No build step. ES modules loaded natively; three.js pinned via importmap (CDN).
- src/config.js: all tuning constants in one place.
- src/core/: input, event bus, IndexedDB save with versioning and migration hook.
- src/world.js: procedural city, instanced meshes for buildings/windows/signs/trees/lights,
  spatial-hash colliders, road graph + footpath paths, railway corridor with moving train.
- src/player.js: kinematic capsule, gravity, AABB collision, orbit camera with raycast boom.
- src/vehicle.js: arcade kinematic physics (speed, heading, grip), 3-point collision probe,
  per-type specs, built-from-primitives meshes (no asset downloads).
- src/traffic.js: road-graph AI with lane offsets (left-hand traffic), signals, avoidance,
  pooled pedestrians, wanted system, police pursuit, arrest.
- src/daynight.js: palette-lerped sky/fog/lights over a scaled 24h cycle.
- src/missions.js: story missions + repeatable job, glowing markers, bus events.
- src/hud.js: DOM HUD + canvas minimap/full map with waypoints.
- src/ui.js: menus, settings (localStorage), pointer lock management.
- src/main.js: Game class, fixed-clamp delta loop, state machine (menu/loading/playing/
  paused/map), enter/exit vehicle, arrest, autosave every 60s.

Performance choices for 8 GB laptops: instancing everywhere, one draw call per prop family,
fog + configurable draw distance, shadows optional (off by default), no post-processing,
no external physics engine (arcade kinematics chosen deliberately; revisit only if needed).
