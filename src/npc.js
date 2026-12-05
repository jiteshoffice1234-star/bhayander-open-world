// Phase G5: NPC life. Time-of-day schedules, activity states for the near-field
// humans (phone, chai, waiting, shopping, sitting), street dialogue in
// Hindi/Marathi/English/Hinglish reacting to time, weather and wanted level,
// and crowd reactions to fights and police. Works on top of the traffic system:
// capsules stay cheap in the distance, the 12 near-field humans get the life.
const LINES = {
  morning: [
    { t: 'Chai peeke jaa? Garma-garam hai.' },
    { t: 'नाश्ता कर लिया? Time nahi milta aajkal.' },
    { t: 'उशीर झालं, ऑफिसला जायचं आहे.' },
    { t: 'Station chalu, 8:40 local pavali ahe.' },
    { t: 'Aaj mera delivery hai, Mira Road jaana hai.' },
  ],
  day: [
    { t: 'Bhayander station se 25 rupaye mein chalunga.' },
    { t: 'गर्मी बहुत आहे, सावलीत जाऊ.' },
    { t: 'Sabzi fresh hai bhai, aaj ke aaye hain.' },
    { t: 'Office jaana hai? Maxi chalu, baitha.' },
    { t: 'एक प्लेट पाव भाजी, extra butter.' },
  ],
  evening: [
    { t: 'Evening walk? Sea face side thandi hawa.' },
    { t: 'चहा प्या, थांबून जा.' },
    { t: 'Ghar jaana hai? Auto share kar lete hain.' },
    { t: 'आज बाजार गजब भीडलं होतं.' },
    { t: 'Train late aayi, bajavat ghar pahonchla.' },
  ],
  night: [
    { t: 'इतकं उशीरत? घरी जा लवकर.' },
    { t: 'Itne raat ko akela? Sambhal ke.' },
    { t: 'बस बंद झाली, रिक्षा लागेल.' },
    { t: 'Chai band hone wala hai, jaldi pee.' },
  ],
  rain: [
    { t: 'छाता घे रे! पाऊस सुरू झाला.' },
    { t: 'Baarish ne bheega diya, chhat dhundh.' },
    { t: 'पावसात भिजू नकोस, थांब इथे.' },
    { t: 'Aaj traffic jam hone wala hai, paani bhar gaya.' },
  ],
  scared: [
    { t: 'पोलीस! पळा!' },
    { t: 'Bhaago yahan se!' },
    { t: 'अहो नको, मला काही नाही माहीत!' },
    { t: 'Police aa rahi hai, hat jaa!' },
    { t: 'मला बळजावू नकोस!' },
  ],
};

export class NpcLife {
  constructor(world, traffic, bus) {
    this.world = world; this.traffic = traffic; this.bus = bus;
    this.assignT = 0; this.crowdT = 0; this.wantedGripeT = 0;
    this.bubble = null; this.bubbleT = 0;
    this._bark = new URLSearchParams(location.search).has('bark'); this.barkT = 2;
    bus.on('crime', () => this.onCrime());
  }

  // --- schedules by time of day -------------------------------------------
  bucket(t) { // daynight t: 0 midnight, 0.27 sunrise, 0.75 sunset-ish
    if (t < 0.22 || t >= 0.80) return 'night';
    if (t < 0.35) return 'morning';
    if (t < 0.65) return 'day';
    return 'evening';
  }

  activityRoll(bkt, r) { // r = Math.random(); mixes per time of day
    const MIX = {
      morning: [['chai', .30], ['walk', .42], ['phone', .16], ['shop', .12]],
      day:     [['walk', .40], ['shop', .25], ['phone', .20], ['wait', .15]],
      evening: [['chai', .25], ['walk', .40], ['shop', .20], ['phone', .15]],
      night:   [['wait', .30], ['walk', .45], ['phone', .25]],
    };
    let acc = 0;
    for (const [a, p] of MIX[bkt]) { acc += p; if (r < acc) return a; }
    return 'walk';
  }

  refreshAssignments(playerPos, dayT) {
    const bkt = this.bucket(dayT);
    const peds = this.traffic.peds || [];
    let budget = 8;
    for (const ped of peds) {
      if (budget <= 0) break;
      if (!ped.alive) continue;
      const q = this.traffic.pedPos(ped);
      const d = Math.hypot(q.px - playerPos.x, q.pz - playerPos.z);
      if (d > 60) { ped.activity = undefined; continue; } // far peds stay plain walkers
      if (ped.assignT && ped.assignT > 0) { ped.assignT -= 1; continue; }
      ped.assignT = 2 + Math.floor(Math.random() * 3); // re-roll every few cycles
      // sitting is for the station platform only, where it looks natural
      let act = this.activityRoll(bkt, Math.random());
      const st = this.world.LANDMARKS && this.world.LANDMARKS.station;
      if (act === 'wait' && st && Math.hypot(q.px - st.x, q.pz - st.z) > 40) act = 'walk';
      if (act !== 'walk') budget -= 1;
      ped.activity = act;
    }
  }

