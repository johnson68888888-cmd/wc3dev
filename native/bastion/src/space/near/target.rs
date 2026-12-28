//! Skip bins beyond a known closer unit, except when they may contain a retaliatory target.
//! The bounds are sampled after knockback. Orders change victims but never move the participants.
use super::*;

#[derive(Default)]
pub(super) struct Bounds {
    min: P,
    max: P,
    widest: f32,
    threats: u64,
}
impl Bounds {
    fn from(p: P) -> Self {
        Self { min: p, max: p, widest: 0., threats: 0 }
    }
    fn add(&mut self, u: &Body, body: f32, t: u32) {
        self.widest = self.widest.max(body);
        self.min.0 = self.min.0.min(u.pos.0);
        self.min.1 = self.min.1.min(u.pos.1);
        self.max.0 = self.max.0.max(u.pos.0);
        self.max.1 = self.max.1.max(u.pos.1);
        if u.victim != 0 && (u.windup > 0 || u.cool > t) {
            self.threats |= tag(u.victim)
        }
    }
    #[inline]
    fn dist2(&self, p: P) -> f32 {
        let x = (self.min.0 - p.0).max(p.0 - self.max.0).max(0.);
        let z = (self.min.1 - p.1).max(p.1 - self.max.1).max(0.);
        math::square(x) + math::square(z)
    }
}
fn tag(id: u32) -> u64 {
    1 << (id & 63)
}

impl Nearby {
    pub fn mark_bounds(&mut self, r: &Rules, units: &[Body], t: u32) {
        self.bounds.clear();
        self.locations.resize(units.len(), 0);
        for c in &mut self.cells {
            if c.first == c.end {
                continue;
            }
            c.quad = self.bounds.len() as u32;
            let indexes = &self.order[c.first as usize..c.end as usize];
            let mut area = Bounds::from(units[indexes[0] as usize].pos);
            for &i in indexes {
                self.locations[i as usize] = c.quad;
                let u = &units[i as usize];
                area.add(u, r.units[u.k].body, t)
            }
            self.bounds.push(area);
        }
    }
    pub fn update_mark(&mut self, i: usize, u: &Body, t: u32) {
        if !self.bounds.is_empty() && u.victim != 0 && (u.windup != 0 || u.cool > t) {
            self.bounds[self.locations[i] as usize].threats |= tag(u.victim)
        }
    }
    pub fn clear_bounds(&mut self) {
        self.bounds.clear()
    }
    pub fn nearest_for(
        &self,
        r: &Rules,
        units: &[Body],
        p: P,
        reach: Reach,
        mask: u16,
        defend: (u32, u32),
    ) -> Option<usize> {
        let range = reach.range;
        let mut best = range;
        let mut out = None;
        let mut retaliating = false;
        let tag = if defend.0 != 0 { tag(defend.0) } else { 0 };
        self.region(p, range + reach.widest(r), |c| {
            if c.mask & mask == 0 {
                return true;
            }
            if !self.bounds.is_empty() {
                let area = &self.bounds[c.quad as usize];
                let can_retaliate = tag & area.threats != 0;
                let limit = if can_retaliate && !retaliating { range } else { best };
                if (retaliating && !can_retaliate) || reach::beyond(area.dist2(p), limit, area.widest) {
                    return true;
                }
            }
            for &index in &self.order[c.first as usize..c.end as usize] {
                let j = index as usize;
                let u = &units[j];
                if u.seat.in_set(mask) && u.alive() && u.id != self.cloaked[u.seat.index()] {
                    let threat = defend.0 != 0 && u.victim == defend.0 && (u.windup != 0 || u.cool > defend.1);
                    if retaliating && !threat {
                        continue;
                    }
                    let limit = if threat != retaliating { range } else { best };
                    let (dist2, body) = (p.dist2(u.pos), reach.body(r, u.k));
                    if reach::beyond(dist2, limit, body) {
                        continue;
                    }
                    let d = reach::gap(dist2, body);
                    if d <= limit && (reach.min <= 0. || d >= reach.min) {
                        retaliating = threat;
                        best = d;
                        out = Some(j)
                    }
                }
            }
            true
        });
        out
    }
}

#[test]
fn bounds_follow_changed_attackers_and_knockback_without_changing_tie_order() {
    let (r, mut g) = crate::tests::setup();
    g.start(&r, 19, 1., true);
    let s = &mut g.s;
    let near = &mut g.near;
    near.rebuild(&s.units);
    // Abilities can move or kill an actor after the spatial index has already been rebuilt.
    for (i, u) in s.units.iter_mut().enumerate().step_by(11) {
        u.pos = u.pos.offset(3., 5.);
        if i.is_multiple_of(7) {
            u.hp = 0.
        }
    }
    let id = s.units[0].id;
    let owner = s.units[0].seat;
    let mask = s.teams.foes(owner);
    let target = s.units.iter().position(|u| u.alive() && u.seat.in_set(mask)).unwrap();
    let v = &mut s.units[target];
    v.cool = 120;
    let first = v.pos;
    near.mark_bounds(&r, &s.units, 20);
    s.units[target].victim = id;
    near.update_mark(target, &s.units[target], 20);
    let p = first.offset(7., 0.);
    assert_eq!(near.nearest_for(&r, &s.units, p, Reach::to(22.), mask, (id, 20)), Some(target));
    for u in s.units.iter().take(4000).step_by(7) {
        for (range, min) in [(0., 0.), (3., 0.), (12., 0.), (22., 6.)] {
            let reach = Reach { min, ..Reach::to(range) };
            let query = |n: &Nearby| n.nearest_for(&r, &s.units, u.pos, reach, mask, (u.id, 20));
            let optimized = query(near);
            let bounds = std::mem::take(&mut near.bounds);
            assert_eq!(optimized, query(near));
            near.bounds = bounds;
        }
    }
}
