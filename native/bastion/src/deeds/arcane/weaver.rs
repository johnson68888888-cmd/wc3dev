//! The weaver of time: her two mirror images, the shapes of other archmages she calls, and the friends she brings home
//! through the rift. Images and shapes are new bodies with an end. Whoever is brought home is himself, only elsewhere.
use super::*;
const OTHERS: [Id; 4] = [Id::Pyre, Id::Frost, Id::Archon, Id::Thunder];
/// Two of the other four, never the same twice running, by the number of the cast.
fn called_by(cast: u32) -> [Id; 2] {
    let a = cast as usize % 4;
    [OTHERS[a], OTHERS[(a + 1 + cast as usize / 4 % 3) % 4]]
}
impl Sim {
    #[allow(clippy::too_many_arguments)]
    fn conjure(&mut self, r: &Rules, m: &Mage, maker: &Body, id: Id, p: P, share: f32, lasts: f32) {
        let kin = r.arcane.of(id);
        let own = |g: &Mage| g.ghost.is_some_and(|g| g.of == m.id);
        let had = self.s.realm.mages.iter().filter(|g| own(g)).count() + self.ghosts_of(m.id);
        if had >= echo::MOST || self.s.units.len() >= MAX_BODIES {
            return;
        }
        let p = if self.field.pass(p, maker.seat) { p } else { maker.pos };
        self.s.spawn(r, maker.seat, kin.unit, p, false);
        let now = self.s.step;
        let u = self.s.units.last_mut().unwrap();
        u.hp = u.max * 0.5;
        u.yaw = maker.yaw;
        u.victim = m.mark;
        let mut g = Mage::new(u.id, kin);
        g.mark = m.mark;
        g.ghost = Some(Ghost { of: m.id, share, from: now, until: now + ticks(lasts) });
        self.s.realm.mages.push(g)
    }
    /// Images that are already on the field: they carry their maker's number while the court is being stepped.
    fn ghosts_of(&self, who: u32) -> usize {
        self.s.units.iter().filter(|u| u.alive() && u.condition.echo == who).count()
    }
    /// Images fade when their time is up, or with her.
    pub(super) fn fade_ghosts(&mut self, r: &Rules) {
        let now = self.s.step;
        let mages = std::mem::take(&mut self.s.realm.mages);
        for m in &mages {
            let Some(g) = m.ghost else { continue };
            let Some(i) = self.s.units.iter().position(|u| u.id == m.id) else { continue };
            self.s.units[i].condition.echo = g.of;
            let maker = self.near.index_of(&g.of).is_some_and(|&i| self.s.units[i].alive());
            if g.until > now && maker {
                continue;
            }
            let u = self.s.units[i];
            self.sign(r, Sign::Fade, u.pos, 0., u.yaw, r.units[u.k].height, &[]);
            // Nothing falls where it stood.
            let u = &mut self.s.units[i];
            u.hp = 0.;
            u.age = GONE
        }
        self.s.realm.mages = mages
    }
    /// Friends on their feet who can be fetched: nobody already at her side, and in a match only the badly hurt.
    pub(super) fn strays(&self, r: &Rules, m: &Mage, u: &Body) -> Vec<(usize, f32)> {
        if m.ghost.is_some() {
            return vec![];
        }
        let _ = r;
        let mut out = vec![];
        self.near.visit(u.pos, echo::RECALL, |i| {
            let q = &self.s.units[i];
            let d = q.pos.dist2(u.pos);
            let share = q.hp / q.max;
            if q.id != u.id
                && q.alive()
                && !q.asleep
                && q.condition.echo == 0
                && q.condition.casting <= self.s.step
                && self.s.teams.friendly(u.seat, q.seat)
                && !crate::war::lord(q.k)
                && !q.hero()
                && d > 49.
                && d < math::square(echo::RECALL)
                && share < 0.5
            {
                out.push((i, share))
            }
            true
        });
        out.sort_by(|a, b| a.1.total_cmp(&b.1).then(self.s.units[a.0].id.cmp(&self.s.units[b.0].id)));
        out.truncate(14);
        out
    }
    fn bring_home(&mut self, r: &Rules, m: &Mage, u: &Body) {
        let mut taken: Vec<(P, f32)> = vec![];
        self.near.visit(u.pos, 9., |j| {
            let q = &self.s.units[j];
            if q.alive() {
                taken.push((q.pos, r.units[q.k].body))
            }
            true
        });
        for (i, _) in self.strays(r, m, u) {
            let q = self.s.units[i];
            let wide = r.units[q.k].body;
            let Some(at) = self.berth(r, u, wide, &taken) else { continue };
            taken.push((at, wide));
            self.sign(r, Sign::HomeCome, at, 0., u.yaw, wide * 4. + 0.6, &[q.pos.0, 0., q.pos.1]);
            let until = self.s.step + ticks(6.);
            let q = &mut self.s.units[i];
            (q.pos, q.prev, q.goal) = (at, at, None);
            q.hp = (q.hp + q.max * echo::HEAL).min(q.max);
            q.condition.guard = q.max * echo::SHIELD;
            self.s.realm.shelter.insert(q.id, until);
        }
    }
    /// A free spot for a body near her: on open ground and clear of `taken`.
    fn berth(&self, r: &Rules, u: &Body, wide: f32, taken: &[(P, f32)]) -> Option<P> {
        let body = r.units[u.k].body;
        for ring in 0..4 {
            let out = body + 2. + ring as f32 * 1.6;
            for k in 0..14usize {
                let side = if k % 2 == 1 { 1. } else { -1. };
                let turn = u.yaw + side * k.div_ceil(2) as f32 / 14. * std::f32::consts::TAU;
                let p = u.pos.along(turn, out);
                if self.field.pass(p, u.seat) && taken.iter().all(|t| t.0.dist2(p) > math::square(t.1 + wide + 0.25)) {
                    return Some(p);
                }
            }
        }
        None
    }
    /// Three real casts, and the fourth is made once more by a phantom, which counts for nothing.
    fn count_cast(&mut self, r: &Rules, m: &mut Mage, u: &Body, h: Hand) {
        if m.ghost.is_some() {
            return;
        }
        m.casts += 1;
        if m.casts <= echo::EVERY {
            return;
        }
        m.casts = 0;
        self.sign(r, Sign::Phantom, u.pos, 0., u.yaw, 1., &[]);
        for wait in [0.45, 0.65, 0.85] {
            self.falls_due(wait, Fate::Echo, h, u.pos, u.yaw, 1., &[m.mark as f32])
        }
    }
    pub(super) fn echo(&mut self, r: &Rules, d: &Due) {
        let mark = d.keys[0] as u32;
        let to = self.towards(r, mark, d.p.along(d.yaw, 9.));
        for side in [-1., 1.] {
            let p = super::super::tide::ahead(d.p, d.yaw, 1., side * 1.6);
            let how = Throw { bend: side * 4., ..throw(25., d.h.dmg * 0.6) };
            self.shoot(Dart::Thread, d.h, [p.0, 2.4, p.1], to, mark, how)
        }
    }
    pub(super) fn weave(&mut self, r: &Rules, m: &mut Mage, i: usize, act: Verse, k: usize, h: Hand) {
        let u = self.s.units[i];
        let (p, yaw) = (u.pos, u.yaw);
        match (act, k) {
            (Verse::Attack, _) => {
                let to = self.towards(r, m.mark, m.aim);
                for side in [-1., 1.] {
                    let how = Throw { bend: side * 2.4, arc: 0.5, ..throw(25., h.dmg * 0.6) };
                    self.shoot(Dart::Thread, h, hand(&u, 1., 2.1, side * 0.5), to, m.mark, how)
                }
            }
            (Verse::Mirror, _) => {
                self.count_cast(r, m, &u, h);
                self.sign(r, Sign::Masks, p, 0., yaw, 1., &[]);
                for side in [-1., 1.] {
                    self.conjure(r, m, &u, Id::Weaver, spot(&u, 0.4, side * 2.6), echo::SHARE, echo::CLONES)
                }
            }
            (Verse::Call, 0) => {
                self.count_cast(r, m, &u, h);
                for side in [-1., 1.] {
                    self.sign(r, Sign::Gate, spot(&u, 3.2, side * 2.8), 0., yaw, 1., &[])
                }
            }
            (Verse::Call, _) => {
                for (id, side) in called_by(m.cast).into_iter().zip([-1., 1.]) {
                    self.conjure(r, m, &u, id, spot(&u, 3.2, side * 2.8), 0.5, echo::CALLED)
                }
            }
            (Verse::Ultimate, 0) => {
                self.count_cast(r, m, &u, h);
                let path: Vec<f32> = self
                    .strays(r, m, &u)
                    .into_iter()
                    .flat_map(|(i, _)| [self.s.units[i].pos.0, 0., self.s.units[i].pos.1])
                    .collect();
                self.sign(r, Sign::Rifts, p, 0., yaw, 1., &path)
            }
            _ => {
                self.sign(r, Sign::Muster, p, 0., yaw, 7., &[]);
                self.bring_home(r, m, &u)
            }
        }
    }
}
/// Older than any body that is still kept.
const GONE: u32 = 60 * HZ;
