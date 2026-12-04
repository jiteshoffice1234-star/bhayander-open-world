# CONTROLS

| Key | Action |
| --- | --- |
| W A S D | Move / steer |
| Shift | Sprint |
| Space | Jump (on foot) / handbrake (in vehicle) |
| F | Enter / exit vehicle |
| V | First / third person camera |
| E | Interact (chai stall, deliveries) |
| H | Horn |
| M | World map (click to set waypoint) |
| P or Esc | Pause |
| Mouse | Look (click to capture pointer) |


## Phase 3 additions
- **Q** - attack with the current weapon (1 / 2 / 3 to switch).
- **1 / 2 / 3** - fists, lathi, pistol (pick up weapons and ammo crates around landmarks).
- Dev keys with ?debug=1: T teleport to nearest pedestrian, G raise wanted, J grant weapons.
- **Wanted 1-5**: more police jeeps pursue as stars rise. Police contact on foot hurts. If your health empties you are WASTED (hospital respawn, Rs.500 fine). If police corner you while stopped you are BUSTED (police station respawn, 10% fine). Health slowly recovers 8 seconds after you take damage.
- Vehicles parked right outside the station now show a Press F prompt when you walk up to them.


## Life systems (v0.5.0)

- **E** near a shop, showroom, garage, petrol pump or the flat opens it.
- **Petrol pump**: vehicles burn fuel while you drive; park at the pump and press E to fill the tank (Rs.2.4 per litre). Low-fuel and out-of-fuel warnings show as toasts; a dry engine will not accelerate.
- **General store** (beside the market): vada pav (+15 health) and a spray can that clears your wanted level.
- **Bhayander Motors** (beside the store): buy the scooter (Rs.5,000), hatchback (Rs.28,000) or SUV (Rs.65,000). Owned vehicles are yours forever and saved.
- **Garage** (east of the station): bring out any vehicle you own, one at a time.
- **Flat** (east of the station): Rs.1,00,000. Once owned, press E to rest (full health + save), and rent of Rs.1,500 arrives every game day.
- Dev (with ?debug=1): **L** adds Rs.10,000 (testing), **K** teleports you to the next life POI (store, showroom, garage, flat, petrol).
