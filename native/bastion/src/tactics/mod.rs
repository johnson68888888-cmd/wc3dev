//! Orders and numbered squads are saved with the battle. Entries exist only for units with outstanding orders.
use crate::{game::Sim, model::*, research::Answer};
use serde::{Deserialize, Serialize};
use std::collections::BTreeMap;
mod advance;
mod deploy;
mod lanes;
mod pick;
mod report;
pub use pick::Window;
pub use report::Roster;

#[derive(Clone, Copy, Debug, Default, Serialize, Deserialize, PartialEq, Eq)]
#[serde(rename_all = "snake_case")]
pub enum Intent {
    #[default]
    Move,
    Assault,
    Patrol,
    Focus,
}
#[derive(Clone, Copy, Debug, Default, Serialize, Deserialize)]
struct Way {
    kind: Intent,
    anchor: P,
    slot: P,
    mark: u32,
    portal: u16,
}
#[derive(Clone, Debug, Default, Serialize, Deserialize)]
struct Plan {
    current: Way,
    back: Way,
    queue: Vec<Way>,
    stuck: u32,
    trail: Vec<P>,
    retry: u32,
}
impl Plan {
    fn end(&self) -> P {
        self.queue.last().unwrap_or(&self.current).slot
    }
    fn next(&mut self, u: &mut Body) -> bool {
        if self.current.kind == Intent::Patrol {
            std::mem::swap(&mut self.current, &mut self.back);
        } else if self.queue.is_empty() {
            u.stand(false);
            return false;
        } else {
            self.back = self.current;
            self.current = self.queue.remove(0);
            if self.current.kind == Intent::Patrol {
                self.queue.clear();
                self.back.kind = Intent::Patrol;
                self.back.portal = 0;
                self.back.mark = 0;
            }
        }
        self.begin(u);
        true
    }
    fn begin(&mut self, u: &mut Body) {
        self.stuck = 0;
        self.trail.clear();
        self.retry = 0;
        u.stand(false);
        u.goal = Some(self.current.anchor);
        u.portal = self.current.portal;
    }
}
impl Body {
    pub fn stand(&mut self, hold: bool) {
        self.asleep = false;
        self.goal = None;
        self.portal = 0;
        self.post = 0;
        self.victim = 0;
        self.due = 0;
        self.tolerance = 0.;
        self.hold = hold
    }
}

#[derive(Default, Serialize, Deserialize, Clone)]
pub struct Tactics {
    plans: BTreeMap<u32, Plan>,
    pub inspect: u32,
}
impl Tactics {
    pub fn cancel(&mut self, id: u32) {
        self.plans.remove(&id);
    }
    pub fn active(&self, id: u32) -> bool {
        !self.plans.is_empty() && self.plans.contains_key(&id)
    }
    pub fn valid(&self, r: &Rules, s: &State) -> bool {
        let ok = |w: &Way| {
            s.inside(w.anchor)
                && s.inside(w.slot)
                && w.portal as usize <= s.seats[s.acting].frontier.claims.len()
                && w.mark <= s.next_id
        };
        self.inspect <= s.next_id
            && self.plans.len() <= MAX_BODIES
            && self.plans.iter().all(|(&id, p)| {
                id != 0
                    && id <= s.next_id
                    && p.trail.len() <= 512
                    && p.trail.iter().all(|&q| s.inside(q))
                    && ok(&p.current)
                    && ok(&p.back)
                    && p.queue.len() <= r.soldier.queue_cap
                    && p.queue.iter().all(ok)
            })
    }
}
