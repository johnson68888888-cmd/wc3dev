//! The wider industry of the horde camp behind the switch core:colony.expansion. Its three parts each keep their own
//! file and their own saved state, and join the clock through the calls here: muster trains, rites learn and raise the
//! bosses, outworks fortify and supply. Nothing below runs or is saved while the switch is off.
use super::growth::Growth;
use super::*;
pub mod muster;
mod outworks;
pub mod rites;
mod sorties;

#[derive(Clone, Default, PartialEq, Serialize, Deserialize)]
#[serde(default)]
pub struct Expansion {
    muster: muster::Muster,
    pub rites: rites::Learning,
    outworks: outworks::Outworks,
}
impl Expansion {
    pub(super) fn idle(&self) -> bool {
        *self == Self::default()
    }
    pub(super) fn valid(&self, r: &Rules, s: &State, full: bool) -> bool {
        self.idle() || full && r.colony.expansion && self.rites.valid() && self.muster.sortie.valid(r, s)
    }
}
impl Colony {
    /// Whether something is under way in it, for the picture.
    pub(crate) fn busy(&self, site: u32) -> bool {
        self.hatch.iter().any(|h| h.door == site)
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
    /// Every step, after the works have grown and before the queue at the doors.
    pub(super) fn expansion_step(&mut self, r: &Rules, id: SeatId, c: &mut Colony) {
        if r.colony.expansion {
            self.rites_step(r, id, c);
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
