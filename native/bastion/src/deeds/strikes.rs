//! Shared targeting, damage and displacement for move contacts.
use super::*;

impl Foe {
    fn compare(&self, other: &Self, p: P) -> std::cmp::Ordering {
        self.p.dist2(p).total_cmp(&other.p.dist2(p)).then(self.id.cmp(&other.id))
    }
}
impl Sim {
    /// A fighter keeps its victim while it is in reach. Otherwise ties go to the lower ID.
    pub(super) fn preferred_foe(&self, r: &Rules, u: &Body, reach: f32) -> Option<Foe> {
        let mut best: Option<Foe> = None;
        self.visit_foes(r, u.seat, u.pos, reach, |q| {
            if q.id == u.victim {
                best = Some(q);
                return false;
            }
            if best.is_none_or(|b| q.compare(&b, u.pos).is_lt()) {
                best = Some(q)
            }
            true
        });
        best
    }
    fn visit_foes(&self, r: &Rules, seat: SeatId, p: P, reach: f32, mut visit: impl FnMut(Foe) -> bool) {
        self.near.visit(p, reach + 3., |i| {
            let u = &self.s.units[i];
            let body = r.units[u.k].body;
            if u.alive() && self.s.teams.hostile(seat, u.seat) && u.pos.dist2(p) <= math::square(reach + body) {
                return visit(Foe { i, id: u.id, p: u.pos, r: body });
            }
            true
        });
    }
    /// Living enemies of `seat` whose bodies reach into the circle, nearest first.
    pub(super) fn foes_near(&self, r: &Rules, seat: SeatId, p: P, reach: f32) -> Vec<Foe> {
        let mut out = vec![];
        self.visit_foes(r, seat, p, reach, |q| {
            out.push(q);
            true
        });
        out.sort_unstable_by(|a, b| a.compare(b, p));
        out
    }
    pub(super) fn swing(&self, r: &Rules, by: Who) -> f32 {
        match self.near.index_of(&by.id) {
            Some(&i) if self.s.teams.guided(by.seat) => self.stats(r, &self.s.units[i]).damage,
            _ => r.units[by.k].damage,
        }
    }
    pub(super) fn harm(&mut self, r: &Rules, by: Who, i: usize, power: f32) {
        self.harm_as(r, by, i, power, r.units[by.k].attack)
    }
    pub(super) fn harm_as(&mut self, r: &Rules, by: Who, i: usize, power: f32, attack: DamageKind) {
        let t = self.s.step;
        let mut u = self.s.units[i];
        if !u.alive() {
            return;
        }
        let def = self.s.actor_spec(r, u.k);
        let led = self.s.teams.guided(u.seat);
        let extra = if led {
            self.stats(r, &u).armor - def.armor
        } else {
            (u.armor_extra(r, t) - self.s.band.broken(u.id, t)).max(-def.armor)
        };
        let factor = if led { self.s.guard_factor(r, &u) } else { 1. };
        u.hit = t;
        u.asleep = false;
        u.credit = Some(by.seat);
        u.wound(r, t, r.damage(power, attack, def, extra) * factor, false, &mut self.s.events);
        self.s.units[i] = u;
    }
    pub(super) fn stagger(&mut self, r: &Rules, i: usize, seconds: f32) {
        if !self.protected(&self.s.units[i]) && !self.firm(r, i) {
            let u = &mut self.s.units[i];
            u.stun = u.stun.max(self.s.step + ticks(seconds));
            u.windup = 0
        }
    }
    /// A sunken guard that stands its ground is not moved.
    pub(super) fn firm(&self, r: &Rules, i: usize) -> bool {
        let u = &self.s.units[i];
        self.protected(u)
            || r.tide.fighter(u.k).is_some_and(|f| f.skills.iter().any(|d| d.key == Move::Slam))
                && u.prev.dist2(u.pos) < 0.0001
    }
    pub(super) fn heave(&mut self, r: &Rules, i: usize, yaw: f32, by: f32) {
        if !self.firm(r, i) && self.s.units[i].alive() {
            let mut u = self.s.units[i];
            self.slide_foe(&mut u, yaw, by);
            self.s.units[i] = u;
        }
    }
}

#[test]
fn one_target_matches_the_sorted_list_with_ties_and_a_dead_victim() {
    let (r, mut g) = crate::tests::setup();
    g.s.units.clear();
    g.s.spawn(&r, g.s.acting, UnitKind::RANGER, P(0., 0.), false);
    for z in [1., -1., 2., 3.] {
        g.s.spawn(&r, g.s.raider(), UnitKind::WALKER, P(0., z), false);
    }
    g.near.rebuild(&g.s.units);
    g.s.units[4].hp = 0.;
    let mut u = g.s.units[0];
    for reach in [0., 1., 5.] {
        let near = g.foes_near(&r, u.seat, u.pos, reach);
        for target in &g.s.units {
            u.victim = target.id;
            let expected = near.iter().find(|q| q.id == u.victim).or(near.first());
            assert_eq!(g.preferred_foe(&r, &u, reach).map(|q| q.id), expected.map(|q| q.id));
        }
    }
}
