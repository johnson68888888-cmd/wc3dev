//! What the six ranks and the archmages of fire, frost, law and thunder do, by the fighter and the beat.
use super::*;

pub(super) struct SpellHit {
    pub i: usize,
    pub act: Verse,
    pub k: usize,
    pub h: Hand,
    pub tip: [f32; 3],
    pub to: [f32; 3],
}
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
            self.sign(r, Sign::Link, (p, to[1]), 0., if k > 0 { 0.8 } else { 1. }, &at);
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
        let u = self.s.units[i];
        let h = self.hand_of(r, m, &u);
        let c = kin.clip(act).at[k];
        let tip = hand(&u, c[0], c[1], c[2]);
        let to = self.towards(r, m.mark, m.aim);
        let hit = SpellHit { i, act, k, h, tip, to };
        match kin.id {
            Id::Pyre => self.pyre(r, m, hit),
            Id::Frost => self.frost(r, m, hit),
            Id::Archon => self.archon(r, m, hit),
            Id::Thunder => self.thunder(r, m, hit),
            Id::Witch => self.witch(r, m, hit),
            Id::Goddess => self.goddess(r, m, hit),
            Id::Empress => self.empress(r, m, hit),
            Id::Weaver => self.weave(r, m, i, act, k, h),
            _ => self.rank_spell(r, m, kin.id, hit),
        }
    }
    fn rank_spell(&mut self, r: &Rules, m: &mut Mage, id: Id, hit: SpellHit) {
        use Verse::*;
        let SpellHit { i, act, k, h, tip, to } = hit;
        let u = self.s.units[i];
        let (by, dmg, p, yaw) = (h.by, h.dmg, u.pos, u.yaw);
        match (id, act) {
            (Id::Flame, Attack) => {
                let how = Throw { splash: 1.3, arc: 0.8, ..throw(17., dmg) };
                self.shoot(Dart::Ember, h, tip, to, m.mark, how)
            }
            (Id::Flame, Skill) => {
                self.sign(r, Sign::Firering, (p, 0.), yaw, 5., &[]);
                let near = self.in_disc(r, by, p, 5.);
                self.blast(r, by, p, 5., dmg * 2., force(1.6, 0.).rim(0.8));
                for q in near {
                    self.pair(r, Pair::Steam, h, q.id, 1.5);
                }
            }
            (Id::Storm, Attack) => self.chain_on(r, h, tip, m.mark, 2, 5.5),
            (Id::Storm, Skill) if k == 0 => self.sign(r, Sign::Drawn, (P(tip[0], tip[2]), tip[1]), yaw, 1., &[]),
            (Id::Storm, Skill) => self.chain_on(r, Hand { dmg: dmg * 2.2, ..h }, tip, m.mark, 3, 6.5),
            (Id::Rime, Attack) => self.shoot(Dart::Icicle, h, tip, to, m.mark, throw(20., dmg)),
            (Id::Rime, Skill) => {
                self.sign(r, Sign::ColdFan, (P(tip[0], tip[2]), tip[1]), yaw, 6.5, &[]);
                for id in self.sector(r, by, (p, yaw), [6.5, 0.6], dmg * 1.3, force(0., 0.)) {
                    self.chill(r, id, 3.5)
                }
            }
            (Id::Archer, Attack) => self.shoot(Dart::Arrow, h, hand(&u, 0.5, 1.45, 0.1), to, m.mark, throw(42., dmg)),
            (Id::Archer, Skill) => {
                self.sign(r, Sign::LongShot, (spot(&u, 0.6, 0.1), 1.1), yaw, 20., &[]);
                self.rake(r, by, (p, yaw), [0.5, 20., 0.75], dmg * 3., force(1., 0.));
            }
            (Id::Rune, Attack) => {
                self.sign(r, Sign::Knuckle, (spot(&u, 1.2, 0.1), 1.2), yaw, 1., &[]);
                self.sector(r, by, (p, yaw), [2.6, 0.6], dmg, force(0.7, 0.));
            }
            (Id::Rune, Skill) => {
                self.raise_ward(&u, 2.6, 1.5, 4., 8);
                m.shield_end = self.s.step + ticks(4.);
                self.s.units[i].condition.guard = u.max * 0.35;
                self.sign(r, Sign::Guard, (p, 0.), yaw, 2.6, &[])
            }
            (Id::Dawn, _) => self.dawn_ray(r, &u, dmg, act == Skill),
            _ => {}
        }
    }
    fn dawn_ray(&mut self, r: &Rules, u: &Body, dmg: f32, great: bool) {
        let yaw = u.yaw;
        let all = self.wounded(r, u, 12.);
        for q in all.into_iter().take(if great { 5 } else { 1 }) {
            let from = hand(u, 0.7, if great { 1.4 } else { 1.35 }, 0.);
            let high = r.units[self.s.units[q.i].k].height * 0.5;
            let path = [from[0], from[1], from[2], q.id as f32];
            self.sign(r, if great { Sign::Hymn } else { Sign::Ray }, (q.p, high), yaw, 1., &path);
            let q = &mut self.s.units[q.i];
            q.hp = (q.hp + dmg * if great { 1.6 } else { 1. }).min(q.max)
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
                self.sign(r, Sign::Fivefold, (u.pos, 0.), yaw, 1., &[m.id as f32, at.0, 0., at.1])
            }
            (Id::Goddess, Verse::Ultimate) if m.was <= 0. => {
                self.sign(r, Sign::Codex, (m.aim, 0.), u.yaw, grimoire::LONG, &[m.id as f32])
            }
            (Id::Empress, Verse::Pull) if m.t > 0.6 && m.t < 1.15 => self.pull(r, by, m.aim, well::R, 17. * DT),
            (Id::Empress, Verse::Ultimate) => {
                if m.was <= 0. {
                    self.sign(r, Sign::Dusk, (m.aim, 0.), u.yaw, sun::R, &[m.id as f32])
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
