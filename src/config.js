// Central tuning constants. Everything the game balances lives here.
export const CONFIG = {
  version: '0.1.0',
  // World grid: BLOCK x BLOCK city blocks separated by roads.
  grid: 10,           // blocks per side
  block: 62,          // block size in metres
  road: 14,           // road width in metres
  footpath: 3,        // footpath width
  // Railway corridor runs along x at block row 5 (middle).
  railRow: 5,
  spawn: { x: 0, z: 62 }, // player start on a street near the station side
  dayLength: 240,     // seconds for a full 24h cycle (scaled)
  trafficCounts: { sparse: 14, normal: 26, busy: 40 },
  pedCount: 56,
  policeCars: 4,
  combat: { punchRange: 1.9, punchCooldown: 0.45, policeContactDps: 12, carHitDamage: 25, wastedFine: 500 },
  money: { start: 2500, chaiHeal: 120, missionIntro: 500, missionDrive: 900, delivery: 350 },
  wanted: { decaySeconds: 30 },
  physics: {
    walkSpeed: 5.2, sprintSpeed: 9.0, jumpVel: 6.4, gravity: 18,
    carAccel: 14, carBrake: 22, carMaxFwd: 38, carMaxRev: 10, drag: 0.55, turnRate: 2.2, handbrakeGrip: 3.2
  },
  fog: { near: 260, mid: 420, far: 640 },
  life: {
    fuelMax: 100, drainPerSec: 0.22, idleDrain: 0.01, lowFrac: 0.25, pricePerUnit: 2.4,
    showroom: [ { type: 'scooter', price: 5000 }, { type: 'hatch', price: 28000 }, { type: 'suv', price: 65000 } ],
    store: {
      vada: { name: 'Vada pav', price: 30, heal: 15 },
      spray: { name: 'Spray can (clears wanted)', price: 600 }
    },
    garageBayOffset: 7,
    propertyPrice: 100000, propertyRent: 1500
  }

};
