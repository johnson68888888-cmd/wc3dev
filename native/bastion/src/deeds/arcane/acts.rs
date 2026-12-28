//! What the six ranks and the archmages of fire, frost, law and thunder do, by the fighter and the beat.
use super::*;

/// Share of what an archon's wall held back that he gives back.
const STORED: f32 = 0.7;
/// A friend of the court who has lost blood.
#[derive(Clone, Copy)]
pub(super) struct Hurt {
    pub i: usize,
    pub id: u32,
    pub p: P,
    pub share: f32,
}
impl Sim {
    /// Friends who have lost blood, the worst first.
    pub(super) fn wounded(&self, r: &Rules, u: &Body, reach: f32) -> Vec<Hurt> {
        let mut out = vec![];
        self.near.visit(u.pos, reach, |i| {
            let q = &self.s.units[i];
            let share = q.hp / q.max;
            if q.id != u.id
                && q.alive()
                && !q.asleep
                && share < 0.99
                && self.s.teams.friendly(u.seat, q.seat)
                && q.pos.dist2(u.pos) <= reach * reach
                && !crate::war::lord(q.k)
            {
                out.push(Hurt { i, id: q.id, p: q.pos, share })
            }
            true
        });
        let _ = r;
        out.sort_by(|a, b| a.share.total_cmp(&b.share).then(a.id.cmp(&b.id)));
        out
    }
    /// A bolt to `id` and on to `more` others near it, frost first and nobody twice.
    pub(super) fn chain_on(&mut self, r: &Rules, h: Hand, from: [f32; 3], id: u32, more: usize, reach: f32) {
        let mut seen = BTreeSet::new();
        let (mut at, mut next) = (from, id);
        for k in 0..=more {
            let Some(to) = self.body_of(r, next) else { return };
            seen.insert(next);
            let p = P(to[0], to[2]);
            self.sign(r, Sign::Link, p, to[1], 0., if k > 0 { 0.8 } else { 1. }, &at);
            if let Some(&i) = self.near.index_of(&next) {
                self.harm(r, h.by, i, h.dmg * (1. - k as f32 * 0.15))
            }
            self.pair(r, Pair::Conduct, h, next, 1.4);
            at = to;
            let mut near = self.in_disc(r, h.by, p, reach);
            near.retain(|q| !seen.contains(&q.id));
            let Some(q) = near.iter().find(|q| self.s.frosted(q.id)).or(near.first()) else { return };
            next = q.id
        }
    }
    pub(super) fn beat_of(&mut self, r: &Rules, kin: &Kin, m: &mut Mage, i: usize, act: Verse, k: usize) {
        use Verse::*;
        let u = self.s.units[i];
        let h = self.hand_of(r, m, &u);
        let (by, dmg) = (h.by, h.dmg);
        let c = kin.clip(act).at[k];
        let tip = hand(&u, c[0], c[1], c[2]);
        let (p, yaw) = (u.pos, u.yaw);
        let to = self.towards(r, m.mark, m.aim);
        match (kin.id, act) {
            (Id::Flame, Attack) => {
                let how = Throw { splash: 1.3, arc: 0.8, ..throw(17., dmg) };
                self.shoot(Dart::Ember, h, tip, to, m.mark, how)
            }
            (Id::Flame, Skill) => {
                self.sign(r, Sign::Firering, p, 0., yaw, 5., &[]);
                let near = self.in_disc(r, by, p, 5.);
                self.blast(r, by, p, 5., dmg * 2., force(1.6, 0.).rim(0.8));
                for q in near {
                    self.pair(r, Pair::Steam, h, q.id, 1.5);
                }
            }
            (Id::Storm, Attack) => self.chain_on(r, h, tip, m.mark, 2, 5.5),
            (Id::Storm, Skill) if k == 0 => self.sign(r, Sign::Drawn, P(tip[0], tip[2]), tip[1], yaw, 1., &[]),
            (Id::Storm, Skill) => self.chain_on(r, Hand { dmg: dmg * 2.2, ..h }, tip, m.mark, 3, 6.5),
            (Id::Rime, Attack) => self.shoot(Dart::Icicle, h, tip, to, m.mark, throw(20., dmg)),
            (Id::Rime, Skill) => {
                self.sign(r, Sign::ColdFan, P(tip[0], tip[2]), tip[1], yaw, 6.5, &[]);
                for id in self.sector(r, by, p, yaw, 6.5, 0.6, dmg * 1.3, force(0., 0.)) {
                    self.chill(r, id, 3.5)
                }
            }
            (Id::Archer, Attack) => self.shoot(Dart::Arrow, h, hand(&u, 0.5, 1.45, 0.1), to, m.mark, throw(42., dmg)),
            (Id::Archer, Skill) => {
                self.sign(r, Sign::LongShot, spot(&u, 0.6, 0.1), 1.1, yaw, 20., &[]);
                self.rake(r, by, p, yaw, 0.5, 20., 0.75, dmg * 3., force(1., 0.));
            }
            (Id::Rune, Attack) => {
                self.sign(r, Sign::Knuckle, spot(&u, 1.2, 0.1), 1.2, yaw, 1., &[]);
                self.sector(r, by, p, yaw, 2.6, 0.6, dmg, force(0.7, 0.));
            }
            (Id::Rune, Skill) => {
                self.raise_ward(&u, 2.6, 1.5, 4., 8);
                m.shield_end = self.s.step + ticks(4.);
                self.s.units[i].condition.guard = u.max * 0.35;
                self.sign(r, Sign::Guard, p, 0., yaw, 2.6, &[])
            }
            (Id::Dawn, _) => {
                let great = act == Skill;
                let all = self.wounded(r, &u, 12.);
                for q in all.into_iter().take(if great { 5 } else { 1 }) {
                    let from = hand(&u, 0.7, if great { 1.4 } else { 1.35 }, 0.);
                    let high = r.units[self.s.units[q.i].k].height * 0.5;
                    let path = [from[0], from[1], from[2], q.id as f32];
                    self.sign(r, if great { Sign::Hymn } else { Sign::Ray }, q.p, high, yaw, 1., &path);
                    let q = &mut self.s.units[q.i];
                    q.hp = (q.hp + dmg * if great { 1.6 } else { 1. }).min(q.max)
                }
            }
            (Id::Pyre, Attack) => {
                let how = Throw { splash: 1.2, arc: 0.7, ..throw(24., dmg) };
                self.shoot(Dart::Feather, h, tip, to, m.mark, how)
            }
            (Id::Pyre, Wall) => {
                let d = math::sqrt(m.aim.dist2(p)).clamp(4., 8.);
                let turned = yaw + std::f32::consts::FRAC_PI_2;
                self.sign(r, Sign::Firewall, spot(&u, d, 0.), 0., turned, 13., &[]);
                self.burns(Hand { dmg: dmg * 0.35, ..h }, spot(&u, d, 0.), turned, [13., 1.1], [0.1, 5.])
            }
            (Id::Pyre, Wind) => {
                self.sign(r, Sign::Firewind, p, 0., yaw, 11., &[]);
                for id in self.sector(r, by, p, yaw, 11., 0.55, dmg * 1.7, force(4., 0.)) {
                    self.pair(r, Pair::Steam, h, id, 1.);
                }
            }
            (Id::Pyre, Ultimate) if k == 0 => self.sign(r, Sign::Wings, m.aim, 0., yaw, WINGS[0], &[m.id as f32]),
            (Id::Pyre, Ultimate) => {
                let [side, long] = WINGS;
                self.sign(r, Sign::Fold, m.aim, 0., yaw, side, &[]);
                self.rake(r, by, m.aim, yaw, -long / 2., long / 2., side, dmg * 2.2, force(0.6, 0.));
                self.rake(r, by, m.aim, yaw, -long / 2., long / 2., 1.8, dmg * 3.6, force(2., 1.));
                self.burns(Hand { dmg: dmg * 0.35, ..h }, m.aim, yaw, [long, 1.4], [0.1, 3.5])
            }
            (Id::Frost, Attack) => self.shoot(Dart::Cone, h, tip, to, m.mark, Throw { splash: 1., ..throw(26., dmg) }),
            (Id::Frost, Ground) => {
                self.sign(r, Sign::Tundra, p, 0., yaw, 9.5, &[]);
                for id in self.sector(r, by, p, yaw, 9.5, 0.75, dmg * 1.1, force(0., 1.6)) {
                    self.chill(r, id, 4.)
                }
            }
            (Id::Frost, Prison) => {
                let mut all = self.in_disc(r, by, m.aim, 8.);
                all.sort_by_key(|q| !self.s.frosted(q.id));
                for q in all.into_iter().skip(k * 4).take(4) {
                    let marked = self.s.frosted(q.id);
                    self.sign(r, Sign::Lance, q.p, 0., yaw, if marked { 1.5 } else { 1. }, &[]);
                    self.harm(r, by, q.i, dmg * if marked { 2.2 } else { 1.3 });
                    self.chill(r, q.id, 2.5)
                }
            }
            (Id::Frost, Ultimate) if k == 0 => {
                self.sign(r, Sign::Burial, m.aim, 0., yaw, 7., &[m.id as f32]);
                self.blast(r, by, m.aim, 7., dmg, force(0., 1.5).rim(1.));
                for q in self.in_disc(r, by, m.aim, 7.) {
                    if !self.firm(r, q.i) {
                        self.chill(r, q.id, 4.)
                    }
                }
            }
            (Id::Frost, Ultimate) => {
                self.sign(r, Sign::Shatter, m.aim, 0., yaw, 7., &[]);
                self.blast(r, by, m.aim, 7.5, dmg * 4.2, force(3., 0.).rim(0.8))
            }
            (Id::Archon, Attack) => {
                self.sign(r, Sign::Fist, spot(&u, 1.9, 0.2), 1.7, yaw, 3.6, &[]);
                self.sector(r, by, p, yaw, 4.2, 0.7, dmg, force(1.4, 0.));
            }
            (Id::Archon, Law) => {
                m.store += self.drop_wards(m.id);
                self.raise_ward(&u, 3.4, 1.05, 5., 14);
                self.sign(r, Sign::Law, p, 0., yaw, 3.4, &[])
            }
            (Id::Archon, Charge) if k == 0 => self.sign(r, Sign::Brace, p, 0., yaw, 1., &[]),
            (Id::Archon, Charge) => {
                self.sign(r, Sign::Ram, spot(&u, 2., 0.), 0., yaw, 5., &[]);
                self.sector(r, by, p, yaw, 5.5, 0.8, dmg * 1.8, force(5., 0.9));
            }
            (Id::Archon, Ultimate) if k == 0 => {
                m.store += self.drop_wards(m.id);
                self.raise_ward(&u, 4.4, 1.35, 1.3, 24);
                self.sign(r, Sign::Court, p, 0., yaw, 18., &[m.id as f32])
            }
            (Id::Archon, Ultimate) => {
                m.store += self.drop_wards(m.id);
                // What it gives back has a limit, however much was thrown at it.
                let back = (m.store * STORED).min(dmg * 4.);
                m.store = 0.;
                self.sign(r, Sign::Volley, p, 0., yaw, 18., &[back / (dmg * 4.)]);
                let mut struck = BTreeSet::new();
                for [a, b, turn] in panes() {
                    self.lane(r, by, spot(&u, a, b), yaw + turn, 18., 1.1, dmg * 2.6 + back, &mut struck)
                }
            }
            (Id::Thunder, Attack) => {
                self.sign(r, Sign::Finger, P(to[0], to[2]), to[1], yaw, 1., &tip);
                let Some(&j) = self.near.index_of(&m.mark) else { return };
                let strong = self.firm(r, j) || self.s.units[j].hp > 900.;
                self.harm(r, by, j, dmg);
                if strong {
                    let now = self.s.step;
                    layer(&mut self.s.realm.seals, now, m.mark, 3, 1);
                }
                self.pair(r, Pair::Conduct, h, m.mark, 1.);
            }
            (Id::Thunder, Lock) => {
                let Some(q) = self.in_disc(r, by, m.aim, 3.).into_iter().find(|q| q.id == m.mark) else { return };
                self.sign(r, Sign::Cage, q.p, 0., yaw, 1. + q.r, &[q.id as f32]);
                self.harm(r, by, q.i, dmg * 1.6);
                self.stagger(r, q.i, 2.2);
                let now = self.s.step;
                layer(&mut self.s.realm.seals, now, q.id, 3, 3);
            }
            (Id::Thunder, Pierce) => {
                let from = spot(&u, 0.8, if k > 0 { 2.4 } else { -2.4 });
                let way = from.aim(m.aim);
                self.sign(r, Sign::Pierce, from, 1.6, way, 18., &[]);
                for id in self.rake(r, by, from, way, 0., 18., 1., dmg * 1.5, force(0., 0.8)) {
                    self.pair(r, Pair::Conduct, h, id, 0.8);
                }
            }
            (Id::Thunder, Ultimate) => {
                let now = self.s.step;
                let layers =
                    |g: &Self, id: u32| g.s.realm.seals.get(&id).map_or(0, |l| if l.1 > now { l.0 } else { 0 });
                let mut sealed = self.in_disc(r, by, m.aim, 12.);
                sealed.retain(|q| layers(self, q.id) > 0);
                if k == 0 {
                    let path: Vec<f32> =
                        sealed.iter().take(8).filter_map(|q| self.body_of(r, q.id)).flatten().collect();
                    return self.sign(r, Sign::Converge, m.aim, 0., yaw, 5.5, &path);
                }
                let n: u32 = sealed.iter().map(|q| layers(self, q.id)).sum();
                for q in &sealed {
                    self.s.realm.seals.remove(&q.id);
                }
                self.sign(r, Sign::Downfall, m.aim, 0., yaw, 5.5, &[(n as f32 / 9.).min(1.)]);
                let hard = dmg * (4.5 + n.min(9) as f32 * 0.35);
                self.blast(r, by, m.aim, 5.5, hard, force(2.5, 1.4).rim(0.6))
            }
            (Id::Weaver, _) => self.weave(r, m, i, act, k, h),
            _ => self.reign(r, m, i, kin.id, act, k, h, tip),
        }
    }
    /// One pane's share of the volley: nobody is struck by two of them.
    #[allow(clippy::too_many_arguments)]
    fn lane(&mut self, r: &Rules, by: Who, p: P, yaw: f32, far: f32, half: f32, dmg: f32, struck: &mut BTreeSet<u32>) {
        let (s, c) = math::sin_cos(yaw);
        for q in self.in_disc(r, by, p.along(yaw, far / 2.), math::hypot(far / 2., half)) {
            let (x, z) = (q.p.0 - p.0, q.p.1 - p.1);
            let a = x * s + z * c;
            if a > 0. && a < far && (x * c - z * s).abs() <= half + q.r && struck.insert(q.id) {
                self.harm(r, by, q.i, dmg);
                self.heave(r, q.i, yaw, 2.5);
                self.stagger(r, q.i, 0.6)
            }
        }
    }
    /// What goes on through a move, once a step.
    pub(super) fn sustain(&mut self, r: &Rules, kin: &Kin, m: &mut Mage, i: usize, act: Verse) {
        let u = self.s.units[i];
        let by = self.s.who(&u);
        let carry = |g: &mut Self, yaw: f32, d: f32| {
            let mut u = g.s.units[i];
            g.slide_foe(&mut u, yaw, d);
            g.s.units[i] = u
        };
        match (kin.id, act) {
            // Behind his slab he walks them back.
            (Id::Archon, Verse::Charge) if m.t >= 0.55 && m.t <= 1.35 => {
                carry(self, u.yaw, 8. * DT);
                for q in self.in_disc(r, by, spot(&self.s.units[i], 1.6, 0.), 1.8) {
                    self.heave(r, q.i, u.yaw, 9.2 * DT)
                }
            }
            // She comes down on them.
            (Id::Pyre, Verse::Ultimate) if m.t >= 1.35 && m.t <= 1.75 => {
                let d = math::sqrt(m.aim.dist2(u.pos)) - 3.2;
                if d > 0. {
                    carry(self, u.pos.aim(m.aim), d.min(14. * DT))
                }
            }
            (Id::Witch, Verse::Ultimate) if m.was <= 0. => {
                let (at, yaw) = lord::stand_of(u.pos, m.aim);
                self.sign(r, Sign::Fivefold, u.pos, 0., yaw, 1., &[m.id as f32, at.0, 0., at.1])
            }
            (Id::Goddess, Verse::Ultimate) if m.was <= 0. => {
                self.sign(r, Sign::Codex, m.aim, 0., u.yaw, grimoire::LONG, &[m.id as f32])
            }
            (Id::Empress, Verse::Pull) if m.t > 0.6 && m.t < 1.15 => self.pull(r, by, m.aim, well::R, 17. * DT),
            (Id::Empress, Verse::Ultimate) => {
                if m.was <= 0. {
                    self.sign(r, Sign::Dusk, m.aim, 0., u.yaw, sun::R, &[m.id as f32])
                }
                // She goes down with her sun, her palm on it all the way.
                if m.t > sun::DROPS && m.was < sun::LAND {
                    let d = (math::sqrt(m.aim.dist2(u.pos)) - sun::PALM).max(0.);
                    let share = ((m.t - m.was) / (sun::LAND - m.was)).min(1.);
                    carry(self, u.pos.aim(m.aim), d * share)
                }
            }
            _ => {}
        }
    }
}
