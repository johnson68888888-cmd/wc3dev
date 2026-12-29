//! The input phase of step N opens at the boundary after N-1. It stays open while paused.
//! Player batches have a fixed total order. The subsequent AI phase runs in ascending seat order.
use super::*;
use crate::seats::Controller;

#[derive(Serialize, Deserialize, Clone)]
pub(crate) struct Stamped {
    pub step: u32,
    pub sequence: u64,
    pub seat: SeatId,
    pub input: Order,
}
impl Stamped {
    pub fn key(&self) -> (u32, u64, SeatId) {
        (self.step, self.sequence, self.seat)
    }
}
#[derive(Clone, Copy, Serialize, Deserialize, Debug, PartialEq, Eq)]
pub(crate) struct Clock {
    pub paused: bool,
    pub speed: u8,
}
impl Default for Clock {
    fn default() -> Self {
        Self { paused: false, speed: 1 }
    }
}
#[derive(Clone, Default, Serialize, Deserialize)]
pub(crate) struct History {
    pub clock: Clock,
    pub checks: Vec<crate::audit::Checkpoint>,
    pub orders: Vec<Stamped>,
    // A human unload names a building slot, rather than the units the command hands back.
    // Keep those ids for exactly the same grace period as direct orders.
    #[serde(default, skip_serializing_if = "Vec::is_empty")]
    pub released: Vec<(u32, u32)>,
}
impl History {
    pub fn valid(&self, s: &State) -> bool {
        self.clock.speed < 5
            && self.released.iter().all(|&(step, id)| step > 0 && step <= s.step + 1 && id > 0 && id <= s.next_id)
            && self.checks.iter().all(|c| c.valid(s))
            && self.checks.windows(2).all(|p| p[0].step < p[1].step)
            && self.orders.iter().all(|o| {
                o.step > 0
                    && o.step <= s.step.saturating_add(1)
                    && o.sequence > 0
                    && s.mode.valid_id(o.seat)
                    && s.mode.slot(o.seat).controller == Controller::Human
            })
            && self.orders.windows(2).all(|p| p[0].key() < p[1].key())
    }
}
#[derive(PartialEq, Clone, Copy)]
enum Source {
    Director,
    Human,
    Ai(crate::seats::Domain),
    Auto,
    Replay,
}

impl Sim {
    fn authorized(&self, cmd: &Stamped, source: Source) -> bool {
        let seat = cmd.seat;
        self.s.mode.valid_id(seat)
            && (matches!(cmd.input, Order::Infest { .. }) == (source == Source::Director))
            && match source {
                Source::Director => {
                    self.s.mode.slot(seat).controller == Controller::Director && self.s.seats[seat].colony.is_some()
                }
                Source::Auto => self.s.teams.guided(seat) && matches!(cmd.input, Order::Cast { .. }),
                Source::Ai(module) => {
                    self.s.teams.guided(seat)
                        && (self.s.mode.slot(seat).controller == Controller::Ai
                            || self.s.seats[seat].ai.deputy.enabled(module))
                        && !matches!(
                            cmd.input,
                            Order::Delegate { .. }
                                | Order::Pause { .. }
                                | Order::Speed { .. }
                                | Order::Authorize { .. }
                        )
                }
                Source::Human | Source::Replay => self.s.mode.slot(seat).controller == Controller::Human,
            }
    }
    fn dispatch(&mut self, r: &Rules, cmd: Stamped, source: Source) -> ResultText {
        let seat = cmd.seat;
        let ai = matches!(source, Source::Ai(_) | Source::Auto | Source::Director);
        if !self.authorized(&cmd, source) {
            return Err("控制者与席位不匹配");
        }
        if cmd.step != self.s.step + u32::from(!ai)
            || (!ai && (cmd.sequence == 0 || self.history.orders.last().is_some_and(|last| last.key() >= cmd.key())))
        {
            return Err("指令步数或顺序无效");
        }
        let unload = !ai && matches!(cmd.input, Order::Unload { .. } | Order::Remove { .. });
        let before = self.s.units.len();
        let record = (!ai).then(|| cmd.clone());
        self.as_seat(seat, |g| {
            if matches!(source, Source::Ai(_)) && !g.deputy_accepts(&cmd.input) {
                return Err("已由玩家接管");
            }
            // Mirror cash-flow tracking in local input, including refunds inside a single tick.
            if source == Source::Replay {
                g.settle()
            }
            let old_site = record.as_ref().and_then(|c| match c.input {
                Order::Move { p, kind: Intent::Move, queued: false, .. } => g.entrance(r, p),
                _ => c.input.destination(g),
            });
            g.execute(r, cmd.input)?;
            if source == Source::Replay {
                g.settle()
            }
            if let Some(o) = &record {
                g.take_order(&o.input, before, old_site);
            }
            Ok(())
        })?;
        if let Some(cmd) = record {
            if unload {
                self.history.released.retain(|&(t, _)| t + r.deputy.ally_grace * HZ > cmd.step);
                self.history.released.extend(self.s.units.iter().skip(before).map(|u| (cmd.step, u.id)));
            }
            self.history.orders.push(cmd)
        }
        Ok(())
    }
    pub(crate) fn direct_horde(&mut self, r: &Rules, seat: SeatId, cmd: crate::waves::colony::Action) -> ResultText {
        let input = Order::Infest { cmd };
        self.dispatch(r, Stamped { step: self.s.step, seat, sequence: 0, input }, Source::Director)
    }
    pub(crate) fn auto_order(&mut self, r: &Rules, input: Order) -> ResultText {
        self.dispatch(r, Stamped { step: self.s.step, seat: self.s.acting, sequence: 1, input }, Source::Auto)
    }
    pub(crate) fn ai_order(&mut self, r: &Rules, input: Order, module: crate::seats::Domain) -> ResultText {
        self.dispatch(r, Stamped { step: self.s.step, seat: self.s.acting, sequence: 0, input }, Source::Ai(module))
    }
    pub(crate) fn submit(&mut self, r: &Rules, seat: SeatId, input: Order) -> ResultText {
        let sequence = self.history.orders.last().map_or(1, |c| c.sequence.saturating_add(1));
        self.dispatch(r, Stamped { step: self.s.step + 1, seat, sequence, input }, Source::Human)
    }
    pub(crate) fn playback(&mut self, r: &Rules, batch: &mut [Stamped]) -> ResultText {
        batch.sort_by_key(Stamped::key);
        for cmd in batch {
            self.dispatch(r, cmd.clone(), Source::Replay)?;
        }
        Ok(())
    }
}
