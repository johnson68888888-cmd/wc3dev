//! Between the waves a few trained troops run back to a building under attack, or raid a sawmill or a harbour that
//! scouts found. Everybody else follows the field to the city. A living marshal adds one more to them, leads whoever
//! goes back, and with nothing to do stands by a boss who grows or waits.
use super::*;

#[derive(Clone, Default, PartialEq, Serialize, Deserialize)]
pub struct Sortie {
    /// Where to, and who. An errand lapses at `end` unless the director thinks of it again.
    goal: Option<P>,
    end: u32,
    troops: Vec<u32>,
    /// The works to raid, until when, and when the next raid may start.
    prey: u32,
    until: u32,
    next: u32,
}
impl Sortie {
    pub(super) fn valid(&self, r: &Rules, s: &State) -> bool {
        self.goal.is_none_or(|p| s.inside(p))
            && self.troops.len() <= r.muster.party + 1
            && self.troops.iter().chain([&self.prey]).all(|k| *k <= s.next_id)
            && [self.end, self.until, self.next].iter().all(|t| *t < 100_000_000)
    }
    /// Where this one is wanted.
    pub fn of(&self, id: u32, now: u32) -> Option<P> {
        self.goal.filter(|_| now < self.end && self.troops.contains(&id))
    }
}
impl State {
    /// Asked for every body of the horde in every step.
    #[inline]
    pub(crate) fn errand(&self, r: &Rules, u: &Body) -> Option<P> {
        if !r.colony.expansion || r.colony.factories.place(u.k).is_none() && u.k != r.outworks.marshal.unit {
            return None;
        }
        self.seats[u.seat].colony.as_ref()?.expansion.muster.sortie.of(u.id, self.step)
    }
}
impl Sim {
    /// The latest news decides: a struck building first (`true`), then the raid that is on.
    fn sortie_goal(&self, r: &Rules, c: &Colony, out: &mut Sortie) -> Option<(P, bool)> {
        let (s, d) = (&self.s, &r.muster);
        let near = |p: P| self.field.opening_if(p, |q| self.open_ground(q));
        let struck = |b: &&Site| b.seat == s.acting && b.hp > 0. && b.hit > 0 && s.step < b.hit + d.rally * HZ;
        if let Some(b) = s.sites.iter().find(struck) {
            return Some((near(self.doorstep(r, c, b))?, true));
        }
        if out.next <= s.step && !c.expansion.rites.nursing() {
            let works = |id| s.sites.iter().any(|b| b.id == id && matches!(b.k, MILL | B::DOCK));
            if let Some(b) = c.reports.iter().find(|b| works(b.id)) {
                out.prey = b.id;
                out.until = s.step + d.raid * HZ;
                out.next = s.step + d.pause[r.horde_tier(s.difficulty)] * HZ
            }
        }
        let prey = c.reports.iter().find(|b| b.id == out.prey && s.step < out.until)?;
        Some((near(prey.p)?, false))
    }
    pub(in crate::waves::colony) fn send_out(&mut self, r: &Rules) {
        let id = self.s.acting;
        let Some(c) = self.s.seats[id].colony.as_ref() else { return };
        let mut out = c.expansion.muster.sortie.clone();
        let marshal = self.marshal(r);
        let most = r.muster.party.min(r.horde_tier(self.s.difficulty) + 1 + usize::from(marshal.is_some()));
        let vigil = || c.expansion.rites.vigil().filter(|_| marshal.is_some());
        let news = self.sortie_goal(r, c, &mut out).map(|(p, back)| (p, most, back));
        let news = news.or_else(|| vigil().map(|p| (p, 0, true)));
        out.goal = news.map(|n| n.0);
        out.troops.clear();
        if let Some((goal, most, led)) = news {
            out.end = self.s.step + 2 * ticks(r.colony.think[r.horde_tier(self.s.difficulty)]);
            let fit = |u: &&Body| {
                u.seat == id
                    && u.alive()
                    && !u.asleep
                    && r.colony.factories.of(u.k).is_some_and(|f| r.workshop(f.at).is_some())
            };
            let mut ranks: Vec<_> = self.s.units.iter().filter(fit).map(|u| (u.pos.dist2(goal), u.id)).collect();
            ranks.sort_unstable_by(|a, b| a.0.total_cmp(&b.0).then(a.1.cmp(&b.1)));
            out.troops.extend(ranks.iter().take(most).map(|u| u.1).chain(marshal.filter(|_| led)))
        }
        self.s.seats[id].colony.as_mut().unwrap().expansion.muster.sortie = out
    }
}