  // --- pose the near-field humans ------------------------------------------
  poseLods() {
    const lods = this.traffic.pedLods || [];
    for (let i = 0; i < lods.length; i++) {
      const h = lods[i]; if (!h || !h.group.visible) continue;
      const ped = h._ped; const parts = h.parts; if (!parts) continue;
      const act = ped && ped.activity;
      const armR = parts.armR, armL = parts.armL;
      if (!armR) continue;
      if (act === 'phone') { armR.rotation.x = -2.1; armR.rotation.z = -0.45; if (armL) armL.rotation.x = 0; }
      else if (act === 'chai') { armR.rotation.x = -1.5; armR.rotation.z = -0.25; if (armL) armL.rotation.x = 0; }
      else if (act === 'shop') { armR.rotation.x = -0.4; armR.rotation.z = 0; }
      else { armR.rotation.x = 0; armR.rotation.z = 0; if (armL) armL.rotation.x = 0; }
    }
  }

  // --- dialogue -------------------------------------------------------------
  ensureBubble() {
    if (this.bubble) return this.bubble;
    const el = document.createElement('div');
    el.id = 'npc-bubble';
    el.style.cssText = 'position:fixed;left:50%;bottom:22%;transform:translateX(-50%);max-width:420px;' +
      'padding:10px 16px;background:rgba(12,14,20,0.92);border:1px solid #3a4152;border-radius:10px;' +
      'color:#e8eaf0;font:15px/1.4 system-ui,sans-serif;text-align:center;z-index:40;display:none;' +
      'pointer-events:none;box-shadow:0 4px 18px rgba(0,0,0,0.45)';
    document.body.appendChild(el);
    this.bubble = el;
    return el;
  }

  say(text, ms = 4200) {
    const el = this.ensureBubble();
    el.textContent = text;
    el.style.display = 'block';
    this.bubbleT = ms / 1000;
  }

  pickLine(dayT, rainF, wanted) {
    let pool;
    if (wanted > 0) pool = LINES.scared;
    else if (rainF > 0.35) pool = LINES.rain;
    else pool = LINES[this.bucket(dayT)] || LINES.day;
    return pool[Math.floor(Math.random() * pool.length)].t;
  }

  nearestTalkable(playerPos) {
    const lods = this.traffic.pedLods || [];
    let best = null, bd = 3.6;
    for (const h of lods) {
      if (!h || !h.group.visible) continue;
      const ped = h._ped; if (!ped || !ped.alive) continue;
      const g = h.group.position;
      const d = Math.hypot(g.x - playerPos.x, g.z - playerPos.z);
      if (d < bd) { bd = d; best = h; }
    }
    return best;
  }

  tryTalk(player) {
    if (!player) return false;
    const h = this.nearestTalkable(player.pos);
    if (!h) return false;
    const wanted = this.traffic.wanted || 0;
    const rainF = this.rainF || 0;
    this.say(this.pickLine(this.dayT || 0.5, rainF, wanted));
    return true;
  }

  // --- crowd reactions ------------------------------------------------------
  onCrime() {
    const p = this._playerPos;
    if (p) this.traffic.panicNear(p, 22);
    if (this.dayT !== undefined) this.say('Ae bhai bhai bhai! रागावला माणूस!', 2600);
  }

  update(dt, dayT, player, rainF) {
    this.dayT = dayT; this.rainF = rainF || 0;
    if (!player) return;
    this._playerPos = player.pos;
    // remember which ped each LOD mirrors so poses and talk track the same person
    const lods = this.traffic.pedLods || [];
    const near = this.traffic._lodPeds;
    if (near) { for (let i = 0; i < lods.length; i++) lods[i]._ped = near[i] || null; }

    if (this._bark) { this.barkT -= dt; if (this.barkT <= 0) { this.barkT = 6; this.say(this.pickLine(dayT, this.rainF, 0)); } }

    this.assignT -= dt;
    if (this.assignT <= 0) { this.assignT = 6 + Math.random() * 6; this.refreshAssignments(player.pos, dayT); }
    this.poseLods();

    // scared streets when the wanted level is high
    this.crowdT -= dt;
    const wanted = this.traffic.wanted || 0;
    if (wanted > 0) {
      this.wantedGripeT -= dt;
      if (this.wantedGripeT <= 0) {
        this.wantedGripeT = 6 + Math.random() * 5;
        this.traffic.panicNear(player.pos, 16);
        this.say(LINES.scared[Math.floor(Math.random() * LINES.scared.length)].t, 2200);
      }
    }

    // hide the bubble when its time is up
    if (this.bubbleT > 0) { this.bubbleT -= dt; if (this.bubbleT <= 0) this.bubble.style.display = 'none'; }
  }
}
