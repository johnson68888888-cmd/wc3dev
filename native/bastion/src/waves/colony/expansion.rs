//! The wider industry of the horde camp behind the switch core:colony.expansion. Its three parts each keep their own
//! file and their own saved state, and join the clock through the calls here: muster trains, rites learn and raise the
//! bosses, outworks fortify and supply. Nothing below runs or is saved while the switch is off.
use super::growth::Growth;
use super::*;
pub mod muster;
pub mod outworks;
pub mod rites;
mod sorties;

#[derive(Clone, Default, PartialEq, Serialize, Deserialize)]
#[serde(default)]
pub struct Expansion {
    muster: muster::Muster,
    pub rites: rites::Learning,
    pub(super) outworks: outworks::Outworks,
}
impl Expansion {
    pub(super) fn idle(&self) -> bool {
        *self == Self::default()
    }
    pub(super) fn valid(&self, r: &Rules, s: &State, full: bool) -> bool {
        self.idle()
            || full
                && r.colony.expansion
                && self.rites.valid(r, s)
                && self.muster.sortie.valid(r, s)
                && self.outworks.valid(s)
    }
}
impl Colony {
    /// A body of the colony has died.
    pub(crate) fn mourn(&mut self, id: u32, step: u32) {
        self.research.born.retain(|&(_, elder)| elder != id);
        self.expansion.rites.fell(id, step);
    }
    /// What a laboratory studies or a temple raises, for whoever sees it: the row of the discipline or the kind of the
    /// boss, and the steps left. None are left while he waits behind a shut door.
    pub(crate) fn rite_at(&self, r: &Rules, site: u32, step: u32) -> Option<serde_json::Value> {
        let w = self.expansion.rites.work_at(site)?;
        let (study, boss, seconds) = match w.task {
            rites::Task::Study(k) => (Some(k as usize), None, r.rites.disciplines[k as usize].seconds),
            rites::Task::Brood(j) => {
                let f = r.colony.recipe(r.rites.branches[j].temple)?;
                (None, Some(f.product), f.seconds)
            }
        };
        Some(serde_json::json!({"study":study,"boss":boss,"left":w.end.saturating_sub(step),"seconds":seconds}))
    }
    pub fn known(&self) -> &[rites::Discipline] {
        &self.expansion.rites.known
    }
    /// Nobody is left behind its doors.
    pub(crate) fn emptied(&self) -> bool {
        self.hatch.is_empty() && !self.expansion.rites.waiting()
    }
    /// Whether something is under way in it, for the picture.
    pub(crate) fn busy(&self, site: u32) -> bool {
        self.hatch.iter().any(|h| h.door == site)
            || self.expansion.rites.work_at(site).is_some()
            || self.expansion.outworks.feeds(site)
    }
    /// Whether all that a building waits for stands and is known.
    pub(super) fn unlocked(&self, r: &Rules, s: &State, k: Building) -> bool {
        let works = |n: &Building| s.sites.iter().any(|b| b.seat == s.acting && b.ready() && b.k == *n);
        r.colony.plot(k).is_some_and(|p| {
            r.buildings[k].needs.iter().all(works)
                && (!r.colony.expansion
                    || (p.any.is_empty() || p.any.iter().any(works))
                        && (p.tech.is_empty() || p.tech.iter().any(|&t| self.expansion.rites.knows(t))))
        })
    }
}
impl Growth<'_> {
    /// The next building towards a boss, or towards the troops that go before him.
    pub(super) fn route(&self) -> Option<Action> {
        if !self.r.colony.expansion {
            return None;
        }
        self.rites_site().or_else(|| self.muster_site())
    }
    /// What the camp adds once it has all else.
    pub(super) fn surplus(&self) -> Option<Action> {
        if self.r.colony.expansion { self.outworks_site() } else { None }
    }
}
impl Sim {
    /// Every step, after the works have grown and before the queue at the doors. A boss who is ready still leaves his
    /// temple when the last nest has gone.
    pub(super) fn expansion_step(&mut self, r: &Rules, id: SeatId, c: &mut Colony) {
        if !r.colony.expansion {
            return;
        }
        self.rites_step(r, id, c);
        if !c.fallen {
            self.outworks_step(r, id, c);
        }
    }
    /// With every thought of the director, after the order to build.
    pub(super) fn expansion_orders(&mut self, r: &Rules, i: usize) {
        if r.colony.expansion {
            self.rites_orders(r, i);
            self.send_out(r);
            self.outworks_orders(r, i);
        }
    }
}
