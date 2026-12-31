//! Validate the director's saved economy and queue before installing any state.
use super::*;
fn turn(n: u32) -> bool {
    n < 100_000_000
}
impl Colony {
    pub(crate) fn valid(&self, s: &State, r: &Rules) -> bool {
        let id = s.acting;
        let known = |k| k > 0 && k <= s.next_id;
        let points = |x: &f32| (0.0..1e12).contains(x);
        s.mode.slot(id).controller == Controller::Director
            && s.mode.waves.iter().any(|w| w.seat == id)
            && self.dice.valid()
            && self.research.valid(r, s, self.full)
            && self.casts.iter().all(|(&k, v)| known(k) && v.valid(r, s, id, k))
            && self.expansion.valid(r, s, self.full)
            && self.goods.iter().all(|x| (0..100_000_000).contains(x))
            && self.remainder.iter().all(|x| (0..100).contains(x))
            && (0..=r.colony.pit.1).contains(&self.consumed)
            && (0..1_000_000_000).contains(&self.spent)
            && turn(self.next)
            && turn(self.training)
            && turn(self.built)
            && turn(self.sent)
            && turn(self.raids)
            && self.objective.is_none_or(|p| s.inside(p))
            && self.planned.is_none_or(|d| d < 4)
            && self.fire.iter().chain(&self.worth).chain(&self.army).all(points)
            && self
                .reports
                .iter()
                .all(|b| known(b.id) && b.seen <= s.step && s.inside(b.p) && points(&b.fire) && points(&b.worth))
            && self.valid_nests(s, r)
            && self
                .gathering
                .iter()
                .all(|&(k, t)| known(k) && turn(t) && s.units.iter().find(|u| u.id == k).is_none_or(|u| u.seat == id))
            && (self.full
                || self.hatch.is_empty() && self.gathering.is_empty() && self.rot.is_empty() && self.lane.is_none())
    }
    fn valid_nests(&self, s: &State, r: &Rules) -> bool {
        let id = s.acting;
        let site = |k| s.sites.iter().find(|b| b.id == k && b.seat == id);
        let known = |k| k > 0 && k <= s.next_id;
        self.rot.iter().all(|a| {
            known(a.owner)
                && s.inside(a.p)
                && (0.0..=a.size).contains(&a.grown)
                && a.size <= s.width() as f32
                && turn(a.since)
                && a.lost <= s.step
                && (a.lost > 0 || site(a.owner).is_some_and(|b| r.buildings[b.k].zone > 0. && b.p == a.p))
        }) && self.lane.is_none_or(|(door, p, t)| site(door).is_some_and(|b| nest(b.k)) && s.inside(p) && turn(t))
            && self.hatch.len() <= MAX_BODIES
            && self.hatch.iter().all(|h| {
                h.at <= h.batch
                    && turn(h.batch)
                    && site(h.door).is_some_and(|b| {
                        b.ready()
                            && ((nest(b.k) || r.colony.expansion && b.k == B::PORTAL)
                                && (UnitKind::WALKERS.contains(&h.kind)
                                    || matches!(h.kind, UnitKind::RUNNER | UnitKind::FATTY)
                                    || h.kind == r.colony.mutations.ram
                                        && self.research.done.contains(&mutations::Kind::Siege)
                                    || b.k == B::NEST
                                        && r.colony.mutations.elders.contains(&h.kind)
                                        && self.research.done.contains(&mutations::Kind::Hatch)
                                        && !self.research.born.iter().any(|&(door, _)| door == b.id)
                                        && self
                                            .hatch
                                            .iter()
                                            .filter(|q| q.door == b.id && r.colony.mutations.elders.contains(&q.kind))
                                            .count()
                                            == 1)
                                || r.colony.expansion
                                    && (b.k, h.kind) == (r.outworks.marshal.at, r.outworks.marshal.unit)
                                || r.workshop(b.k).is_some_and(|f| f.product == h.kind))
                    })
            })
    }
}
