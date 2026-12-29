//! The four archmages and their elemental strikes.
use super::*;
/// Share of what an archon's wall held back that he gives back.
const STORED: f32 = 0.7;
use super::acts::SpellHit;
impl Sim {
    pub(super) fn pyre(&mut self, r: &Rules, m: &mut Mage, hit: SpellHit) {
        use Verse::*;
        let SpellHit { i, act, k, h, tip, to, .. } = hit;
        let u = self.s.units[i];
        let (by, dmg, p, yaw) = (h.by, h.dmg, u.pos, u.yaw);
        match act {
            Attack => {
                let how = Throw { splash: 1.2, arc: 0.7, ..throw(24., dmg) };
                self.shoot(Dart::Feather, h, tip, to, m.mark, how)
            }
            Wall => {
                let d = math::sqrt(m.aim.dist2(p)).clamp(4., 8.);
                let turned = yaw + std::f32::consts::FRAC_PI_2;
                self.sign(r, Sign::Firewall, (spot(&u, d, 0.), 0.), turned, 13., &[]);
                self.burns(Hand { dmg: dmg * 0.35, ..h }, spot(&u, d, 0.), turned, [13., 1.1], [0.1, 5.])
            }
            Wind => {
                self.sign(r, Sign::Firewind, (p, 0.), yaw, 11., &[]);
                for id in self.sector(r, by, (p, yaw), [11., 0.55], dmg * 1.7, force(4., 0.)) {
                    self.pair(r, Pair::Steam, h, id, 1.);
                }
            }
            Ultimate if k == 0 => self.sign(r, Sign::Wings, (m.aim, 0.), yaw, WINGS[0], &[m.id as f32]),
            Ultimate => {
                let [side, long] = WINGS;
                self.sign(r, Sign::Fold, (m.aim, 0.), yaw, side, &[]);
                self.rake(r, by, (m.aim, yaw), [-long / 2., long / 2., side], dmg * 2.2, force(0.6, 0.));
                self.rake(r, by, (m.aim, yaw), [-long / 2., long / 2., 1.8], dmg * 3.6, force(2., 1.));
                self.burns(Hand { dmg: dmg * 0.35, ..h }, m.aim, yaw, [long, 1.4], [0.1, 3.5])
            }

            _ => {}
        }
    }
    pub(super) fn frost(&mut self, r: &Rules, m: &mut Mage, hit: SpellHit) {
        use Verse::*;
        let SpellHit { act, k, h, tip, to, .. } = hit;
        let (by, dmg) = (h.by, h.dmg);
        let (p, yaw) = (self.s.units[hit.i].pos, self.s.units[hit.i].yaw);
        match act {
            Attack => self.shoot(Dart::Cone, h, tip, to, m.mark, Throw { splash: 1., ..throw(26., dmg) }),
            Ground => {
                self.sign(r, Sign::Tundra, (p, 0.), yaw, 9.5, &[]);
                for id in self.sector(r, by, (p, yaw), [9.5, 0.75], dmg * 1.1, force(0., 1.6)) {
                    self.chill(r, id, 4.)
                }
            }
            Prison => {
                let mut all = self.in_disc(r, by, m.aim, 8.);
                all.sort_by_key(|q| !self.s.frosted(q.id));
                for q in all.into_iter().skip(k * 4).take(4) {
                    let marked = self.s.frosted(q.id);
                    self.sign(r, Sign::Lance, (q.p, 0.), yaw, if marked { 1.5 } else { 1. }, &[]);
                    self.harm(r, by, q.i, dmg * if marked { 2.2 } else { 1.3 });
                    self.chill(r, q.id, 2.5)
                }
            }
            Ultimate if k == 0 => {
                self.sign(r, Sign::Burial, (m.aim, 0.), yaw, 7., &[m.id as f32]);
                self.blast(r, by, m.aim, 7., dmg, force(0., 1.5).rim(1.));
                for q in self.in_disc(r, by, m.aim, 7.) {
                    if !self.firm(r, q.i) {
                        self.chill(r, q.id, 4.)
                    }
                }
            }
            Ultimate => {
                self.sign(r, Sign::Shatter, (m.aim, 0.), yaw, 7., &[]);
                self.blast(r, by, m.aim, 7.5, dmg * 4.2, force(3., 0.).rim(0.8))
            }

            _ => {}
        }
    }
    pub(super) fn archon(&mut self, r: &Rules, m: &mut Mage, hit: SpellHit) {
        use Verse::*;
        let SpellHit { i, act, k, h, .. } = hit;
        let u = self.s.units[i];
        let (by, dmg, p, yaw) = (h.by, h.dmg, u.pos, u.yaw);
        match act {
            Attack => {
                self.sign(r, Sign::Fist, (spot(&u, 1.9, 0.2), 1.7), yaw, 3.6, &[]);
                self.sector(r, by, (p, yaw), [4.2, 0.7], dmg, force(1.4, 0.));
            }
            Law => {
                m.store += self.drop_wards(m.id);
                self.raise_ward(&u, 3.4, 1.05, 5., 14);
                self.sign(r, Sign::Law, (p, 0.), yaw, 3.4, &[])
            }
            Charge if k == 0 => self.sign(r, Sign::Brace, (p, 0.), yaw, 1., &[]),
            Charge => {
                self.sign(r, Sign::Ram, (spot(&u, 2., 0.), 0.), yaw, 5., &[]);
                self.sector(r, by, (p, yaw), [5.5, 0.8], dmg * 1.8, force(5., 0.9));
            }
            Ultimate if k == 0 => {
                m.store += self.drop_wards(m.id);
                self.raise_ward(&u, 4.4, 1.35, 1.3, 24);
                self.sign(r, Sign::Court, (p, 0.), yaw, 18., &[m.id as f32])
            }
            Ultimate => {
                m.store += self.drop_wards(m.id);
                // What it gives back has a limit, however much was thrown at it.
                let back = (m.store * STORED).min(dmg * 4.);
                m.store = 0.;
                self.sign(r, Sign::Volley, (p, 0.), yaw, 18., &[back / (dmg * 4.)]);
                let mut struck = BTreeSet::new();
                for [a, b, turn] in panes() {
                    self.lane(
                        r,
                        Hand { dmg: dmg * 2.6 + back, ..h },
                        spot(&u, a, b),
                        yaw + turn,
                        [18., 1.1],
                        &mut struck,
                    )
                }
            }

            _ => {}
        }
    }
    pub(super) fn thunder(&mut self, r: &Rules, m: &mut Mage, hit: SpellHit) {
        use Verse::*;
        let SpellHit { i, act, k, h, tip, to, .. } = hit;
        let u = self.s.units[i];
        let (by, dmg, yaw) = (h.by, h.dmg, u.yaw);
        match act {
            Attack => {
                self.sign(r, Sign::Finger, (P(to[0], to[2]), to[1]), yaw, 1., &tip);
                let Some(&j) = self.near.index_of(&m.mark) else { return };
                let strong = self.firm(r, j) || self.s.units[j].hp > 900.;
                self.harm(r, by, j, dmg);
                if strong {
                    let now = self.s.step;
                    layer(&mut self.s.realm.seals, now, m.mark, 3, 1);
                }
                self.pair(r, Pair::Conduct, h, m.mark, 1.);
            }
            Lock => {
                let Some(q) = self.in_disc(r, by, m.aim, 3.).into_iter().find(|q| q.id == m.mark) else { return };
                self.sign(r, Sign::Cage, (q.p, 0.), yaw, 1. + q.r, &[q.id as f32]);
                self.harm(r, by, q.i, dmg * 1.6);
                self.stagger(r, q.i, 2.2);
                let now = self.s.step;
                layer(&mut self.s.realm.seals, now, q.id, 3, 3);
            }
            Pierce => {
                let from = spot(&u, 0.8, if k > 0 { 2.4 } else { -2.4 });
                let way = from.aim(m.aim);
                self.sign(r, Sign::Pierce, (from, 1.6), way, 18., &[]);
                for id in self.rake(r, by, (from, way), [0., 18., 1.], dmg * 1.5, force(0., 0.8)) {
                    self.pair(r, Pair::Conduct, h, id, 0.8);
                }
            }
            Ultimate => self.downfall(r, m, hit),
            _ => {}
        }
    }
    fn downfall(&mut self, r: &Rules, m: &Mage, hit: SpellHit) {
        let SpellHit { i, k, h, .. } = hit;
        let (by, dmg, yaw) = (h.by, h.dmg, self.s.units[i].yaw);
        let now = self.s.step;
        let layers = |g: &Self, id: u32| g.s.realm.seals.get(&id).map_or(0, |l| if l.1 > now { l.0 } else { 0 });
        let mut sealed = self.in_disc(r, by, m.aim, 12.);
        sealed.retain(|q| layers(self, q.id) > 0);
        if k == 0 {
            let path: Vec<f32> = sealed.iter().take(8).filter_map(|q| self.body_of(r, q.id)).flatten().collect();
            return self.sign(r, Sign::Converge, (m.aim, 0.), yaw, 5.5, &path);
        }
        let n: u32 = sealed.iter().map(|q| layers(self, q.id)).sum();
        for q in &sealed {
            self.s.realm.seals.remove(&q.id);
        }
        self.sign(r, Sign::Downfall, (m.aim, 0.), yaw, 5.5, &[(n as f32 / 9.).min(1.)]);
        let hard = dmg * (4.5 + n.min(9) as f32 * 0.35);
        self.blast(r, by, m.aim, 5.5, hard, force(2.5, 1.4).rim(0.6))
    }
    /// One pane's share of the volley: nobody is struck by two of them.
    fn lane(
        &mut self,
        r: &Rules,
        Hand { by, dmg, .. }: Hand,
        p: P,
        yaw: f32,
        [far, half]: [f32; 2],
        struck: &mut BTreeSet<u32>,
    ) {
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
}
