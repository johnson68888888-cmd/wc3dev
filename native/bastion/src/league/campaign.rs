//! Observe a solo campaign without feeding the commander's view or changing the replay.
use super::contact::{Contact, counts};
use super::*;

#[derive(Clone, Copy)]
struct Asset {
    id: u32,
    k: Building,
    p: P,
}

struct Night {
    start: u32,
    count: u32,
    peak: usize,
    arrivals: Vec<u32>,
}

pub(super) struct Campaign {
    assets: Vec<Asset>,
    losses: [Option<(u32, u32, Asset)>; 6],
    previous: u32,
    peak: usize,
    nights: Vec<Night>,
    contact: Contact,
    calamities: u32,
    /// The bosses of the horde camp and the steps they came out.
    bosses: Vec<(u32, UnitKind)>,
    trained: usize,
    repairs: u32,
    casts: u32,
    first_hero: Option<u32>,
    first_keep_hit: Option<u32>,
    standstill: u32,
    turns: u32,
    quiet: u32,
}

impl Campaign {
    pub fn new(s: &State, r: &Rules) -> Self {
        let mut log = Self {
            assets: Vec::with_capacity(s.width() * s.width()),
            losses: [None; 6],
            previous: s.next_id,
            peak: 0,
            nights: (0..=s.wave_limit(r))
                .map(|_| Night { start: 0, count: 0, peak: 0, arrivals: vec![0; r.units.len()] })
                .collect(),
            contact: Contact::new(r),
            calamities: 0,
            bosses: vec![],
            trained: 0,
            repairs: 0,
            casts: 0,
            first_hero: None,
            first_keep_hit: None,
            standstill: 0,
            turns: 0,
            quiet: 0,
        };
        log.inventory(s);
        log
    }

    fn inventory(&mut self, s: &State) {
        self.assets.clear();
        self.assets.extend(s.sites.iter().filter(|b| b.seat == s.acting).map(|b| Asset { id: b.id, k: b.k, p: b.p }));
        self.assets.sort_unstable_by_key(|b| b.id);
    }

    fn loss(&mut self, s: &State, r: &Rules, id: u32) {
        let Some(i) = crate::deeds::place(&self.assets, id, |b| b.id) else { return };
        let b = self.assets[i];
        let slot = match b.k {
            Building::GATE => 0,
            Building::WOOD | Building::STONE => 1,
            CC => 2,
            MILL | WAREHOUSE | Building::HOUSE | Building::DOCK => 3,
            _ if r.buildings[b.k].damage > 0. => 4,
            _ => 5,
        };
        self.losses[slot].get_or_insert((s.step, s.phase().number, b));
    }

    fn city(&mut self, s: &State, r: &Rules) {
        let owner = &s.seats[s.acting];
        if let Some(plan) = &owner.ai.plan
            && plan.turns > self.turns
        {
            self.turns = plan.turns;
            self.quiet = if plan.last == s.step { 0 } else { self.quiet + 1 };
            self.standstill = self.standstill.max(self.quiet);
        }
        if owner.leader.id != 0 {
            self.first_hero.get_or_insert(s.step);
        }
        let mut changed = false;
        for msg in &s.events.rows {
            match msg.event {
                Event::Removed(id) => {
                    self.loss(s, r, id);
                    changed = true;
                }
                Event::Dispatch(crate::dispatch::Notice::Calamity { born: true, .. }) => self.calamities += 1,
                Event::Placed => changed = true,
                Event::Trained => self.trained += 1,
                Event::Cast(c) if c.seat == s.acting && matches!(c.skill, Act::Hero(_)) => self.casts += 1,
                _ => {}
            }
        }
        for b in s.sites.iter().filter(|b| b.seat == s.acting) {
            if b.k == CC && b.hit != 0 {
                self.first_keep_hit.get_or_insert(b.hit);
            }
            if b.hp <= 0. {
                self.loss(s, r, b.id);
            }
            self.repairs += u32::from(b.repair.is_some());
        }
        if changed {
            self.inventory(s);
        }
    }

    pub fn observe(&mut self, s: &State, r: &Rules) {
        self.city(s, r);
        self.contact.observe(s, r);
        self.contact.prepare();
        let w = s.phase();
        let n = (w.number as usize).min(self.nights.len() - 1);
        let night = &mut self.nights[n];
        night.start = w.start;
        night.count = w.count;
        let mut live = 0;
        let mut active = 0;
        for u in &s.units {
            live += usize::from(u.alive());
            if u.seat == s.acting {
                continue;
            }
            if u.id > self.previous {
                night.arrivals[u.k.index()] += 1;
                if r.temple_of(u.k).is_some() {
                    self.bosses.push((s.step, u.k));
                }
            }
            if u.alive() && !u.asleep {
                active += usize::from(u.seat == s.raider() && u.camp == 0);
                self.contact.windup(u, r);
            }
        }
        self.peak = self.peak.max(live);
        night.peak = night.peak.max(active);
        self.previous = s.next_id;
    }

    pub fn summary(&self, g: &Sim, r: &Rules, refused: usize) -> Value {
        let s = &g.s;
        let a = &s.seats[s.acting];
        let h = &a.leader;
        let home = s.mode.slot(s.acting).spawn;
        let nights = self
            .nights
            .iter()
            .take(s.phase().number as usize + 1)
            .map(|w| json!({"start":w.start,"count":w.count,"activePeak":w.peak,"newFoes":counts(r,&w.arrivals)}))
            .collect::<Vec<_>>();
        let losses = self.losses.map(|row| {
            row.map(|(step, wave, b)| {
                json!({"step":step,"wave":wave,"kind":r.keys.buildings[b.k.index()],
                "relative":[b.p.0-home.0,b.p.1-home.1]})
            })
        });
        let bosses: Vec<_> =
            self.bosses.iter().map(|&(step, k)| json!({"step":step,"kind":r.keys.units[k.index()]})).collect();
        json!({"bosses":bosses,"difficulty":s.difficulty,"limit":s.wave_limit(r),"grade":a.ai.level(),
            "accepted":g.history.orders.len(),"refused":refused,"quietTurns":self.standstill,
            "hero":a.hero.map(|k| &r.keys.units[k.index()]),"heroStep":self.first_hero,
            "level":h.level,"xp":h.xp,"skills":h.skills,"casts":self.casts,
            "trained":self.trained,"repairSiteSteps":self.repairs,"built":a.record.run.built,
            "peak":self.peak,"losses":losses,"keepHit":self.first_keep_hit,"gold":a.gold,"wood":a.wood,
            "contact":self.contact.summary(r),"heroDamage":a.record.run.dealt,"kills":a.record.run.kills,
            "nights":nights,"seal":s.seal.freed,"calamities":self.calamities})
    }
}
