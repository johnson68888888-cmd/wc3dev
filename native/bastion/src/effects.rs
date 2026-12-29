//! Client presentation. Consume every message, including those in a superseded draw packet.
//! Persistent overlays are sampled at the current tick. One-shot deliveries drain exactly once.
mod lens;
mod marks;
mod resume;
use crate::{
    events::{Cast, Message},
    kinds::UnitKind,
    model::*,
};
pub(crate) use lens::Lens;
use marks::{Mark, Voice};
use serde::Serialize;

#[derive(Clone, Copy, Serialize, PartialEq, Eq)]
#[serde(rename_all = "lowercase")]
enum Sample {
    Twang,
    Slash,
    Build,
    Crash,
    Horn,
    Coin,
    Splat,
    Crack,
    Bell,
}

#[derive(Default)]
pub(crate) struct Stage {
    serial: u64,
    displayed: u64,
    sampled: u64,
    pub received: u64,
    #[cfg(test)]
    pub audit: Vec<Message>,
    pub hits: u64,
    active: Vec<Mark>,
    visible: Vec<Mark>,
    blasts: Vec<(P, u32, u64)>,
    voices: Vec<Voice>,
    sounds: Vec<(Sample, u32)>,
    wave: Option<u32>,
    /// Whose round the next ray is.
    gun: UnitKind,
    news: Vec<crate::dispatch::Notice>,
    wounds: Vec<Wound>,
    strikes: Vec<Strike>,
    wire: Vec<u8>,
}
#[derive(Serialize)]
struct Delivery<'a> {
    active: &'a [Mark],
    voices: &'a [Voice],
    sounds: &'a [(Sample, u32)],
    wave: Option<u32>,
    news: &'a [crate::dispatch::Notice],
    wounds: &'a [Wound],
    strikes: &'a [Strike],
}
/// One number over a struck enemy: `[target, x, z, sum, share of its life, critical, kind]`. A kind below zero is a miss.
#[derive(Serialize, Clone, Copy)]
struct Wound(u32, f32, f32, f32, f32, bool, i32);
/// The picture never shows more labels than this at once, so a siege step sends only its hardest blows.
const WOUNDS: usize = 48;
/// What the field shows of a blow, for friend and foe alike: `[kind, x, z, a, b, c]`.
/// 0 a struck body (force 0 to 2, unit), 1 a sniper's round (its mark), 2 a healed body, 3 a blast.
#[derive(Serialize, Clone, Copy)]
struct Strike(u8, f32, f32, f32, f32, f32);
const STRIKES: usize = 160;
const HARD: f32 = 30.;
impl Stage {
    pub fn reset(&mut self) {
        self.serial = 0;
        self.displayed = 0;
        self.sampled = 0;
        self.received = 0;
        #[cfg(test)]
        self.audit.clear();
        self.hits = 0;
        self.active.clear();
        self.visible.clear();
        self.blasts.clear();
        self.voices.clear();
        self.sounds.clear();
        self.wave = None;
        self.news.clear();
        self.wounds.clear();
        self.strikes.clear();
    }
    fn strike(&mut self, lens: &Lens, row: Strike) {
        if self.strikes.len() < STRIKES && lens.lit(P(row.1, row.2)) {
            self.strikes.push(row)
        }
    }
    fn bleed(&mut self, amount: f32, b: crate::events::Struck, lens: &Lens) {
        let force = if b.fatal { 2. } else { f32::from(amount >= HARD || b.critical) };
        if let Some(s) = self.strikes.iter_mut().rev().take(24).find(|s| s.0 == 0 && s.1 == b.p.0 && s.2 == b.p.1) {
            s.3 = s.3.max(force);
            return;
        }
        self.strike(lens, Strike(0, b.p.0, b.p.1, force, b.k.index() as f32, 0.));
    }
    /// Blows of one step on one target add up, as they do in the label that shows them.
    fn wounded(&mut self, target: u32, amount: f32, b: crate::events::Struck, lens: &Lens) {
        if lens.foes >> b.seat.0 & 1 == 0 || !lens.lit(b.p) {
            return;
        }
        let share = amount / b.max.max(1.);
        if let Some(w) = self.wounds.iter_mut().rev().take(24).find(|w| w.0 == target && w.5 == b.critical && w.6 >= 0)
        {
            w.3 += amount;
            w.4 += share;
            return;
        }
        self.wounds.push(Wound(target, b.p.0, b.p.1, amount, share, b.critical, b.k.index() as i32))
    }
    // A mix has one physical channel per sample. Preserve the number of overlapping requests.
    fn play(&mut self, s: Sample) {
        if let Some((_, n)) = self.sounds.iter_mut().find(|(v, _)| *v == s) {
            *n += 1
        } else {
            self.sounds.push((s, 1))
        }
    }
    fn show_cast(&mut self, step: u32, c: Cast, lens: &Lens) {
        use Sample::*;
        if c.skill == Act::Passage
            && self
                .active
                .iter()
                .rev()
                .take(12)
                .any(|m| m.skill == Act::Passage && m.p == c.p && step.saturating_sub(m.start) < 5)
        {
            return;
        }
        match c.skill {
            Act::Taken | Act::Level | Act::Passage => self.play(Bell),
            Act::Overrun => self.play(Horn),
            Act::Rockfall => self.play(Crash),
            Act::Treasure => self.play(Coin),
            Act::SiteBolt => self.play(Twang),
            _ => {}
        }
        self.serial += 1;
        let m = Mark::new(self.serial, step, c);
        if lens.lit(m.p) || lens.lit(m.q) {
            self.voices.push(Voice::from(&m))
        }
        self.active.push(m)
    }
    fn contact(&mut self, key: String, p: P, lens: &Lens) {
        self.serial += 1;
        if lens.lit(p) {
            self.voices.push(Voice { id: self.serial, key: key.into(), p, radius: 0. })
        }
    }
    fn process(&mut self, r: &Rules, lens: &Lens, msg: Message) {
        use Event::*;
        use Sample::*;
        self.received += 1;
        #[cfg(test)]
        self.audit.push(msg);
        match msg.event {
            Hit { target, amount, body } => {
                debug_assert!(target > 0 && amount > 0.);
                self.hits += 1;
                if let Some(b) = body {
                    self.wounded(target, amount, b, lens);
                    self.bleed(amount, b, lens)
                }
            }
            Evaded(p) => {
                if lens.lit(p) {
                    self.contact("atk-evade".into(), p, lens);
                    self.wounds.push(Wound(0, p.0, p.1, 0., 0., false, -1))
                }
            }
            Death(_) => self.play(Splat),
            Entered(_) => {}
            // The visible site supplies the material for both construction sounds.
            Built(id) => debug_assert_ne!(id, 0),
            Placed => {}
            Removed(_) | LordDown => self.play(Crash),
            Trained | Commerce | Research | Garrison => self.play(Coin),
            Reinforced => self.play(Build),
            Advancement | Warning => self.play(Bell),
            Dispatch(row) => {
                if row.visible(lens.seat) {
                    self.news.push(row)
                }
            }
            Wave(n) => {
                if n != 0 {
                    self.wave = Some(n)
                }
                self.play(Horn)
            }
            Melee => self.play(Slash),
            Shot(Projectile::Snipe) => {
                self.gun = UnitKind::SNIPER;
                self.play(Crack)
            }
            Shot(Projectile::Unit(k)) if k == UnitKind::GUNNER => {
                self.gun = k;
                self.play(Crack)
            }
            Shot(_) => self.play(Twang),
            Ray(p, q) => {
                self.contact(if self.gun == UnitKind::SNIPER { "atk-penetrate" } else { "atk-arrow" }.into(), q, lens);
                // The guns of the wall stand higher; their smoke is told from the ground they stand on.
                let (p, high) = crate::view::release::muzzle(r, self.gun, p, q, 0.).unwrap_or((p, 1.35));
                self.strike(lens, Strike(1, p.0, p.1, q.0, q.1, high))
            }
            Mended(p) => {
                self.contact("cast-blessing".into(), p, lens);
                self.strike(lens, Strike(2, p.0, p.1, 0., 0., 0.))
            }
            WeaponContact(p, k) => self.contact(format!("impact:{}", k.index()), p, lens),
            SunArrow { p, landed } => self.contact(if landed { "edge-sun" } else { "wave-sun" }.into(), p, lens),
            Explosion(p, kind) => {
                self.blasts.push((p, msg.step + 8, self.received));
                self.strike(lens, Strike(3, p.0, p.1, 0., 0., 0.));
                let clip = match kind {
                    Projectile::Frost | Projectile::DeepFrost => "atk-freeze",
                    Projectile::Flame | Projectile::Unit(UnitKind::FIREBEARER) => "atk-oilhit",
                    _ => "atk-blast",
                };
                self.contact(clip.into(), p, lens)
            }
            Cast(c) => self.show_cast(msg.step, c, lens),
            Resumed(c) => {
                self.serial += 1;
                self.active.push(Mark::new(self.serial, msg.step, c))
            }
            Interrupted { actor, start } => {
                self.active.retain(|m| !(start == m.start && matches!(m.skill,Act::Wild{actor:id,..} if id==actor)))
            }
            Extended { seat, extra } => {
                if let Some(m) =
                    self.active.iter_mut().rev().find(|m| m.seat == seat && m.skill == Act::Hero(crate::hero::STORM))
                {
                    m.life += extra
                }
            }
            Rite { actor, form, clip } => {
                debug_assert!(actor > 0 && clip < r.war.forms[form].clips.len())
            }
            Beat { p, form, clip, index } => {
                let clip = &r.war.forms[form].clips[clip].sounds[index].1;
                self.contact(format!("calamity:{clip}"), p, lens)
            }
            Forge { p, index } => self.contact(r.sky.sounds[index].clone(), p, lens),
            Arcane { p, index } => self.contact(r.arcane.sounds[index].clone(), p, lens),
            Doom { p, index } => self.contact(r.doom.sounds[index].clone(), p, lens),
            Horde { p, index } => self.contact(r.legion.sounds[index].clone(), p, lens),
            Water { p, index } => self.contact(r.tide.sounds[index].clone(), p, lens),
            Contact { p, aspect, slot, index } => {
                self.contact(r.wild.spell(aspect, slot).sound[index].1.clone(), p, lens)
            }
        }
    }
    pub fn receive(&mut self, r: &Rules, rows: &[Message], step: u32, lens: Lens, tracers: &mut Vec<f32>) {
        for &m in rows {
            self.process(r, &lens, m)
        }
        // A late packet can first reach the display after a short contact has already ended.
        // Sample it once without shifting its true deadline or replaying the sound.
        self.active.retain(|m| m.id > self.displayed || m.active(step));
        self.visible.clear();
        for &m in &self.active {
            if lens.lit(m.p) || lens.lit(m.q) {
                let mut snapshot = m;
                if !m.active(step) {
                    snapshot.start = step.saturating_sub(m.life / 2)
                }
                self.visible.push(snapshot)
            }
        }
        self.blasts.retain(|&(_, until, id)| id > self.sampled || step < until);
        for &(p, until, _) in &self.blasts {
            if lens.lit(p) {
                tracers.extend_from_slice(&[
                    1.,
                    0.,
                    0.,
                    p.0,
                    0.,
                    1.,
                    0.,
                    lens.height(p) + 0.2,
                    0.,
                    0.,
                    1.,
                    p.1,
                    0.,
                    -1.,
                    until.saturating_sub(step).max(1) as f32 / 8.,
                    0.,
                ])
            }
        }
    }
    pub fn take(&mut self) -> &str {
        self.displayed = self.serial;
        self.sampled = self.received;
        if self.visible.is_empty()
            && self.sounds.is_empty()
            && self.voices.is_empty()
            && self.wounds.is_empty()
            && self.strikes.is_empty()
            && self.news.is_empty()
            && self.wave.is_none()
        {
            return "";
        }
        // Chosen here, once, so that the way the steps were bundled does not change the picture.
        self.wounds.sort_by(|a, b| b.5.cmp(&a.5).then(b.3.total_cmp(&a.3)));
        self.wounds.truncate(WOUNDS);
        self.wire.clear();
        serde_json::to_writer(
            &mut self.wire,
            &Delivery {
                active: &self.visible,
                voices: &self.voices,
                sounds: &self.sounds,
                wounds: &self.wounds,
                strikes: &self.strikes,
                wave: self.wave.take(),
                news: &self.news,
            },
        )
        .unwrap();
        self.voices.clear();
        self.sounds.clear();
        self.wounds.clear();
        self.strikes.clear();
        self.news.clear();
        std::str::from_utf8(&self.wire).unwrap()
    }
}
#[cfg(test)]
impl crate::game::Sim {
    pub(crate) fn marks(&self, r: &Rules) -> Vec<Mark> {
        let mut stage = Stage::default();
        stage.receive(r, &self.s.events.rows, self.s.step, Lens::from(self), &mut vec![]);
        stage.visible
    }
}
