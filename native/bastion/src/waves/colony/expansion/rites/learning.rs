//! What a colony knows, what it studies and which bosses it raises. All is paid in advance, and a building that falls
//! takes what was under way in it along. A lost laboratory takes nothing away that is known.
use super::*;

#[derive(Clone, Copy, Debug, PartialEq, Serialize, Deserialize)]
#[serde(rename_all = "lowercase")]
pub(crate) enum Task {
    Study(Discipline),
    /// The boss at the end of this road.
    Brood(usize),
}
#[derive(Clone, Copy, PartialEq, Serialize, Deserialize)]
pub(crate) struct Work {
    pub site: u32,
    pub task: Task,
    /// Past this step a boss waits behind a shut doorway.
    pub end: u32,
}
/// What became of the boss of one road.
#[derive(Clone, Default, PartialEq, Serialize, Deserialize)]
pub(super) struct Reign {
    /// The one who lives, or 0.
    pub id: u32,
    pub deaths: u32,
    pub fell: u32,
    /// The step he came out, as long as he waits for company.
    pub out: u32,
    /// The temple he came from, as long as it stands.
    pub home: u32,
    /// Where he stands and his guard gathers.
    pub post: P,
    pub guards: Vec<u32>,
}
#[derive(Clone, Default, PartialEq, Serialize, Deserialize)]
#[serde(default)]
pub struct Learning {
    pub known: Vec<Discipline>,
    pub(super) work: Vec<Work>,
    pub(super) reigns: [Reign; 4],
    /// The road it takes, and the step until which it would rather stay on it.
    pub(super) route: usize,
    pub(super) settled: u32,
    /// The hero and the densest crowd that scouts saw, fading.
    pub(super) fear: [f32; 2],
    #[serde(skip)]
    pub(super) seen: road::Seen,
}
impl Learning {
    pub fn knows(&self, k: Discipline) -> bool {
        self.known.contains(&k)
    }
    pub(crate) fn work_at(&self, site: u32) -> Option<&Work> {
        self.work.iter().find(|w| w.site == site)
    }
    /// Nobody has won against the horde while a boss stands behind his door.
    pub(crate) fn waiting(&self) -> bool {
        !self.work.is_empty()
    }
    /// The road of the boss who grows, or else the one the camp has chosen.
    pub fn branch<'a>(&self, r: &'a Rules) -> &'a Branch {
        &r.rites.branches[self.cradle().map_or(self.route, |(j, _)| j)]
    }
    /// Whether a boss grows in one of the temples.
    pub fn nursing(&self) -> bool {
        self.cradle().is_some()
    }
    /// The road whose boss grows, and his temple.
    pub(super) fn cradle(&self) -> Option<(usize, u32)> {
        self.work.iter().find_map(|w| match w.task {
            Task::Brood(j) => Some((j, w.site)),
            Task::Study(_) => None,
        })
    }
    /// Where company gathers for a boss who waits or grows.
    pub(in crate::waves::colony) fn vigil(&self) -> Option<P> {
        let waits = self.reigns.iter().find(|q| q.out > 0);
        let q = waits.or_else(|| self.cradle().map(|(j, _)| &self.reigns[j]))?;
        Some(q.post).filter(|p| *p != P::default())
    }
    fn under_way(&self, task: Task) -> bool {
        self.work.iter().any(|w| w.task == task)
    }
    pub(super) fn studies(&self, k: Discipline) -> bool {
        self.under_way(Task::Study(k))
    }
    /// Whether the boss of this road may be raised: one at a time, and some while after the last has died.
    pub(super) fn open(&self, r: &Rules, step: u32, j: usize) -> bool {
        let q = &self.reigns[j];
        q.id == 0
            && !self.under_way(Task::Brood(j))
            && (q.deaths == 0 || step >= q.fell.saturating_add(r.rites.cooldown * HZ))
    }
    /// What he costs now. Every death makes him dearer.
    pub(super) fn ransom(&self, r: &Rules, j: usize, price: Goods) -> Goods {
        let tax = (1. + self.reigns[j].deaths as f32 * r.rites.rebirth).min(r.rites.max_tax);
        price.map(|n| math::round(n as f32 * tax) as i32)
    }
    #[cfg(test)]
    pub(in crate::waves::colony) fn steer(&mut self, j: usize) {
        (self.route, self.settled) = (j, u32::MAX);
    }
    #[cfg(test)]
    pub(in crate::waves::colony) fn road(&self) -> usize {
        self.route
    }
    #[cfg(test)]
    pub(in crate::waves::colony) fn latest(&self) -> Option<&Work> {
        self.work.last()
    }
    #[cfg(test)]
    pub(in crate::waves::colony) fn guards(&self, j: usize) -> &[u32] {
        &self.reigns[j].guards
    }
    /// Work that ends before its time. Nobody keeps guard at the temple any longer.
    fn call_off(&mut self, ends: impl Fn(&Work) -> bool) {
        let Self { work, reigns, .. } = self;
        work.retain(|w| {
            if ends(w)
                && let Task::Brood(j) = w.task
            {
                reigns[j].guards.clear()
            }
            !ends(w)
        });
    }
    /// A building of the colony has fallen.
    pub(in crate::waves::colony) fn lost(&mut self, b: &Site) {
        self.call_off(|w| w.site == b.id);
        for q in self.reigns.iter_mut().filter(|q| q.home == b.id) {
            q.home = 0
        }
    }
    /// A body of the colony has died.
    pub(crate) fn fell(&mut self, id: u32, step: u32) {
        if let Some(q) = self.reigns.iter_mut().find(|q| q.id == id) {
            *q = Reign { deaths: q.deaths + 1, fell: step, ..Default::default() }
        }
    }
    pub(in crate::waves::colony) fn valid(&self, r: &Rules, s: &State) -> bool {
        self.known.iter().enumerate().all(|(i, k)| !self.known[..i].contains(k))
            && self.route < self.reigns.len()
            && self.settled <= s.step.saturating_add(r.rites.commit * HZ)
            && self.fear.iter().all(|v| (0.0..1e6).contains(v))
            && self.work.iter().enumerate().all(|(i, w)| {
                self.sound(r, s, w) && self.work[..i].iter().all(|q| q.site != w.site && q.task != w.task)
            })
            && self.reigns.iter().zip(&r.rites.branches).all(|(q, b)| q.valid(r, s, b))
    }
    fn sound(&self, r: &Rules, s: &State, w: &Work) -> bool {
        let (at, seconds) = match w.task {
            Task::Study(k) if !self.knows(k) => (r.rites.study(k).lab, r.rites.study(k).seconds),
            Task::Brood(j) if self.reigns.get(j).is_some_and(|q| q.id == 0) => {
                let k = r.rites.branches[j].temple;
                let Some(f) = r.colony.recipe(k) else { return false };
                (k, f.seconds)
            }
            _ => return false,
        };
        w.end <= s.step.saturating_add(seconds * HZ)
            && s.sites.iter().any(|b| b.id == w.site && b.k == at && b.seat == s.acting && b.ready())
    }
}
impl Reign {
    fn valid(&self, r: &Rules, s: &State, road: &Branch) -> bool {
        let boss = r.colony.recipe(road.temple).map(|f| f.product);
        self.deaths <= s.next_id
            && self.fell <= s.step
            && self.out <= s.step
            && s.inside(self.post)
            && self.guards.len() <= r.rites.guard.most.max(r.rites.guard.march.into_iter().max().unwrap_or(0))
            && self.guards.iter().all(|&id| id > 0 && id <= s.next_id)
            && (self.home == 0 || s.sites.iter().any(|b| b.id == self.home && b.seat == s.acting && b.k == road.temple))
            && if self.id == 0 {
                self.out == 0 && self.home == 0
            } else {
                s.units.iter().any(|u| u.id == self.id && u.seat == s.acting && Some(u.k) == boss && u.alive())
            }
    }
}
impl Sim {
    /// Pays for the next work of a building that stands and has nothing else to do.
    fn commission(&self, r: &Rules, c: &mut Colony, w: Work, at: Building, price: Goods) -> Answer {
        let own = |b: &&Site| b.id == w.site && b.k == at && b.seat == self.s.acting && b.ready();
        if !r.colony.expansion || !self.s.sites.iter().any(|b| own(&b)) || c.busy(w.site) {
            return Err("作坊忙碌或已毁");
        }
        if !c.can_pay(price) {
            return Err("储备不足");
        }
        c.pay(price);
        c.expansion.rites.work.push(w);
        Ok(())
    }
    pub(in crate::waves::colony) fn study(&self, r: &Rules, c: &mut Colony, lab: u32, kind: Discipline) -> Answer {
        let d = r.rites.study(kind);
        if c.expansion.rites.knows(kind) || c.expansion.rites.studies(kind) {
            return Err("已经研究过这一项");
        }
        if !self.s.sites.iter().any(|b| b.seat == self.s.acting && b.k == d.need && b.ready()) {
            return Err("需要先完成前置建筑");
        }
        let end = self.s.step + d.seconds * HZ;
        self.commission(r, c, Work { site: lab, task: Task::Study(kind), end }, d.lab, d.price)
    }
    pub(in crate::waves::colony) fn brood(&self, r: &Rules, c: &mut Colony, temple: u32) -> Answer {
        let j = self.s.sites.iter().find(|b| b.id == temple).and_then(|b| r.rites.branch_of(b.k));
        let j = j.ok_or("无效的作坊")?;
        let road = &r.rites.branches[j];
        let f = r.colony.recipe(road.temple).ok_or("无效的作坊")?;
        let q = &c.expansion.rites;
        if !q.knows(road.rite) || !q.open(r, self.s.step, j) {
            return Err("这位首领还不能培育");
        }
        let price = q.ransom(r, j, f.price);
        let end = self.s.step + f.seconds * HZ;
        self.commission(r, c, Work { site: temple, task: Task::Brood(j), end }, road.temple, price)
    }
    pub(in crate::waves::colony) fn rites_step(&mut self, r: &Rules, id: SeatId, c: &mut Colony) {
        let now = self.s.step;
        let last =
            self.s.mode.waves.iter().zip(&self.s.waves).any(|(a, w)| a.seat == id && self.s.last_wave(r, w.number));
        if last {
            // The last assault leaves no time to finish anything. Whoever is ready still comes out.
            c.expansion.rites.call_off(|w| w.end > now)
        }
        for i in (0..c.expansion.rites.work.len()).rev() {
            let w = c.expansion.rites.work[i];
            if w.end > now {
                continue;
            }
            let done = match w.task {
                Task::Study(k) => {
                    c.expansion.rites.known.push(k);
                    true
                }
                Task::Brood(j) => {
                    (now - w.end).is_multiple_of(ticks(r.rites.retry)) && self.deliver_boss(r, id, c, (j, w.site))
                }
            };
            if done {
                c.expansion.rites.work.remove(i);
            }
        }
        self.send_off(r, id, c, last);
    }
}
