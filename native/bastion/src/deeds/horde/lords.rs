//! What the hits of the four leaders leave in their victims: a crown that bursts, threads that close into a cocoon,
//! three souls that meet, poison that mounts up.
use super::{
    blows::{After, Left},
    *,
};

/// What one leader has laid on one victim.
#[derive(Clone, Copy, Default, Deserialize, Serialize)]
pub struct Stack {
    /// Threads, doses, or one bit for each head.
    n: u32,
    until: u32,
    tick: u32,
}
impl Sim {
    /// Counts a hit of `e` on `q` and returns the damage it adds to it.
    pub(super) fn instil(&mut self, r: &Rules, creed: &Creed, m: &mut Raider, by: Who, q: Foe, e: &Contact) -> f32 {
        let now = self.s.step;
        let mut leave = |kind, r: f32, amount: f32, wait: f32| {
            self.s.band.after.push(After::blast(kind, by, q.p, r, amount, now, now + ticks(wait)))
        };
        if let Creed::Crown { every, delay, r, amount } = *creed {
            // Once for every move that hits, whoever it hits.
            if m.struck.insert((u32::MAX, 0)) {
                m.count += 1;
                if m.count.is_multiple_of(every) {
                    leave(Left::Crown, r, amount, delay)
                }
            }
            return 0.;
        }
        let s = m.stacks.entry(q.id).or_default();
        if now > s.until {
            *s = Stack { n: 0, until: 0, tick: now + HZ }
        }
        match *creed {
            Creed::Crown { .. } => 0.,
            Creed::Cocoon { most, time, amount, hold } => {
                s.until = now + ticks(time);
                s.n += 1;
                if s.n < most {
                    return 0.;
                }
                s.n = 0;
                leave(Left::Cocoon, 0., 0., 0.);
                self.stagger(r, q.i, hold);
                amount
            }
            Creed::Souls { time, r, amount } => {
                s.until = now + ticks(time);
                s.n |= e.head;
                if s.n == 7 {
                    s.n = 0;
                    leave(Left::Soul, r, amount, 0.)
                }
                0.
            }
            Creed::Venom { most, time, .. } => {
                s.until = now + ticks(time);
                let extra = e.stack * s.n as f32;
                s.n = (s.n + 1).min(most);
                leave(Left::Venom, 0., 0., 0.);
                extra
            }
        }
    }
    /// Poison bites once a second for as long as it lasts, whatever its giver does meanwhile.
    pub(super) fn fester(&mut self, r: &Rules, creed: &Creed, m: &mut Raider, by: Who) {
        let now = self.s.step;
        if let Creed::Venom { amount, .. } = *creed {
            let share = self.might(r, by).0;
            for (id, s) in m.stacks.iter_mut() {
                if now < s.tick || s.tick > s.until {
                    continue;
                }
                s.tick += HZ;
                if let Some(&i) = self.near.index_of(id) {
                    self.harm_as(r, by, i, s.n as f32 * amount * share, DamageKind::MAGIC)
                }
            }
        }
        m.stacks.retain(|_, s| s.until >= now)
    }
}
