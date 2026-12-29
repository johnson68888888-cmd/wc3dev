//! Move contacts for the three forms of the court ruler.
use super::*;
use super::{
    acts::SpellHit,
    lord::{spared, stand_of},
};
impl Sim {
    pub(super) fn witch(&mut self, r: &Rules, m: &mut Mage, hit: SpellHit) {
        use Verse::*;
        let SpellHit { i, act, k, h, .. } = hit;
        let u = self.s.units[i];
        let (yaw, dmg) = (u.yaw, h.dmg);
        match act {
            Attack => {
                let to = self.towards(r, m.mark, m.aim);
                self.deal_card(r, h, hand(&u, 1.6, 3.1, -0.9), P(to[0], to[2]), m.dealt as usize % 3, m.mark);
                m.dealt += 1
            }
            Lay => {
                let from = hand(&u, 1.4, 2.4, -0.8);
                for k in 0..3 {
                    // One where they are, one to each side a little farther on.
                    let (a, b) = [(-0.6, 0.), (1.6, 4.6), (1.6, -4.6)][k];
                    let at = super::super::tide::ahead(m.aim, yaw, a, b);
                    let turn = yaw + (k as f32 - 1.) * 0.35;
                    self.sign(r, Sign::Laid, (at, 0.), turn, k as f32, &from);
                    let until = self.s.step + ticks(trap::LASTS);
                    let wait = trap::ARM + k as f32 * 0.07;
                    self.falls_due(
                        wait,
                        Fate::TrapWait,
                        Hand { dmg: dmg * trap::DMG, ..h },
                        (at, turn),
                        1.,
                        &[until as f32],
                    )
                }
            }
            Summon if k == 0 => {
                let at = spot(&u, seal::AHEAD, 0.);
                m.picks = vec![at.0, at.1];
                self.sign(r, Sign::Tossed, (at, 0.), yaw, 1., &hand(&u, 1.4, 4.4, -0.6))
            }
            Summon => {
                let at = P(m.picks[0], m.picks[1]);
                let d = math::sqrt(at.dist2(m.aim));
                let way = if d > 1.5 { at.aim(m.aim) } else { yaw };
                let to = at.along(way, d.clamp(seal::NEAREST, seal::FARTHEST));
                self.sign(r, Sign::Seal, (at, 0.), way, seal::R, &[to.0, 0., to.1, m.id as f32]);
                self.falls_due(seal::BURSTS, Fate::Unseal, h, (at, way), seal::R, &[to.0, to.1])
            }
            Ultimate => self.beast(r, m, hit),
            _ => {}
        }
    }
    fn beast(&mut self, r: &Rules, m: &Mage, hit: SpellHit) {
        let SpellHit { i, k, h, .. } = hit;
        let (by, dmg, p) = (h.by, h.dmg, self.s.units[i].pos);
        let (at, yaw) = stand_of(p, m.aim);
        match k {
            0 => {}
            1 => {
                let q = at.along(yaw, 3.);
                self.sign(r, Sign::Landed, (q, 0.), yaw, 8., &[]);
                self.blast(r, by, q, 8., dmg * 1.5, force(1., 0.6))
            }
            2 => {
                self.sign(r, Sign::Roar, (at, 0.), yaw, five::ROAR, &[]);
                self.sector(r, by, (at, yaw), [five::ROAR, 0.95], dmg, force(1.6, 1.2));
            }
            _ => {
                self.sign(r, Sign::Swept, (at, 0.), yaw, five::SWEEP, &[]);
                self.sector(r, by, (at, yaw), [five::SWEEP, 1.45], dmg * 5., force(4., 1.));
            }
        }
    }
    pub(super) fn goddess(&mut self, r: &Rules, m: &mut Mage, hit: SpellHit) {
        use Verse::*;
        let SpellHit { i, act, k, h, .. } = hit;
        let u = self.s.units[i];
        let (by, dmg, p, yaw) = (h.by, h.dmg, u.pos, u.yaw);
        match act {
            Attack => {
                let at = p.along(yaw, 1.);
                let side = if m.cast % 2 == 1 { 1. } else { -1. };
                self.sign(r, Sign::Stroke, (at, 0.), yaw, stroke::FAR, &[side]);
                // A blade that runs over the ground, a quarter of its way at a time.
                for k in 0..4 {
                    let f = k as f32;
                    let part = stroke::FAR / 4.;
                    let keys = [0.5 + part * f, 0.5 + part * (f + 1.)];
                    let wait = stroke::LASTS * (f + 0.5) / 4.;
                    self.falls_due(wait, Fate::Cut, Hand { dmg: dmg * 0.9, ..h }, (at, yaw), stroke::INK, &keys)
                }
            }
            Winter | Thunder => self.turn_page(r, m, hit),
            Ultimate => {
                let f = [force(0., 0.6), force(0., 1.5), force(2., 1.2)][k];
                let hard = dmg * [0.5, 1.5, 6.5][k];
                let size = [grimoire::WIDE * 2., grimoire::LONG];
                let all = self.on_page(r, Hand { dmg: hard, ..h }, m.aim, yaw, size, f);
                if k == 1 {
                    for id in all {
                        self.chill(r, id, 3.)
                    }
                }
                let kind = [Sign::Opened, Sign::Risen, Sign::Shut][k];
                self.sign(r, kind, (m.aim, 0.), yaw, grimoire::LONG, &[])
            }
            Arise => {
                self.sign(r, Sign::Bloom, (p, 0.), yaw, 8., &[]);
                self.blast(r, by, p, 8., dmg * 1.2, force(3.5, 0.6))
            }
            _ => {}
        }
    }
    fn turn_page(&mut self, r: &Rules, m: &mut Mage, hit: SpellHit) {
        let SpellHit { i, k, act, h, .. } = hit;
        let (dmg, yaw) = (h.dmg, self.s.units[i].yaw);
        let thunder = act == Verse::Thunder;
        let kind = if thunder { 1. } else { 0. };
        if k == 0 {
            m.picks = vec![m.aim.0, m.aim.1, yaw];
            return self.sign(r, Sign::Leaf, (m.aim, 0.), yaw, kind, &[m.id as f32]);
        }
        let (at, yaw) = (P(m.picks[0], m.picks[1]), m.picks[2]);
        self.sign(r, Sign::Slapped, (at, 0.), yaw, kind, &[]);
        let size = [page::WIDE, page::LONG];
        if thunder {
            self.on_page(r, Hand { dmg: dmg * 1.2, ..h }, at, yaw, size, force(0., 0.6));
            for (i, wait) in page::VOLLEYS.into_iter().enumerate() {
                self.falls_due(wait, Fate::PeakBolts, Hand { dmg: dmg * 0.75, ..h }, (at, yaw), i as f32, &[])
            }
        } else {
            for id in self.on_page(r, Hand { dmg: dmg * 2.2, ..h }, at, yaw, size, force(0., 0.7)) {
                self.chill(r, id, 3.)
            }
            for wait in [0.8, 1.6, 2.4] {
                self.falls_due(wait, Fate::Frostbite, Hand { dmg: dmg * 0.3, ..h }, (at, yaw), 1., &[])
            }
        }
    }
    pub(super) fn empress(&mut self, r: &Rules, m: &mut Mage, hit: SpellHit) {
        use Verse::*;
        let SpellHit { i, act, k, h, .. } = hit;
        let u = self.s.units[i];
        let (by, dmg, p, yaw) = (h.by, h.dmg, u.pos, u.yaw);
        match act {
            Attack => {
                let side = if m.trio.as_ref().map_or(1, |t| t.blows) % 2 == 1 { 1. } else { -1. };
                self.sign(r, Sign::Disc, (spot(&u, 0.8, 0.), 2.2), yaw, disc::FAR, &[]);
                let with = if side > 0. { Sign::SunCards } else { Sign::SunIce };
                self.sign(r, with, (p, 0.), yaw, disc::FAR, &[]);
                self.rake(r, by, (p, yaw), [0.6, disc::FAR, disc::HALF], dmg, force(0., 0.));
                self.falls_due(disc::AGAIN, Fate::Reap, Hand { dmg: dmg * 1.1, ..h }, (p, yaw), 1., &[side])
            }
            Pull if k == 0 => self.sign(r, Sign::Well, (m.aim, 0.), yaw, well::R, &[]),
            Pull => {
                self.sign(r, Sign::Collapse, (m.aim, 0.), yaw, well::BLAST, &[]);
                self.blast(r, by, m.aim, well::BLAST, dmg * 2.8, force(1.6, 0.8).rim(0.7));
                for q in self.in_disc(r, by, m.aim, well::BLAST) {
                    if !self.firm(r, q.i) {
                        self.chill(r, q.id, 3.)
                    }
                }
            }
            Flash => self.flash(r, m, i, k, h),
            Ultimate => {
                for (k, w) in wreck().into_iter().enumerate() {
                    self.falls_due(w.at, Fate::CardShot, Hand { dmg: dmg * w.dmg, ..h }, (m.aim, yaw), 1., &[k as f32])
                }
                self.sign(r, Sign::Sunfall, (m.aim, 0.), yaw, sun::R, &[]);
                for q in self.in_disc(r, by, m.aim, sun::R) {
                    if !spared(q.p, m.aim, yaw) {
                        self.harm(r, by, q.i, dmg * sun::DMG * sun::FED);
                        self.heave(r, q.i, m.aim.aim(q.p), 2.6);
                        self.stagger(r, q.i, 1.6)
                    }
                }
            }
            Arise => {
                self.sign(r, if k > 0 { Sign::Crowned } else { Sign::Gather }, (p, 0.), yaw, 9., &[]);
                if k > 0 {
                    self.blast(r, by, p, 9., dmg * 1.8, force(4., 1.));
                    self.accompany(r, m, i)
                }
            }

            _ => {}
        }
    }
    /// She crosses them unseen: they stand as if struck still while the cuts are laid through them.
    fn flash(&mut self, r: &Rules, m: &mut Mage, i: usize, k: usize, h: Hand) {
        let u = self.s.units[i];
        match k {
            0 => {
                let yaw = u.pos.aim(m.aim);
                let mut to = m.aim.along(yaw, moment::PAST);
                for _ in 0..50 {
                    if self.field.pass(to, u.seat) {
                        break;
                    }
                    to = to.along(yaw, -0.5)
                }
                m.picks = vec![to.0, to.1];
                self.sign(r, Sign::StepOut, (u.pos, 0.), yaw, 1., &[]);
                self.sign(r, Sign::Thousand, (m.aim, 0.), yaw, moment::R, &[m.id as f32]);
                for q in self.in_disc(r, h.by, m.aim, moment::R) {
                    self.stagger(r, q.i, moment::SNAP + 0.2)
                }
                for k in 0..3 {
                    let wait = 0.1 + k as f32 * moment::EVERY * 3.;
                    self.falls_due(wait, Fate::Nick, Hand { dmg: h.dmg * 0.35, ..h }, (m.aim, 0.), moment::R, &[])
                }
            }
            1 => {
                let to = P(m.picks[0], m.picks[1]);
                let yaw = m.aim.aim(to);
                let u = &mut self.s.units[i];
                (u.pos, u.prev, u.yaw) = (to, to, yaw);
                self.sign(r, Sign::StepIn, (to, 0.), yaw, 1., &[])
            }
            _ => {
                self.sign(r, Sign::Sundered, (m.aim, 0.), u.yaw, moment::R, &[]);
                self.blast(r, h.by, m.aim, moment::R, h.dmg * 4., force(2.2, 1.).rim(0.8))
            }
        }
    }
}
