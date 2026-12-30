//! One transient outbox. No event id, audio channel, drawing lifetime or UI state is saved in the world.
use crate::{
    model::{Body, P, Projectile, SeatId, Site, State, UnitKind, ticks},
    wild::Aspect,
};

#[derive(Clone, Copy, Debug, PartialEq, Eq)]
pub enum Act {
    Hero(usize),
    Focus(usize),
    Awakening(usize),
    LordStrike(usize),
    Wild {
        actor: u32,
        aspect: Aspect,
        slot: usize,
    },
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
    /// A weapon awakens in the hands of the hero of this slot.
    Vow(usize),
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

/// What the picture needs to write a wound over a fighter that may be gone when the message arrives.
#[derive(Clone, Copy, Debug, PartialEq)]
pub struct Struck {
    pub seat: SeatId,
    pub k: UnitKind,
    pub p: P,
    pub max: f32,
    pub critical: bool,
    pub fatal: bool,
}

#[derive(Clone, Copy, PartialEq)]
pub enum Event {
    Hit {
        target: u32,
        amount: f32,
        body: Option<Struck>,
    },
    Evaded(P),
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
    Dispatch(crate::dispatch::Notice),
    Melee,
    Shot(Projectile),
    /// A round that crosses the field at once: muzzle and mark.
    Ray(P, P),
    Mended {
        patient: P,
        priest: Option<(P, f32)>,
        viewers: u16,
    },
    Explosion(P, Projectile),
    WeaponContact(P, UnitKind),
    SunArrow {
        p: P,
        landed: bool,
    },
    LordDown,
    Cast(Cast),
    Resumed(Cast),
    Interrupted {
        actor: u32,
        start: u32,
    },
    Extended {
        seat: SeatId,
        extra: u32,
    },
    Rite {
        actor: u32,
        form: usize,
        clip: usize,
    },
    Beat {
        p: P,
        form: usize,
        clip: usize,
        index: usize,
    },
    /// One of the sounds of a neutral house.
    Water {
        p: P,
        index: usize,
    },
    Horde {
        p: P,
        index: usize,
    },
    Forge {
        p: P,
        index: usize,
    },
    Arcane {
        p: P,
        index: usize,
    },
    /// One of the sounds of a calamity's work in the world.
    Doom {
        p: P,
        index: usize,
    },
    Contact {
        p: P,
        aspect: Aspect,
        slot: usize,
        index: usize,
    },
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
    pub fn hit(&mut self, step: u32, target: u32, amount: f32, body: Option<Struck>) {
        if amount > 0. {
            self.push(step, Event::Hit { target, amount, body })
        }
    }
    /// A blow rolls its luck before it lands. Tell the wound just written about it.
    pub fn sharpen(&mut self, critical: bool) {
        if critical && let Some(Message { event: Event::Hit { body: Some(b), .. }, .. }) = self.rows.last_mut() {
            b.critical = true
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
        let amount = if crate::war::lord(self.k) { amount } else { amount * (1. - self.hide) };
        let amount = amount * (1. - self.totem.unwrap_or_default());
        if self.condition.screen > t {
            self.condition.screened += amount;
            return 0.;
        }
        let amount = if self.condition.cover > t {
            self.condition.held += amount * crate::deeds::arcane::HOLDS;
            amount * (1. - crate::deeds::arcane::HOLDS)
        } else {
            amount
        };
        let held = self.condition.guard.min(amount);
        self.condition.guard -= held;
        let amount = amount - held;
        let amount = if self.condition.second { amount.min(self.hp - 1.) } else { amount };
        let taken = self.hp.min(amount);
        self.hp -= amount;
        let body = Struck {
            seat: self.seat,
            k: self.k,
            p: self.pos,
            max: self.max,
            critical: false,
            fatal: taken > 0. && self.hp <= 0.,
        };
        out.hit(t, self.id, taken, Some(body));
        taken
    }
}
impl Site {
    pub fn damage(&mut self, t: u32, amount: f32, out: &mut Events) {
        let amount = self.shell.as_mut().map_or(amount, |shell| shell.ration(t, amount));
        if self.screen > t {
            self.screened += amount;
            return;
        }
        let amount = if self.cover > t {
            self.held += amount * crate::deeds::arcane::HOLDS;
            amount * (1. - crate::deeds::arcane::HOLDS)
        } else {
            amount
        };
        self.hit = t;
        out.hit(t, self.id, self.hp.min(amount), None);
        self.hp -= amount;
    }
}
