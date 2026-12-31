//! Bodies that overlap push each other apart. The first six contacts count.
use super::quads::{lanes, wide};
use super::*;
use crate::math;
use glam::Vec4;

impl Nearby {
    // Gather just before steering, after abilities/knockback. The main unit array is never reordered.
    pub fn prepare(&mut self, r: &Rules, s: &State) {
        self.turned = s.step & 1 == 1;
        self.heard = s.events.rows.len();
        self.survey(r, &s.units, s.step)
    }
    /// `u` is the body in row `i`, which may be ahead of what `units` says of it.
    pub fn push(&self, i: usize, u: &Body, units: &[Body], r: &Rules) -> P {
        self.pressure::<true>(i, u, units, r)
    }
    pub fn passing_sleepers(&self, i: usize, u: &Body, units: &[Body], r: &Rules) -> P {
        if self.resting { self.pressure::<false>(i, u, units, r) } else { self.push(i, u, units, r) }
    }
    fn pressure<const RESTING: bool>(&self, i: usize, u: &Body, units: &[Body], r: &Rules) -> P {
        let d = &r.units[u.k];
        let mut sum = Push { row: i as u16, id: u.id, p: u.pos, body: d.body, x: 0., z: 0., count: 0 };
        let reach = (d.body * 2.).max(1.6);
        let touching = |c: &Cell| {
            let group = self.groups.get(c.rank as usize).filter(|_| c.end != 0)?;
            (group.dist2(u.pos) < math::square(group.widest + d.body)).then(|| self.quads(c, group))
        };
        if self.turned && d.enlisted(u.k) {
            self.region_back(u.pos, reach, |c| {
                touching(c).is_none_or(|quads| quads.rchunks(SPAN).all(|q| sum.add::<RESTING>(q.iter().rev(), units)))
            })
        } else {
            self.region(u.pos, reach, |c| {
                touching(c).is_none_or(|quads| quads.chunks(SPAN).all(|q| sum.add::<RESTING>(q.iter(), units)))
            })
        }
        P(sum.x.clamp(-0.09, 0.09), sum.z.clamp(-0.09, 0.09))
    }
}
/// As many quads as have their lanes in one mask.
const SPAN: usize = 16;
struct Push {
    row: u16,
    id: u32,
    p: P,
    body: f32,
    x: f32,
    z: f32,
    count: usize,
}
impl Push {
    /// Takes in a span of bodies. False once enough of them push. Who touches whom is anybody's guess, so the whole
    /// span is measured first, without a branch.
    #[inline]
    fn add<'a, const RESTING: bool>(
        &mut self,
        quads: impl ExactSizeIterator<Item = &'a Quad> + Clone,
        units: &[Body],
    ) -> bool {
        let (at, body) = (wide(self.p), Vec4::splat(self.body));
        let mut hits = 0;
        for (n, q) in quads.clone().enumerate() {
            let reach = q.radius() + body;
            hits |= u64::from(q.dist2(at).cmplt(reach * reach).bitmask()) << (4 * n)
        }
        for n in lanes(hits) {
            let (q, i) = (quads.clone().nth(n / 4).unwrap(), n % 4);
            let other = q.rows[i];
            if other == self.row || !RESTING && units[other as usize].asleep {
                continue;
            }
            let (ax, az) = (self.p.0 - q.x[i], self.p.1 - q.z[i]);
            let dd = math::square(ax) + math::square(az);
            let d = math::sqrt(dd).max(0.01);
            let w = (q.radius[i] + self.body - d) * 0.16 / d;
            self.x += ax * w;
            self.z += az * w;
            self.count += 1;
            if dd == 0. {
                self.x += if self.id < units[other as usize].id { 0.025 } else { -0.025 }
            }
            if self.count == 6 {
                return false;
            }
        }
        true
    }
}
#[cfg(test)]
impl Nearby {
    fn reference_push(&self, u: &Body, units: &[Body], r: &Rules) -> P {
        let mut dx = 0.;
        let mut dz = 0.;
        let mut count = 0;
        let radius = r.units[u.k].body;
        self.visit(u.pos, (radius * 2.).max(1.6), |i| {
            let v = &units[i];
            if u.id == v.id || !v.alive() {
                return true;
            }
            let radius = r.units[u.k].body + r.units[v.k].body;
            let dd = u.pos.dist2(v.pos);
            if dd < radius * radius {
                let d = math::sqrt(dd).max(0.01);
                let w = (radius - d) * 0.16 / d;
                dx += (u.pos.0 - v.pos.0) * w;
                dz += (u.pos.1 - v.pos.1) * w;
                count += 1;
                if dd == 0. {
                    dx += if u.id < v.id { 0.025 } else { -0.025 }
                }
            }
            count < 6
        });
        P(dx.clamp(-0.09, 0.09), dz.clamp(-0.09, 0.09))
    }
}
#[test]
fn contacts_match_sequential_reference() {
    let (r, _) = crate::tests::setup();
    let mut g = crate::traces::Scene::Five.start(&r);
    for _ in 0..53 {
        g.step(&r)
    }
    g.s.step = 0;
    g.s.events.rows.clear();
    g.near.rebuild(&g.s.units);
    g.near.prepare(&r, &g.s);
    let (s, grid) = (&mut g.s, &mut g.near);
    for i in 0..s.units.len() {
        let u = s.units[i];
        assert_eq!(grid.push(i, &u, &s.units, &r), grid.reference_push(&u, &s.units, &r), "unit {i}");
        let p = u.pos.offset(0.05, -0.12);
        s.units[i].pos = p;
        if u.alive() {
            grid.moved(i, p)
        }
        if i % 31 == 0 {
            let whole = s.units[i].hp + s.units[i].max;
            s.units[i].damage(0, whole * 1e3, &mut s.events);
            grid.bury(&s.events.rows)
        }
    }
    grid.inspect(s)
}
