# GRAPHICS AUDIT — BHAYANDER OPEN WORLD

Updated: 2026-12-05 (v0.6.0). Target: GTA VI-inspired environmental quality within Three.js and the
8 GB RAM laptop ceiling. No engine migration (see PROJECT_AUDIT.md section 2).

## Current state (implemented and verified live)
- Sky: gradient dome (shader), sun disc + halo, moon, 420 stars fading in at night, drifting cloud instances
  whose colour follows the sun (white by day, dark at night).
- Night lighting: 420 streetlight assemblies with warm head colour change and additive glow cones at night;
  vehicle headlight beams (additive cones) toggle with night for all vehicles.
- Roads: solid carriageways, 175 zebra crossings near the station, 821 dashed centre-line marks on main roads.
- Buildings: instanced boxes with canvas facade textures (windows, balconies, signboards: KIRANA & MORE,
  BHAVAN MOTORS, AUTO GARAGE, FLATS FOR SALE), rooftop water tanks, height/colour variation.
- Characters: articulated low-poly humans with painted canvas faces (eyes/brows/nose/mouth, stubble, glasses),
  hair, shirt+skin+shoe palettes, saree variants with flared skirts, walk/run/idle animation.
- Vehicles: 8 types with distinct silhouettes, rickshaw canopy + meter, taxi roof signs, paint variety, glass bands.

## Honest gaps
- Lighting is Lambert + emissive only: no shadow maps, no normal/roughness maps, no screen-space effects.
- Facades repeat at distance; distant buildings remain flat boxes.
- No weather rendering (rain, puddles, wet-road sheen, fog banks).
- Ground is single-tone; pavement/kerb layering and decals (stains, posters, cracks) absent.
- Hanging cables, AC units, laundry, shutters, stalls, stray dogs, signage density all missing or sparse.

## Planned pass order (see DEVELOPMENT_ROADMAP.md phases G1-G6)
G1 materials (canvas-generated texture sets with roughness variation, roof clutter), G2 detail layer
(cables, AC units, laundry, shutters, stalls, dogs, drain covers, posters), G3 lighting (soft shadow maps
near-field, coloured shop lights at night, window emissive variety), G4 weather (rain particles, puddle
planes, wet-road darkening), G5 water/coast, G6 grading (tone-mapped colour pass, vignette) - each with a
performance budget check on the target laptop before keeping.
