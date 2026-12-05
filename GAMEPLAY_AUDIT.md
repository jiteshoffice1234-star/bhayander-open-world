# GAMEPLAY AUDIT — BHAYANDER OPEN WORLD

Updated: 2026-12-05 (v0.6.0).

## Systems present
- Player: walk/run, enter/exit vehicles (F), punch combat (weapon slot with pistol), health, respawn.
- Vehicles: 8 original types (auto-rickshaw, scooter, motorcycle, hatchback, sedan, SUV, bus, taxi).
  Fuel sim, refuel at petrol pumps, damage bounce (root-cause fixed v0.5.4: world.inBounds() was missing).
- Traffic: graph-driven AI cars, pedestrians on paths, police AI, wanted stars 1-5, roadblocks at high wanted.
- Economy/life: kirana store (buy items), scooter purchase, showroom + garage (buy, store, retrieve vehicles),
  flat purchase with rest/save, petrol pumps with live prompts and exact rupee charges.
- World sim: day/night cycle (10-min game day), streetlights, HUD clock, minimap + big map (M).
- Saves: IndexedDB auto-save on flat rest; NEW GAME/CONTINUE menu flow.
- Missions: mission module exists with an early objective; needs a full designer pass.

## Verified bugs fixed (this development)
1. Vehicle bounce crash: world.inBounds() never existed; added World.inBounds(x,z,m) (commit 9a07e40, v0.5.4).
2. Refuel economy: verified exact Rs.97 deduction, prompt state correct (v0.5.4).
3. Clouds stayed bright at night: colour now follows sun intensity (v0.5.9).
4. Day/night skip dev key (N) added for testing (v0.5.8, debug builds only).

## Open gameplay gaps (priority order)
1. NPC life: schedules, dialogue (Hindi/Marathi/English/Hinglish), reactions to fights/police/weather.
2. Dialogue system + shop/restaurant interaction depth.
3. Missions: 10 original Bhayander-flavoured missions, markers, rewards, quest HUD.
4. Police depth: detection realism, arrest, fines/bail loop, station.
5. Vehicle feel: acceleration curves per type, indicators, horns, collision damage states, parking.
6. Inventory + consumables from the store.
7. Reputation/news ticker as reaction systems.
8. Interiors (flat furnished, shop, garage, restaurant, police station).
