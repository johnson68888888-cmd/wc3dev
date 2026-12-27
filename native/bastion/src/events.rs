//! One transient outbox. No event id, audio channel, drawing lifetime or UI state is saved in the world.
use crate::{
    model::{Body, P, Projectile, SeatId, Site, State, ticks},
    wild::Aspect,
};

#[derive(Clone, Copy, Debug, PartialEq, Eq)]
pub enum Act {
    Hero(usize),
    Focus(usize),
    Awakening(usize),
    LordStrike(usize),
    Wild { actor: u32, aspect: Aspect, slot: usize },
    Acid,
    Treasure,
    SiteBolt,
    Rockfall,
    Sentry,
    Taken,
    Overrun,
    Passage,
    Drink,
    Haste,
    Recall,
    ForgeHit,
    Chain,
    Mirror,
    Cleave,
    Level,
    Rise,
    Meteor,
    Pierce,
    PierceBoom,
    Echo,
    StormEnd,
    Thorns,
    Slash,
    Fault,
    Rime,
    FrostTip,
    WindNova,
    Burst,
    Dismiss,
    Summon,
    GhoulBurst,
    Soul,
    Breath,
    BladeWave,
    Frostmourne,
    Claw,
    Promotion,
}

#[derive(Clone, Copy, PartialEq)]
pub struct Cast {
    pub skill: Act,
    pub seat: SeatId,
    pub p: P,
    pub q: P,
    pub radius: f32,
    pub life: u32,
}

#[derive(Clone, Copy, PartialEq)]
pub enum Event {
    Hit { target: u32, amount: f32 },
    Death(u32),
    Entered(u32),
    Removed(u32),
    Placed,
    Built(u32),
    Trained,
    Commerce,
    Research,
    Advancement,
    Reinforced,
    Garrison,
    Wave(u32),
    Warning,
    Melee,
    Shot(Projectile),
    Explosion(P),
    LordDown,
    Cast(Cast),
    Resumed(Cast),
    Interrupted { actor: u32, start: u32 },
    Extended { seat: SeatId, extra: u32 },
    Rite { actor: u32, form: usize, clip: usize },
    Beat { p: P, form: usize, clip: usize, index: usize },
    Contact { p: P, aspect: Aspect, slot: usize, index: usize },
}

#[derive(Clone, Copy, PartialEq)]
pub struct Message {
    pub step: u32,
    pub event: Event,
}
#[derive(Default, Clone)]
pub struct Events {
    pub rows: Vec<Message>,
}
impl Events {
    pub fn push(&mut self, step: u32, event: Event) {
        self.rows.push(Message { step, event })
    }
    pub fn hit(&mut self, step: u32, target: u32, amount: f32) {
        if amount > 0. {
            self.push(step, Event::Hit { target, amount })
        }
    }
}
impl State {
    pub fn emit(&mut self, event: Event) {
        self.events.push(self.step, event)
    }
    pub fn action(&mut self, skill: Act, p: P, q: P, radius: f32, seconds: f32) {
        self.emit(Event::Cast(Cast { skill, seat: self.acting, p, q, radius, life: ticks(seconds).max(1) }))
    }
}
impl Body {
    pub fn damage(&mut self, t: u32, amount: f32, out: &mut Events) -> f32 {
        let taken = self.hp.min(amount);
        self.hp -= amount;
        out.hit(t, self.id, taken);
        taken
    }
}
impl Site {
    pub fn damage(&mut self, t: u32, amount: f32, out: &mut Events) {
        self.hit = t;
        out.hit(t, self.id, self.hp.min(amount));
        self.hp -= amount;
    }
}
