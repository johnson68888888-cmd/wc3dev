//! What the battle console reads besides the summary: the roll of the selection, the wind, the neutral domains.
use super::*;
use crate::hero::{AURA, BLOOD, DEATH, Stats};
/// One kind in the selection. Its first member's sheet stands for all of them on the group page.
#[derive(Clone, Default)]
pub struct Party {
    n: u32,
    hp: f32,
    max: f32,
    kills: u32,
    lead: Option<usize>,
}
#[derive(Default)]
pub struct Muster(Vec<Party>);
impl Muster {
    pub fn include(&mut self, u: &Body, index: usize) {
        if self.0.len() <= u.k.index() {
            self.0.resize(u.k.index() + 1, Party::default())
        }
        let p = &mut self.0[u.k.index()];
        p.n += 1;
        p.hp += u.hp;
        p.max += u.max;
        p.kills += u.score;
        p.lead.get_or_insert(index);
    }
}
/// The hero stands first, then the dearest fighters, as on the web's group page.
fn worth(r: &Rules, k: UnitKind) -> (bool, i32, std::cmp::Reverse<usize>) {
    (is_hero(k), r.units[k].gold + r.units[k].wood, std::cmp::Reverse(k.index()))
}
impl View {
    /// Rows of four: id, kind, share of life, rank.
    pub(super) fn roll_call(&mut self, g: &Sim, r: &Rules) {
        self.roll.clear();
        let mut list: Vec<&Body> = g.s.units.iter().filter(|u| u.alive() && g.marked(u)).collect();
        if list.len() > 1 {
            list.sort_by_cached_key(|u| (std::cmp::Reverse(worth(r, u.k)), u.id));
        }
        for u in list {
            self.roll.extend_from_slice(&[u.id as f32, u.k.index() as f32, u.hp / u.max, g.s.medals(r, u) as f32]);
        }
    }
}
impl State {
    fn medals(&self, r: &Rules, u: &Body) -> usize {
        if !r.units[u.k].veteran(u.k) {
            return 0;
        }
        r.studies.ranks.iter().take_while(|a| u.score >= a.kills).count()
    }
}
impl Sim {
    /// Timed effects first by name, then what the hero spreads around them (no time of its own).
    fn plights(&self, r: &Rules, u: &Body) -> Vec<Value> {
        let (s, t) = (&self.s, self.s.step);
        let owner = &s.seats[u.seat];
        let mut list = vec![];
        let mut add = |key: &str, until: u32| {
            if until > t {
                list.push(json!([key, until - t]))
            }
        };
        if s.teams.guided(u.seat) {
            add("haste", owner.kit.haste);
            add("double", owner.kit.double);
        }
        add("sunder", u.condition.sunder);
        add("weak", u.weak);
        add("stun", u.stun);
        add("chill", u.chill.max(u.frost_mark));
        if u.burn > 0 {
            list.push(json!(["burn", u.burn]))
        }
        if !u.asleep && r.units[u.k].wild == crate::wild::Aspect::Caldera && s.wilderness.iter().any(|a| a.id == u.id) {
            list.push(json!(["furnace", 0]))
        }
        if s.wilderness.iter().any(|a| a.scorching(u.id, t)) {
            list.push(json!(["scorched", 0]))
        }
        let h = &owner.leader;
        if h.id != 0 && s.teams.guided(u.seat) {
            for a in [AURA, BLOOD, DEATH] {
                if let Some(v) = s.ability(u.seat, r, a)
                    && h.p.dist2(u.pos) <= math::square(v.r + owner.sheet.aura)
                {
                    list.push(json!([a, 0]))
                }
            }
        }
        list
    }
    pub(crate) fn dossier(&self, r: &Rules, u: &Body) -> Value {
        json!({"id":u.id,
            "k":u.k,
            "hp":u.hp,
            "x":u.pos.0,
            "z":u.pos.1,
            "hold":u.hold,
            "max":u.max,
            "stat":self.stats(r,u),
            "rest":self.rest_in_dossier(r,u),
            "base":Stats::from(self.s.actor_spec(r,u.k)),
            "score":u.score,
            "rank":self.s.medals(r,u),
            "states":self.plights(r,u)})
    }
    fn parties(&self, r: &Rules, m: &Muster) -> Vec<Value> {
        let mut kinds: Vec<usize> = (0..m.0.len()).filter(|&k| m.0[k].n > 0).collect();
        kinds.sort_by_key(|&k| std::cmp::Reverse(worth(r, UnitKind::at(k))));
        kinds
            .into_iter()
            .map(|k| {
                let p = &m.0[k];
                json!({"k":k,
            "n":p.n,
            "hp":p.hp,
            "max":p.max,
            "kills":p.kills,
            "lead":p.lead.map(|i|self.dossier(r,&self.s.units[i]))})
            })
            .collect()
    }
    /// The next minute of wind: seconds to a gust that differs, and whether it is stronger.
    fn weather(&self, r: &Rules) -> Value {
        let (yaw, now) = self.s.land.wind(&r.climate, self.s.step);
        let at = |sec: u32| self.s.land.wind(&r.climate, self.s.step + sec * HZ).1;
        let band = |v: f32| [0.2, 0.45, 0.7].iter().filter(|&&b| v >= b).count();
        let rise = (1..=60).find(|&i| band(at(i)) > band(now));
        let peak = (1..=60).find(|&i| at(i) > at(i - 1) && at(i) >= at(i + 1));
        let current = self.s.weather(r);
        json!({"speed":current.z_spd,
            "sight":current.sight,
            "yaw":yaw,
            "force":now,
            "rise":rise.map(|i|[i as usize,band(at(i))]),
            "peak":peak.map(|i|(i,at(i)-now))})
    }
    fn realms(&self, r: &Rules) -> Vec<Value> {
        let Some(t) = self.s.trip else { return vec![] };
        let layer = &r.maps[t.key].layer;
        let won = self.s.seats[self.s.acting].frontier.won;
        layer
            .domains
            .iter()
            .map(|d| {
                let known = self.s.shade(P(d.x, d.z)) > 0
                    || d.sites.iter().any(|&i| layer.sites.get(i).is_some_and(|a| self.s.known(a)));
                let (packs, sites) = self.s.domain_left(layer, d);
                let camp = |u: &Body| u.alive() && self.s.controls(u.seat) && u.pos.dist2(P(d.x, d.z)) < d.r * d.r;
                json!([known, won.owns(d), self.s.units.iter().any(camp), packs, sites, r.frontier.boons.reward(d)])
            })
            .collect()
    }
    /// Camps show through the fog, as on the web: where the fight is worth going is no secret.
    fn packs(&self, r: &Rules) -> Vec<Value> {
        let Some(t) = self.s.trip else { return vec![] };
        self.s
            .camps
            .iter()
            .zip(&r.maps[t.key].layer.camps)
            .filter(|(g, _)| g.left > 0)
            .map(|(g, c)| json!([g.home.0, g.home.1, c.tier, c.boss]))
            .collect()
    }
    /// A visible siege sovereign. The board tracks their independent clocks.
    fn king(&self, r: &Rules) -> Value {
        let king = self.s.units.iter().find(|u| {
            (u.k == KING || u.k == r.unsealed.hell.father)
                && u.alive()
                && self.s.enemy(u.seat)
                && self.s.player_visible(u)
        });
        king.map_or(Value::Null, |u| json!({"id":u.id,"k":u.k,"hp":u.hp,"max":u.max,"p":u.pos}))
    }
    fn damage_bill(&self, r: &Rules, selected: bool) -> [i32; 5] {
        if selected && self.ui.wards.is_empty() {
            return [0; 5];
        }
        let city = &self.s.seats[self.s.acting];
        let mut bill = [0; 5];
        let jobs = self.repairs(r, selected.then_some(&self.ui.wards));
        for b in jobs {
            if let Ok((gold, wood)) = self.repair_price(r, b) {
                bill[0] += 1;
                bill[1] += gold;
                bill[2] += wood;
                bill[4] += i32::from(city.gold >= gold && city.wood >= wood);
            }
        }
        bill[3] = self
            .s
            .sites
            .iter()
            .filter(|b| {
                b.seat == self.s.acting
                    && b.ready()
                    && (!selected || self.ui.wards.contains(&b.id))
                    && b.hp < b.max_hp(r, &city.tech)
            })
            .count() as i32;
        bill
    }
    fn workshops(&self, r: &Rules) -> Value {
        let Some(main) = self.s.sites.iter().find(|b| b.id == self.ui.site && b.seat == self.s.acting) else {
            return Value::Null;
        };
        let selected =
            || self.s.sites.iter().filter(|b| b.seat == self.s.acting && b.hp > 0. && self.ui.wards.contains(&b.id));
        let same = selected().filter(|b| b.k == main.k && b.ready()).collect::<Vec<_>>();
        let mut reasons = serde_json::Map::new();
        let trains = &r.buildings[main.k].train;
        if !trains.is_empty() && !same.is_empty() {
            let pop = self.population(r);
            for &k in trains {
                let mut first = None;
                if !same.iter().any(|b| match self.recruit_check(r, k, b, pop) {
                    Ok(()) => true,
                    Err(e) => {
                        first.get_or_insert(e);
                        false
                    }
                }) {
                    reasons.insert(k.index().to_string(), json!(first));
                }
            }
        }
        let frost = same.iter().any(|b| b.k == Building::FROST && !b.deep && b.winter <= self.s.step);
        json!({"kind":main.k,
            "total":selected().count(),
            "ready":same.len(),
            "frost":frost,
            "canRemove":selected().any(|b|b.k!=CC),
            "training":reasons,"follow":same.iter().filter(|b|b.follower(&self.s.units,&self.near).is_some()).count()})
    }
    pub(super) fn console(&self, r: &Rules, m: &Muster) -> Value {
        let s = &self.s;
        let next = (!s.waves.is_empty() && !s.last_wave(r, s.phase().number))
            .then(|| self.wave_size(r, 0, s.phase().number + 1));
        json!({"parties":self.parties(r,m),"wind":self.weather(r),"realms":self.realms(r),"packs":self.packs(r),
            "fronts":self.fronts(r),
            "streak":s.seats[s.acting].streak.summary(r,s.step),
            "workshops":self.workshops(r),
            "bill":self.damage_bill(r,false),
            "selectedBill":self.damage_bill(r,true),
            "coming":next,
            "king":self.king(r)})
    }
}
#[cfg(test)]
mod tests {
    use super::*;
    #[test]
    fn roll_lists_only_the_selection_and_kinds_carry_their_base_numbers() {
        let (r, mut g) = crate::tests::setup();
        let mut v = View::default();
        g.command(&r, r#"{"op":"all"}"#).unwrap();
        v.pack(&g, &r);
        let own = g.s.units.iter().filter(|u| u.alive() && g.s.controls(u.seat)).count();
        assert!(own > 1);
        assert_eq!(v.batch(-6).len(), own * 4);
        let id = v.batch(-6)[0] as u32;
        let report: Value = serde_json::from_str(&g.summary(&r)).unwrap();
        let total: u64 =
            report["console"]["parties"].as_array().unwrap().iter().map(|p| p["n"].as_u64().unwrap()).sum();
        assert_eq!(total as usize, own);
        assert_eq!(report["console"]["parties"][0]["lead"]["base"]["damage"], report["unit"]["base"]["damage"]);
        g.command(&r, &format!(r#"{{"op":"pick","id":{id},"add":true}}"#)).unwrap();
        v.pack(&g, &r);
        assert_eq!(v.batch(-6).len(), (own - 1) * 4);
        assert!(v.batch(-6).as_chunks::<4>().0.iter().all(|row| row[0] as u32 != id));
    }
}
