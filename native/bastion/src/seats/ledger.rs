//! City strength is shown to teammates. Rival losses and lifetime are released at settlement.
use super::*;
use serde_json::{Value, json};

#[derive(Default, Serialize, Deserialize, Clone)]
pub struct Record {
    pub fallen: Option<u32>,
    pub ruins: u32,
    #[serde(default)]
    pub run: tally::Run,
}
impl State {
    pub fn combined(&self) -> bool {
        self.teams.bases.count_ones() > 1
    }
    pub fn alive_cities(&self) -> impl Iterator<Item = SeatId> + '_ {
        members(self.teams.bases).filter(|&id| !self.seats[id].eliminated)
    }
    pub fn watching(&self) -> bool {
        self.seats[self.acting].eliminated && self.end == 0
    }
    pub fn player_visible(&self, u: &Body) -> bool {
        self.teams.shares_sight(self.acting, u.seat)
            || (self.visible(u.pos) && (!u.hero() || self.seats[u.seat].leader.visible(self.step)))
    }
    fn contact(&self, r: &Rules, cfg: &Slot, troops: u32) -> Value {
        let id = cfg.id;
        let seat = &self.seats[id];
        let base = self.base(id);
        let hp = base.map_or(0., |b| b.hp);
        let max = base.map_or(0., |b| b.max_hp(r, &seat.tech));
        let on_alert = |t: u32| t > 0 && t + 8 * HZ >= self.step;
        let hurt = self.sites.iter().any(|b| b.seat == id && on_alert(b.hit));
        let ping = seat.ping.filter(|p| !seat.eliminated && p.step + 25 * HZ >= self.step);
        json!({"id":id,"p":cfg.spawn,"hp":hp,"max":max,"men":troops,
            "hurt":hurt,"grant":id.in_set(self.seats[self.acting].grants),"ping":ping,"dead":seat.eliminated})
    }
    pub(crate) fn result(&self, cfg: &Slot) -> Value {
        let id = cfg.id;
        let a = &self.seats[id];
        let pending = self.units.iter().filter(|u| !u.alive() && u.age == 0);
        let deaths = a.deaths + pending.clone().filter(|u| u.seat == id).count() as u32;
        let kills = a.kills + pending.filter(|u| u.credit == Some(id) && self.teams.hostile(id, u.seat)).count() as u32;
        let fallen = self.sites.iter().filter(|b| b.seat == id && b.hp <= 0.).count() as u32;
        json!({"id":id,"kills":kills,"deaths":deaths,"ruins":a.record.ruins+fallen,
            "time":a.record.fallen.unwrap_or(self.step),"dead":a.eliminated,"won":self.winner==Some(cfg.team)})
    }
    pub fn company(&self, r: &Rules, mut counts: [u32; CAPACITY]) -> Value {
        let mut contacts = Vec::new();
        let mut colors = Vec::new();
        let mut scores = Vec::new();
        let combined = self.combined();
        if combined || self.end != 0 {
            for b in &self.sites {
                counts[b.seat.index()] += b.crew.len() as u32
            }
            for cfg in &self.mode.seats {
                let id = cfg.id;
                colors.push(json!({"rgb":cfg.color,"team":cfg.team,"city":cfg.base,
                    "ally":self.friendly(id),"guard":self.mode.guards==Some(id)}));
                if cfg.base && self.friendly(id) {
                    contacts.push(self.contact(r, cfg, counts[id.index()]));
                }
                if self.end != 0 {
                    scores.push(self.result(cfg))
                }
            }
        }
        // The keep that fell in the last step is still standing in the list.
        let mut run = (self.end != 0).then(|| self.seats[self.acting].record.run.clone());
        if let Some(run) = &mut run {
            for _ in self.sites.iter().filter(|b| b.seat == self.acting && b.hp <= 0.) {
                run.loses(false, self.phase().number.min(r.legacy.score.last))
            }
        }
        let score = run.as_ref().map(|v| {
            r.legacy.score.tally(
                self.phase().number,
                self.wave_limit(r),
                self.end == 1,
                &v.leaks,
                self.seats[self.acting].deaths,
            )
        });
        json!({"run":run,"score":score,"multiple":combined,"watch":self.watching(),"war":self.opposing_cities(),
            "wave":!self.mode.waves.is_empty(),"columns":self.approaches(),"canSkip":self.ready_to_skip(r),
 "cities":self.alive_cities().count(),
            "flags":colors,"allies":contacts,"scores":scores})
    }
}
