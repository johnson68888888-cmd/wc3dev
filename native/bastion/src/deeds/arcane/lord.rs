//! The master of the court: the witch's cards, the goddess's pages, the empress's black sun, and how one becomes the
//! next. At two shares of her life she turns, once each, whatever struck her.
use super::*;

/// Where the beast stands in her great move: short of the crowd, on her line to it.
pub(super) fn stand_of(p: P, aim: P) -> (P, f32) {
    let yaw = p.aim(aim);
    (p.along(yaw, (math::sqrt(aim.dist2(p)) - five::BEFORE).max(4.)), yaw)
}
/// Whether `q` stands in one of the two safe lanes of the black sun that fell on `p`.
fn spared(q: P, p: P, yaw: f32) -> bool {
    let (s, c) = math::sin_cos(yaw);
    let across = (q.0 - p.0) * c - (q.1 - p.1) * s;
    (across.abs() - sun::LANE).abs() < sun::HALF
}
impl Sim {
    /// Her life at which she becomes another, while there is another.
    fn line(&self, kin: &Kin, u: &Body) -> Option<f32> {
        match kin.id {
            // One in the player's pay keeps the shape she was hired in.
            _ if kin.unit != u.k => None,
            Id::Witch => Some(TURNS[0] * u.max),
            Id::Goddess => Some(TURNS[1] * u.max),
            _ => None,
        }
    }
    pub(super) fn ripen(&mut self, m: &mut Mage, kin: &Kin, i: usize) {
        let u = self.s.units[i];
        let Some(line) = self.line(kin, &u) else { return };
        if self.lab.is_none() && !m.ripe && m.act != Some(Verse::Change) && u.hp <= line + 0.5 {
            self.s.units[i].hp = line;
            m.ripe = true
        }
    }
    /// Leaves what she was doing and changes.
    pub(super) fn turn_form(&mut self, r: &Rules, m: &mut Mage, i: usize) {
        m.ripe = false;
        self.void_of(m.id);
        m.begin(Verse::Change);
        let u = self.s.units[i];
        self.s.units[i].condition.guard = 1e9;
        self.s.units[i].condition.casting = self.s.step + 2;
        let kin = r.arcane.mage(u.k).unwrap();
        let from = if kin.id == Id::Witch { 0. } else { 1. };
        self.sign(r, Sign::Turn, u.pos, 0., u.yaw, kin.tall, &[from])
    }
    pub(super) fn become_next(&mut self, r: &Rules, m: &mut Mage, i: usize) {
        let kin = r.arcane.mage(self.s.units[i].k).unwrap();
        let next = r.arcane.of(if kin.id == Id::Witch { Id::Goddess } else { Id::Empress });
        self.wear(m, next, i);
        m.begin(Verse::Arise)
    }
    pub(super) fn practise_turn(&mut self, r: &Rules, m: &mut Mage, i: usize) {
        if r.arcane.mage(self.s.units[i].k).unwrap().id == Id::Empress {
            return self.wear(m, r.arcane.of(Id::Witch), i);
        }
        self.turn_form(r, m, i)
    }
    fn wear(&mut self, m: &mut Mage, kin: &Kin, i: usize) {
        let u = &mut self.s.units[i];
        u.k = kin.unit;
        u.condition.second = kin.id != Id::Empress;
        m.waits = first(kin);
        m.trio = None;
        m.rest = 0.
    }
    /// Home and asleep: nothing of the last fight is left, and the master is the witch again.
    pub(super) fn lull_mage(&mut self, r: &Rules, m: &mut Mage, i: usize) {
        if m.act.take().is_some() || m.cast > 0 {
            let u = self.s.units[i];
            let kin = r.arcane.mage(u.k).unwrap();
            if kin.lord() && kin.unit == u.k {
                self.wear(m, r.arcane.of(Id::Witch), i);
                self.s.units[i].hp = self.s.units[i].max
            }
            self.s.units[i].condition.guard = 0.;
            let kin = r.arcane.mage(self.s.units[i].k).unwrap();
            *m = Mage::new(m.id, kin)
        }
    }
    /// The witch and the goddess are with the empress from now on.
    pub(super) fn accompany(&mut self, r: &Rules, m: &mut Mage, i: usize) {
        let u = self.s.units[i];
        m.trio = Some(Trio::default());
        self.sign(r, Sign::Trinity, u.pos, 0., u.yaw, 1., &[])
    }
    /// She begins a move: one of them in turn has a hand in her ordinary blow, in a greater one both.
    pub(super) fn followed(&mut self, kin: &Kin, m: &mut Mage, act: Verse) {
        let blow = if act == Verse::Flash { 2 } else { 0 };
        let now = self.s.step;
        let Some(t) = &mut m.trio else { return };
        let at = now + ticks(kin.beat(act, blow));
        t.beats.retain(|b| b.0 + 3 * HZ > now);
        if act == Verse::Attack {
            t.blows += 1
        }
        let turn = if t.blows % 2 == 1 { 1. } else { -1. };
        for side in [1., -1.] {
            if act != Verse::Attack || side == turn {
                t.beats.push((at, side))
            }
        }
    }
    /// Deals card `art` to a place just short of `p`. It turns over there and its spell breaks out.
    fn deal_card(&mut self, r: &Rules, h: Hand, from: [f32; 3], p: P, art: usize, mark: u32) {
        let hand = P(from[0], from[2]);
        let d = math::sqrt(hand.dist2(p)).max(1e-3);
        let yaw = hand.aim(p);
        let at = hand.along(yaw, d * ((d - deal::SHORT) / d).max(0.35));
        self.sign(r, Sign::Dealt, at, 0., yaw, art as f32, &from);
        self.falls_due(deal::FLIP, Fate::Spell, h, at, yaw, art as f32, &[mark as f32])
    }
    fn spell(&mut self, r: &Rules, d: &Due) {
        let (h, by, p, yaw, dmg) = (d.h, d.h.by, d.p, d.yaw, d.h.dmg);
        match d.size as usize {
            SWORD => {
                self.sign(r, Sign::CardBlade, p, 0., yaw, deal::SWORD, &[]);
                self.sector(r, by, p.along(yaw, -1.), yaw, deal::SWORD, 1.25, dmg * 1.2, force(1.4, 0.3));
            }
            FLAME => {
                self.sign(r, Sign::CardFlame, p, 0., yaw, deal::WAVE, &[]);
                for id in self.rake(r, by, p, yaw, -0.5, deal::WAVE, deal::HALF, dmg * 1.1, force(0.8, 0.)) {
                    self.pair(r, Pair::Steam, h, id, 0.6);
                }
                let mid = p.along(yaw, deal::WAVE / 2.);
                self.burns(Hand { dmg: dmg * 0.12, ..h }, mid, yaw, [deal::WAVE * 0.8, 1.6], [0.3, 2.1])
            }
            _ => {
                let mut struck = BTreeSet::new();
                let mut path = vec![p.0, 2., p.1];
                let mut next = d.keys[0] as u32;
                let mut at = p;
                for k in 0..4 {
                    let near = self.in_disc(r, by, at, if k > 0 { deal::LEAP } else { deal::LEAP + 6. });
                    let free = |q: &&Foe| !struck.contains(&q.id);
                    let Some(q) = near.iter().find(|q| q.id == next).or(near.iter().find(free)).copied() else { break };
                    struck.insert(q.id);
                    path.extend(self.body_of(r, q.id).unwrap_or([q.p.0, 1., q.p.1]));
                    self.harm(r, by, q.i, dmg * if k > 0 { 0.65 } else { 1.4 });
                    self.pair(r, Pair::Conduct, h, q.id, 0.6);
                    (at, next) = (q.p, 0)
                }
                self.sign(r, Sign::CardBolt, p, 0., yaw, 1., &path)
            }
        }
    }
    /// Everyone on a page round `p`, `wide` across and `long` along `yaw`.
    #[allow(clippy::too_many_arguments)]
    fn on_page(&mut self, r: &Rules, by: Who, p: P, yaw: f32, wide: f32, long: f32, dmg: f32, f: Force) -> Vec<u32> {
        self.rake(r, by, p, yaw, -long / 2., long / 2., wide / 2., dmg, f)
    }
    #[allow(clippy::too_many_arguments)]
    pub(super) fn reign(
        &mut self,
        r: &Rules,
        m: &mut Mage,
        i: usize,
        id: Id,
        act: Verse,
        k: usize,
        h: Hand,
        _: [f32; 3],
    ) {
        let u = self.s.units[i];
        let (by, dmg, p, yaw) = (h.by, h.dmg, u.pos, u.yaw);
        match (id, act) {
            (Id::Witch, Verse::Attack) => {
                let to = self.towards(r, m.mark, m.aim);
                self.deal_card(r, h, hand(&u, 1.6, 3.1, -0.9), P(to[0], to[2]), m.dealt as usize % 3, m.mark);
                m.dealt += 1
            }
            (Id::Witch, Verse::Lay) => {
                let from = hand(&u, 1.4, 2.4, -0.8);
                for k in 0..3 {
                    // One where they are, one to each side a little farther on.
                    let (a, b) = [(-0.6, 0.), (1.6, 4.6), (1.6, -4.6)][k];
                    let at = super::super::tide::ahead(m.aim, yaw, a, b);
                    let turn = yaw + (k as f32 - 1.) * 0.35;
                    self.sign(r, Sign::Laid, at, 0., turn, k as f32, &from);
                    let until = self.s.step + ticks(trap::LASTS);
                    let wait = trap::ARM + k as f32 * 0.07;
                    self.falls_due(
                        wait,
                        Fate::TrapWait,
                        Hand { dmg: dmg * trap::DMG, ..h },
                        at,
                        turn,
                        1.,
                        &[until as f32],
                    )
                }
            }
            (Id::Witch, Verse::Summon) if k == 0 => {
                let at = spot(&u, seal::AHEAD, 0.);
                m.picks = vec![at.0, at.1];
                self.sign(r, Sign::Tossed, at, 0., yaw, 1., &hand(&u, 1.4, 4.4, -0.6))
            }
            (Id::Witch, Verse::Summon) => {
                let at = P(m.picks[0], m.picks[1]);
                let d = math::sqrt(at.dist2(m.aim));
                let way = if d > 1.5 { at.aim(m.aim) } else { yaw };
                let to = at.along(way, d.clamp(seal::NEAREST, seal::FARTHEST));
                self.sign(r, Sign::Seal, at, 0., way, seal::R, &[to.0, 0., to.1, m.id as f32]);
                self.falls_due(seal::BURSTS, Fate::Unseal, h, at, way, seal::R, &[to.0, to.1])
            }
            (Id::Witch, Verse::Ultimate) => {
                let (at, yaw) = stand_of(p, m.aim);
                match k {
                    0 => {}
                    1 => {
                        let q = at.along(yaw, 3.);
                        self.sign(r, Sign::Landed, q, 0., yaw, 8., &[]);
                        self.blast(r, by, q, 8., dmg * 1.5, force(1., 0.6))
                    }
                    2 => {
                        self.sign(r, Sign::Roar, at, 0., yaw, five::ROAR, &[]);
                        self.sector(r, by, at, yaw, five::ROAR, 0.95, dmg, force(1.6, 1.2));
                    }
                    _ => {
                        self.sign(r, Sign::Swept, at, 0., yaw, five::SWEEP, &[]);
                        self.sector(r, by, at, yaw, five::SWEEP, 1.45, dmg * 5., force(4., 1.));
                    }
                }
            }
            (Id::Goddess, Verse::Attack) => {
                let at = p.along(yaw, 1.);
                let side = if m.cast % 2 == 1 { 1. } else { -1. };
                self.sign(r, Sign::Stroke, at, 0., yaw, stroke::FAR, &[side]);
                // A blade that runs over the ground, a quarter of its way at a time.
                for k in 0..4 {
                    let f = k as f32;
                    let part = stroke::FAR / 4.;
                    let keys = [0.5 + part * f, 0.5 + part * (f + 1.)];
                    let wait = stroke::LASTS * (f + 0.5) / 4.;
                    self.falls_due(wait, Fate::Cut, Hand { dmg: dmg * 0.9, ..h }, at, yaw, stroke::INK, &keys)
                }
            }
            (Id::Goddess, Verse::Winter | Verse::Thunder) => {
                let thunder = act == Verse::Thunder;
                let kind = if thunder { 1. } else { 0. };
                if k == 0 {
                    m.picks = vec![m.aim.0, m.aim.1, yaw];
                    return self.sign(r, Sign::Leaf, m.aim, 0., yaw, kind, &[m.id as f32]);
                }
                let (at, yaw) = (P(m.picks[0], m.picks[1]), m.picks[2]);
                self.sign(r, Sign::Slapped, at, 0., yaw, kind, &[]);
                if thunder {
                    self.on_page(r, by, at, yaw, page::WIDE, page::LONG, dmg * 1.2, force(0., 0.6));
                    for (i, wait) in page::VOLLEYS.into_iter().enumerate() {
                        self.falls_due(wait, Fate::PeakBolts, Hand { dmg: dmg * 0.75, ..h }, at, yaw, i as f32, &[])
                    }
                } else {
                    for id in self.on_page(r, by, at, yaw, page::WIDE, page::LONG, dmg * 2.2, force(0., 0.7)) {
                        self.chill(r, id, 3.)
                    }
                    for wait in [0.8, 1.6, 2.4] {
                        self.falls_due(wait, Fate::Frostbite, Hand { dmg: dmg * 0.3, ..h }, at, yaw, 1., &[])
                    }
                }
            }
            (Id::Goddess, Verse::Ultimate) => {
                let f = [force(0., 0.6), force(0., 1.5), force(2., 1.2)][k];
                let hard = dmg * [0.5, 1.5, 6.5][k];
                let all = self.on_page(r, by, m.aim, yaw, grimoire::WIDE * 2., grimoire::LONG, hard, f);
                if k == 1 {
                    for id in all {
                        self.chill(r, id, 3.)
                    }
                }
                let kind = [Sign::Opened, Sign::Risen, Sign::Shut][k];
                self.sign(r, kind, m.aim, 0., yaw, grimoire::LONG, &[])
            }
            (Id::Goddess, Verse::Arise) => {
                self.sign(r, Sign::Bloom, p, 0., yaw, 8., &[]);
                self.blast(r, by, p, 8., dmg * 1.2, force(3.5, 0.6))
            }
            (Id::Empress, Verse::Attack) => {
                let side = if m.trio.as_ref().map_or(1, |t| t.blows) % 2 == 1 { 1. } else { -1. };
                self.sign(r, Sign::Disc, spot(&u, 0.8, 0.), 2.2, yaw, disc::FAR, &[]);
                let with = if side > 0. { Sign::SunCards } else { Sign::SunIce };
                self.sign(r, with, p, 0., yaw, disc::FAR, &[]);
                self.rake(r, by, p, yaw, 0.6, disc::FAR, disc::HALF, dmg, force(0., 0.));
                self.falls_due(disc::AGAIN, Fate::Reap, Hand { dmg: dmg * 1.1, ..h }, p, yaw, 1., &[side])
            }
            (Id::Empress, Verse::Pull) if k == 0 => self.sign(r, Sign::Well, m.aim, 0., yaw, well::R, &[]),
            (Id::Empress, Verse::Pull) => {
                self.sign(r, Sign::Collapse, m.aim, 0., yaw, well::BLAST, &[]);
                self.blast(r, by, m.aim, well::BLAST, dmg * 2.8, force(1.6, 0.8).rim(0.7));
                for q in self.in_disc(r, by, m.aim, well::BLAST) {
                    if !self.firm(r, q.i) {
                        self.chill(r, q.id, 3.)
                    }
                }
            }
            (Id::Empress, Verse::Flash) => self.flash(r, m, i, k, h),
            (Id::Empress, Verse::Ultimate) => {
                for (k, w) in wreck().into_iter().enumerate() {
                    self.falls_due(w.at, Fate::CardShot, Hand { dmg: dmg * w.dmg, ..h }, m.aim, yaw, 1., &[k as f32])
                }
                self.sign(r, Sign::Sunfall, m.aim, 0., yaw, sun::R, &[]);
                for q in self.in_disc(r, by, m.aim, sun::R) {
                    if !spared(q.p, m.aim, yaw) {
                        self.harm(r, by, q.i, dmg * sun::DMG * sun::FED);
                        self.heave(r, q.i, m.aim.aim(q.p), 2.6);
                        self.stagger(r, q.i, 1.6)
                    }
                }
            }
            (Id::Empress, Verse::Arise) => {
                self.sign(r, if k > 0 { Sign::Crowned } else { Sign::Gather }, p, 0., yaw, 9., &[]);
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
                self.sign(r, Sign::StepOut, u.pos, 0., yaw, 1., &[]);
                self.sign(r, Sign::Thousand, m.aim, 0., yaw, moment::R, &[m.id as f32]);
                for q in self.in_disc(r, h.by, m.aim, moment::R) {
                    self.stagger(r, q.i, moment::SNAP + 0.2)
                }
                for k in 0..3 {
                    let wait = 0.1 + k as f32 * moment::EVERY * 3.;
                    self.falls_due(wait, Fate::Nick, Hand { dmg: h.dmg * 0.35, ..h }, m.aim, 0., moment::R, &[])
                }
            }
            1 => {
                let to = P(m.picks[0], m.picks[1]);
                let yaw = m.aim.aim(to);
                let u = &mut self.s.units[i];
                (u.pos, u.prev, u.yaw) = (to, to, yaw);
                self.sign(r, Sign::StepIn, to, 0., yaw, 1., &[])
            }
            _ => {
                self.sign(r, Sign::Sundered, m.aim, 0., u.yaw, moment::R, &[]);
                self.blast(r, h.by, m.aim, moment::R, h.dmg * 4., force(2.2, 1.).rim(0.8))
            }
        }
    }
    /// What the master's later blows do.
    pub(super) fn fulfil(&mut self, r: &Rules, d: &Due) {
        let (h, by, p, yaw, size, dmg) = (d.h, d.h.by, d.p, d.yaw, d.size, d.h.dmg);
        match d.deed {
            Fate::Cut => {
                self.rake(r, by, p, yaw, d.keys[0], d.keys[1], size, dmg, force(0., 0.));
            }
            Fate::Frostbite => {
                for id in self.on_page(r, by, p, yaw, page::WIDE, page::LONG, dmg, force(0., 0.)) {
                    self.chill(r, id, 1.5)
                }
            }
            Fate::PeakBolts => {
                let mut all = self.in_disc(r, by, p, page::WIDE * 0.62);
                all.sort_by_key(|q| !self.s.frosted(q.id));
                let mut path = vec![];
                for k in 0..all.len().min(5) {
                    let q = all[(k + size as usize * 5) % all.len()];
                    let [a, b, tall] = PEAKS[(k * 2 + size as usize) % PEAKS.len()];
                    let top = super::super::tide::ahead(p, yaw, a, b);
                    let mid = self.body_of(r, q.id).unwrap_or([q.p.0, 1., q.p.1]);
                    path.extend([top.0, tall, top.1, mid[0], mid[1], mid[2]]);
                    self.harm(r, by, q.i, dmg);
                    self.pair(r, Pair::Conduct, h, q.id, 1.);
                }
                self.sign(r, Sign::PeakBolts, p, 0., yaw, size, &path)
            }
            Fate::Spell => self.spell(r, d),
            Fate::Unseal => {
                let to = P(d.keys[0], d.keys[1]);
                self.sign(r, Sign::Unseal, p, 0., yaw, size, &[]);
                self.sign(r, Sign::Pounce, p, 0., yaw, 1., &[to.0, 0., to.1, by.id as f32]);
                self.blast(r, by, p, size, dmg * 1.2, force(1.5, 0.5));
                let [lands, rips @ ..] = seal::POUNCE;
                self.falls_due(lands, Fate::Pounced, Hand { dmg: dmg * 2.6, ..h }, to, yaw, seal::LAND, &[]);
                for (k, t) in rips.into_iter().enumerate() {
                    self.falls_due(t, Fate::Ripped, Hand { dmg: dmg * 1.5, ..h }, to, yaw, seal::RIP, &[k as f32])
                }
            }
            Fate::Pounced => {
                self.sign(r, Sign::Pounced, p, 0., yaw, size, &[]);
                self.blast(r, by, p, size, dmg, force(1.2, 0.9))
            }
            Fate::Ripped => {
                self.sign(r, Sign::Ripped, p, 0., yaw, size, &[d.keys[0]]);
                self.sector(r, by, p.along(yaw, -1.5), yaw, size, 1.3, dmg, force(1.2, 0.4));
            }
            Fate::TrapWait => self.trap_wait(r, d),
            Fate::Haul => self.pull(r, by, p, trap::GRAB, 0.6),
            Fate::TrapBlow => {
                self.sign(r, Sign::TrapBlow, p, 0., 0., size, &[]);
                self.blast(r, by, p, size, dmg, force(1.6, 0.5))
            }
            Fate::CardShot => self.card_shot(r, d),
            Fate::Reap => {
                let all = self.rake(r, by, p, yaw, 0.6, disc::FAR, disc::REAP, dmg, force(0., 0.));
                if d.keys[0] < 0. {
                    for id in all {
                        self.chill(r, id, 2.5)
                    }
                }
            }
            Fate::Nick => self.blast(r, by, p, size, dmg, force(0., 0.)),
            Fate::Embers | Fate::Replay | Fate::Echo => {}
        }
    }
    /// A card laid face down waits for a step, stands up, and drags whoever is near to it on its chains.
    fn trap_wait(&mut self, r: &Rules, d: &Due) {
        let by = d.h.by;
        if self.in_disc(r, by, d.p, trap::NEAR).is_empty() {
            if self.s.step as f32 >= d.keys[0] {
                self.sign(r, Sign::TrapGone, d.p, 0., d.yaw, 1., &[])
            } else {
                self.falls_due(0.1, Fate::TrapWait, d.h, d.p, d.yaw, 1., &d.keys)
            }
            return;
        }
        let mut caught = self.in_disc(r, by, d.p, trap::GRAB);
        caught.reverse();
        caught.truncate(trap::CHAINS);
        let mut path = vec![];
        for q in caught {
            self.stagger(r, q.i, trap::BLOW + 0.2);
            path.extend(self.body_of(r, q.id).unwrap_or([q.p.0, 1., q.p.1]));
            path.push(q.id as f32)
        }
        self.sign(r, Sign::Sprung, d.p, 0., d.yaw, 1., &path);
        for k in 0..9 {
            self.falls_due(0.26 + k as f32 * 0.05, Fate::Haul, d.h, d.p, 0., 1., &[])
        }
        self.falls_due(trap::BLOW, Fate::TrapBlow, d.h, d.p, 0., trap::R, &[])
    }
    /// Pressed between two moves, she is where her farthest card lay, and the card is where she stood.
    pub(super) fn slip_away(&mut self, r: &Rules, m: &Mage, i: usize) {
        let u = self.s.units[i];
        let own = |d: &&Due| d.deed == Fate::TrapWait && d.h.by.id == m.id;
        let far = |d: &Due| d.p.dist2(u.pos);
        let Some(to) = self.s.realm.due.iter().filter(own).max_by(|a, b| far(a).total_cmp(&far(b))).cloned() else {
            return;
        };
        if far(&to) < math::square(trap::PRESS + 1.5)
            || !self.field.pass(to.p, u.seat)
            || self.in_disc(r, to.h.by, u.pos, trap::PRESS).is_empty()
        {
            return;
        }
        self.s.realm.due.retain(|d| !(own(&d) && d.p == to.p));
        self.sign(r, Sign::TrapGone, to.p, 0., to.yaw, 1., &[]);
        self.sign(r, Sign::Traded, u.pos, 0., u.yaw, 1., &[to.p.0, 0., to.p.1]);
        self.falls_due(0.12, Fate::TrapWait, to.h, u.pos, to.yaw, 1., &to.keys);
        let u = &mut self.s.units[i];
        (u.pos, u.prev) = (to.p, to.p)
    }
    /// One of the cards left standing strikes at somebody in the shadow. Each looks for another.
    fn card_shot(&mut self, r: &Rules, d: &Due) {
        let k = d.keys[0] as usize;
        let w = wreck()[k];
        let from = super::super::tide::ahead(d.p, d.yaw, w.ahead, w.right);
        let mut all = self.in_disc(r, d.h.by, d.p, sun::R);
        all.retain(|q| !spared(q.p, d.p, d.yaw));
        let idle = P(d.p.0 + (from.0 - d.p.0) * 0.25, d.p.1 + (from.1 - d.p.1) * 0.25);
        let at = if all.is_empty() { idle } else { all[k * 5 % all.len()].p };
        let great = if w.dmg > 2. { 1.6 } else { 1. };
        self.sign(r, Sign::CardShot, at, 0., from.aim(at), w.art as f32, &[from.0, 2.4, from.1, great]);
        for q in self.in_disc(r, d.h.by, at, sun::SHOT) {
            if !spared(q.p, d.p, d.yaw) {
                self.harm(r, d.h.by, q.i, d.h.dmg);
                self.stagger(r, q.i, 0.35)
            }
        }
    }
}
