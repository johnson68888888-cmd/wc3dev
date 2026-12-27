//! Only the movement plans are part of the battle. Entries exist only for units with outstanding orders.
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
    #[serde(default, skip_serializing_if = "Option::is_none")]
    progress: Option<(u32, P)>,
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
        self.progress = None;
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
        self.target_site = false;
        self.due = 0;
        self.tolerance = 0.;
        self.hold = hold
    }
}

#[derive(Default, Serialize, Deserialize, Clone)]
pub struct Tactics {
    plans: BTreeMap<u32, Plan>,
    #[serde(default, skip_serializing_if = "BTreeMap::is_empty")]
    incoming: BTreeMap<u32, (u32, u32)>,
}
impl Tactics {
    pub fn incoming(&mut self, target: u32, shooter: u32, until: u32) {
        self.incoming.insert(target, (shooter, until));
    }
    pub fn attacker(&self, id: u32, step: u32) -> Option<u32> {
        self.incoming.get(&id).and_then(|&(source, until)| (step <= until).then_some(source))
    }
    pub fn expire(&mut self, step: u32) {
        if !self.incoming.is_empty() && step.is_multiple_of(HZ) {
            self.incoming.retain(|_, pair| pair.1 >= step);
        }
    }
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
        self.incoming
            .iter()
            .all(|(&id, &(shooter, _))| id > 0 && id <= s.next_id && shooter > 0 && shooter <= s.next_id)
            && self.plans.len() <= MAX_BODIES
            && self.plans.iter().all(|(&id, p)| {
                id != 0
                    && id <= s.next_id
                    && p.progress.is_none_or(|(t, q)| t <= s.step && s.inside(q))
                    && p.trail.len() <= 512
                    && p.trail.iter().all(|&q| s.inside(q))
                    && ok(&p.current)
                    && ok(&p.back)
                    && p.queue.len() <= r.soldier.queue_cap
                    && p.queue.iter().all(ok)
            })
    }
}
