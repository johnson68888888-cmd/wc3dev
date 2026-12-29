//! Two sides on open ground: one against one or against many. Both obey the rules of a match. The laboratory only sends
//! them towards each other, counts the rounds and measures what every blow did and from how far.
use super::*;
use serde_json::{Value, json};

/// Files of one side.
const FILE: usize = 10;
/// Seconds the end of a round stays in the picture.
const AFTER: f32 = 2.5;
const KEPT: usize = 24;

#[derive(Clone, Copy)]
pub(super) struct Blow {
    step: u32,
    damage: f32,
    /// From middle to middle.
    far: f32,
    /// Whether our side struck it.
    ours: bool,
}
#[derive(Default)]
pub struct Tally {
    pub(super) wins: [u32; 2],
    blows: Vec<Blow>,
    dealt: [f32; 2],
    began: u32,
    over: u32,
    /// Life each side had at the last look.
    before: [f32; 2],
    size: [usize; 2],
    /// Whose the two sides are.
    sides: [u16; 2],
}
impl Tally {
    pub(super) fn round(wins: [u32; 2], began: u32, sides: [u16; 2]) -> Self {
        Self { wins, began, sides, ..Self::default() }
    }
}
impl Lab {
    /// Whether the fight can do without the laboratory's rules. His lady's servants need them to stand alone.
    pub fn natural(&self, r: &Rules) -> bool {
        let servant = |k: Option<usize>| k.is_some_and(|k| r.doom.servitor(UnitKind::at(k)).is_some());
        self.duel() && !servant(self.show.unit) && !servant(self.show.foe)
    }
}
impl Sim {
    /// Whether this kind serves the horde or the wild. All others take orders, on either side.
    fn feral(r: &Rules, k: UnitKind) -> bool {
        let d = &r.units[k];
        d.scales_with_waves
            || d.wild.active() && !d.contract
            || war::lord(k)
            || r.legion.kin(k).is_some()
            || r.doom.servitor(k).is_some()
    }
    /// The extra seat of the second side. It takes orders or hunts by itself, as its kind does.
    pub(super) fn rival_mode(r: &Rules, foe: UnitKind) -> crate::seats::Mode {
        let mut mode = r.mode.clone();
        let mut slot = mode.slot(mode.viewer()).clone();
        slot.id = SeatId(mode.seats.len() as u8);
        slot.team = 9;
        slot.color = [214, 70, 58];
        slot.base = false;
        if Self::feral(r, foe) {
            slot.controller = crate::seats::Controller::Director
        }
        mode.seats.push(slot);
        mode
    }
    /// How far this kind strikes by its own rules, from its middle.
    pub(super) fn rule_reach(&self, r: &Rules, k: UnitKind) -> f32 {
        if war::lord(k) {
            let form = UnitKind::LORDS.iter().position(|l| *l == k).unwrap();
            return r.war.forms[form].reach;
        }
        if let Some(m) = r.sky.machine(k) {
            return m.reach;
        }
        if let Some(m) = r.arcane.mage(k) {
            return m.moves.first().map_or(m.body, |w| w.cast);
        }
        if let Some(m) = r.legion.kin(k) {
            return m.moves[0].range.unwrap_or(m.range);
        }
        if let Some((_, s)) = r.doom.servitor(k) {
            return s.reach * r.war.forms[war::VIGIL].scale;
        }
        if let Some(f) = r.tide.fighter(k) {
            return f.blow.range;
        }
        let d = &r.units[k];
        if d.scales_with_waves { d.range.max(d.body + r.zombie.reach_soldier) } else { d.range }
    }
    fn muster_one(&mut self, r: &Rules, seat: SeatId, k: UnitKind, p: P, yaw: f32, [skills, top]: [bool; 2]) -> u32 {
        self.s.spawn(r, seat, k, p, false);
        let u = self.s.units.last_mut().unwrap();
        u.yaw = yaw;
        let (id, hp, max) = (u.id, u.hp, u.max);
        if war::lord(k) {
            self.s.war.mode = 2;
            let form = UnitKind::LORDS.iter().position(|l| *l == k).unwrap();
            self.s.war.actors.push(war::Lord { seat, id, form, hp, max, yaw, ..Default::default() });
        }
        if is_hero(k) && self.s.seats[seat].leader.id == 0 {
            self.as_seat(seat, |g| {
                g.hero_spawned(r, k);
                g.groom(r, k, top);
                g.s.seats[seat].leader.toggles = [skills; 5]
            });
        }
        if k == GHOUL {
            // What it is worth comes from the knight who raised it.
            let knight = UnitKind::FROST_KNIGHT;
            self.s.seats[seat].hero = Some(knight);
            self.as_seat(seat, |g| g.groom(r, knight, false))
        }
        id
    }
    /// Both sides in their files, `gap` metres of open ground between the foremost bodies.
    pub(super) fn line_up(&mut self, r: &Rules, show: &Exhibit, k: UnitKind) -> (Vec<u32>, Vec<(u32, P)>, [u16; 2]) {
        let foe = show.foe.map_or(UnitKind::WALKER, UnitKind::at);
        let me = self.s.acting;
        let rival = SeatId(self.s.mode.seats.len() as u8 - 1);
        let nature = |k: UnitKind, or: SeatId| {
            if r.units[k].wild.active() && !r.units[k].contract {
                self.s.guards()
            } else if Self::feral(r, k) {
                self.s.raider()
            } else {
                or
            }
        };
        let here = nature(k, me);
        // The horde and the wild let each other be, so the second of them comes as a stranger.
        let there = if here == me { nature(foe, rival) } else { rival };
        let (a, b) = (r.units[k].body, r.units[foe].body);
        let gap = show.gap.unwrap_or(9.).clamp(0., 40.) + a + b;
        let place = |j: usize, n: usize, body: f32| {
            let step = (body * 2.3).max(1.1);
            let file = n.min(FILE);
            let side = (j % file) as f32 - (file - 1) as f32 * 0.5;
            (side * step, (j / file) as f32 * step)
        };
        let own = show.friends.clamp(1, if war::lord(k) || is_hero(k) { 1 } else { 40 });
        let many = show.foes.clamp(1, if war::lord(foe) || is_hero(foe) { 1 } else { 120 });
        let ours = (0..own)
            .map(|j| {
                let (x, z) = place(j, own, a);
                self.muster_one(r, here, k, HOME.offset(x, -z), 0., [show.skills, show.level > 0])
            })
            .collect();
        let theirs = (0..many)
            .map(|j| {
                let (x, z) = place(j, many, b);
                let p = HOME.offset(x, gap + z);
                (self.muster_one(r, there, foe, p, std::f32::consts::PI, [show.skills, false]), p)
            })
            .collect();
        self.s.events.rows.clear();
        if show.sturdy {
            // Nobody may fall to a single blow either.
            for u in &mut self.s.units {
                u.max = u.max.max(100_000.);
                u.hp = u.max
            }
        }
        (ours, theirs, [here.bit(), there.bit()])
    }
    /// Before each step of a fight.
    pub(super) fn spar(&mut self, r: &Rules, lab: &mut Lab) -> bool {
        let t = self.s.step;
        let show = lab.show;
        let force = |g: &Sim, side: u16| -> f32 {
            g.s.units.iter().filter(|u| u.alive() && u.seat.in_set(side)).map(|u| u.hp).sum()
        };
        let [me, foes] = lab.score.sides;
        let now = [force(self, me), force(self, foes)];
        let alive = |g: &Sim, side: u16| g.s.units.iter().filter(|u| u.alive() && u.seat.in_set(side)).count();
        let count = [alive(self, me), alive(self, foes)];
        let score = &mut lab.score;
        if t == score.began {
            score.size = count;
        } else {
            let far = lab.measured;
            for (side, ours) in [(1, true), (0, false)] {
                let damage = score.before[side] - now[side];
                if damage > 0.01 {
                    score.dealt[usize::from(!ours)] += damage;
                    if score.blows.len() == KEPT {
                        score.blows.remove(0);
                    }
                    score.blows.push(Blow { step: t, damage, far, ours });
                }
            }
        }
        if score.over == 0 && (count[0] == 0 || count[1] == 0) {
            score.over = t;
            if count[0] + count[1] > 0 {
                score.wins[usize::from(count[0] == 0)] += 1
            }
        }
        if score.over > 0 {
            return t >= score.over + ticks(AFTER);
        }
        if show.sturdy {
            for u in self.s.units.iter_mut().filter(|u| u.alive()) {
                u.hp = u.max
            }
        }
        lab.score.before = [force(self, me), force(self, foes)];
        if show.skills && t.is_multiple_of(10) {
            for seat in [self.s.acting, SeatId(self.s.mode.seats.len() as u8 - 1)] {
                let h = &mut self.s.seats[seat].leader;
                if h.id != 0 {
                    h.mana = h.mana.max(9999.);
                }
            }
        }
        // Those who take orders are sent on to the nearest foe. The horde is told whom to hunt.
        let places: Vec<(P, u16, u32, f32)> =
            self.s.units.iter().filter(|u| u.alive()).map(|u| (u.pos, u.seat.bit(), u.id, r.units[u.k].body)).collect();
        lab.measured = 0.;
        for i in 0..self.s.units.len() {
            let u = self.s.units[i];
            if !u.alive() || u.hold {
                continue;
            }
            let against = self.s.teams.foes(u.seat);
            let near = places
                .iter()
                .filter(|q| q.1 & against != 0)
                .map(|q| (q.0.dist2(u.pos), q))
                .min_by(|a, b| a.0.total_cmp(&b.0));
            let Some((d2, q)) = near else { continue };
            if u.id == lab.subject {
                lab.measured = math::sqrt(d2)
            }
            if war::lord(u.k) || !(t + u.id).is_multiple_of(4) {
                continue;
            }
            let guided = self.s.teams.guided(u.seat);
            let hand = r.units[u.k].hand_to_hand();
            let stop = self.rule_reach(r, u.k).max(self.stats(r, &u).range) * if hand { 0.96 } else { 0.94 }
                + if hand { q.3 * 0.9 } else { 0. };
            let v = &mut self.s.units[i];
            if guided {
                let far = d2 > stop * stop;
                v.goal = far.then_some(q.0);
                v.tolerance = stop;
                v.due = 0;
            } else if v.windup == 0 && v.camp == 0 {
                v.victim = q.2;
                v.target_site = false;
                v.due = t + 6;
            }
        }
        false
    }
    /// What the laboratory's panel reads. Lengths are metres from middle to middle, times are seconds.
    pub fn lab_note(&self, r: &Rules) -> Value {
        let Some(lab) = &self.lab else { return Value::Null };
        let foes = if lab.duel() { lab.score.sides[1] } else { self.s.teams.foes(self.s.acting) };
        let u = self.s.units.iter().find(|u| u.id == lab.subject && u.alive());
        let Some(u) = u else {
            return json!({"wins":lab.score.wins,"over":lab.score.over>0,"sides":self.sides(lab)});
        };
        let mark = self
            .s
            .units
            .iter()
            .filter(|v| v.alive() && v.seat.in_set(foes))
            .min_by(|a, b| a.pos.dist2(u.pos).total_cmp(&b.pos.dist2(u.pos)));
        let stats = self.stats(r, u);
        let d = &r.units[u.k];
        let mut reach = self.rule_reach(r, u.k);
        if u.hero() {
            reach = stats.range
        }
        json!({"id":u.id,"k":u.k,"begun":lab.spent,"p":u.pos,"prev":u.prev,"yaw":u.yaw,"body":d.body,"reach":reach,"min":d.min,"rate":stats.rate,"power":stats.damage,
            "melee":d.hand_to_hand(),"swing":if u.swing>0 {json!((self.s.step-u.swing) as f32*DT)} else {Value::Null},
            "mark":mark.map(|v|json!({"id":v.id,"k":v.k,"p":v.pos,"prev":v.prev,"body":r.units[v.k].body,"reach":self.rule_reach(r,v.k),"far":math::sqrt(v.pos.dist2(u.pos))})),
            "wins":lab.score.wins,"over":lab.score.over>0,"sides":self.sides(lab),"dealt":lab.score.dealt,
            "time":(self.s.step-lab.score.began) as f32*DT,
            "blows":lab.score.blows.iter().map(|b|json!([(b.step-lab.score.began) as f32*DT,b.damage,b.far,b.ours])).collect::<Vec<_>>()})
    }
    fn sides(&self, lab: &Lab) -> Value {
        let [me, foes] =
            if lab.duel() { lab.score.sides } else { [self.s.acting.bit(), self.s.teams.foes(self.s.acting)] };
        let side = |mask: u16, n: usize| {
            let (mut alive, mut hp, mut max) = (0, 0., 0.);
            for u in self.s.units.iter().filter(|u| u.alive() && u.seat.in_set(mask)) {
                alive += 1;
                hp += u.hp;
                max += u.max;
            }
            json!([alive, n.max(alive), hp, max])
        };
        json!([side(me, lab.score.size[0]), side(foes, lab.score.size[1])])
    }
}
