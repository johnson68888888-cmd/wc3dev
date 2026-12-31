//! The troops of the wider camp: which works to raise for them, whom to train against the defence that scouts saw, and
//! the doorstep they come out on. The recipes are core:colony.factories, the numbers core:muster.
use super::super::tables::ensure;
use super::sorties::Sortie;
use super::*;

/// Limits of the training and of the errands that trained troops run between the waves.
#[derive(Deserialize)]
#[serde(deny_unknown_fields)]
pub struct Drill {
    /// Seconds until a blocked doorstep is tried again, and how near a body blocks it.
    pub retry: f32,
    pub elbow: f32,
    /// Flesh the parties of the nests leave alone once a discipline is known.
    pub learned: i32,
    /// Times the reserve that training leaves alone beside a temple, and that further works leave alone.
    pub temple: i32,
    pub spread: i32,
    /// Shares of the store: a spare good is spent first, and an overflowing camp fields `extra` more troops.
    pub crisis: f32,
    pub spare: f32,
    pub invest: f32,
    pub expand: f32,
    pub extra: [usize; 5],
    /// Seconds a blow on a building calls troops back, a raid lasts and the next one waits. The most that go.
    pub rally: u32,
    pub raid: u32,
    pub pause: [u32; 5],
    pub party: usize,
}
impl Drill {
    pub fn valid(&self) -> Result<(), String> {
        let shares = [self.crisis, self.spare, self.invest, self.expand].iter().all(|v| (0.0..=1.).contains(v));
        let times = [self.rally, self.raid].iter().chain(&self.pause).all(|t| (1..=3600).contains(t));
        let stock =
            (0..=10000).contains(&self.learned) && [self.temple, self.spread].iter().all(|n| (1..=20).contains(n));
        let doors = (DT..=60.).contains(&self.retry) && (0.0..=2.).contains(&self.elbow);
        let troops = self.extra.iter().all(|n| *n <= 64) && (1..=64).contains(&self.party);
        ensure(shares && times && stock && doors && troops, || "出兵的储备、时间或人数无效".into())
    }
}
/// What the musters remember between steps.
#[derive(Clone, Default, PartialEq, Serialize, Deserialize)]
pub struct Muster {
    pub sortie: Sortie,
}
impl Industry {
    /// What the store holds at most.
    pub(in crate::waves::colony) fn room(&self, s: &State, id: SeatId) -> Goods {
        let depots = s.sites.iter().filter(|b| b.seat == id && b.k == B::DEPOT && b.ready()).count() as i32;
        [0, 1, 2].map(|i| self.cap[i] + self.store[i] * depots)
    }
}
impl Growth<'_> {
    /// The next works for more kinds of troops, once a boss grows, or lives beside a full store.
    pub(in crate::waves::colony) fn muster_site(&self) -> Option<Action> {
        let Self { r, c, .. } = *self;
        let flesh = |times: i32| c.goods[0] >= times * r.colony.reserve;
        let boss = || self.game.s.units.iter().any(|u| self.game.s.boss(r, u));
        if !flesh(r.muster.spread) || !(c.expansion.rites.nursing() || flesh(r.muster.temple) && boss()) {
            return None;
        }
        let escort = c.expansion.rites.branch(r).escort;
        let works = r.colony.factories.iter().map(|f| f.at).filter(|&k| r.workshop(k).is_some());
        std::iter::once(escort)
            .chain(works)
            .filter(|&k| self.count(k) == 0 && self.can(k))
            .find_map(|k| self.homes.iter().find_map(|h| self.lot(h, k)))
    }
}
impl State {
    /// One of the four that temples raise, under the acting seat.
    pub(super) fn boss(&self, r: &Rules, u: &Body) -> bool {
        r.colony.factories.of(u.k).is_some_and(|f| r.rites.branch_of(f.at).is_some())
            && u.seat == self.acting
            && u.alive()
    }
    /// A store that overflows feeds more troops than the camp is meant to have.
    pub(in crate::waves::colony) fn overflows(&self, r: &Rules, c: &Colony) -> bool {
        let (d, room) = (&r.muster, r.colony.room(self, self.acting));
        let [flesh, bone, soul] = [0, 1, 2].map(|i| c.goods[i] as f32 / room[i] as f32);
        flesh >= d.invest && bone >= d.crisis || flesh >= d.spare && (bone >= d.expand || soul >= d.expand)
    }
}
impl Sim {
    /// The works that train next: whichever kind has the fewest alive, and among equals the road's own first. A fallen
    /// soldier is so replaced by his like.
    pub(in crate::waves::colony) fn next_works(&self, r: &Rules) -> Option<u32> {
        let s = &self.s;
        let c = s.seats[s.acting].colony.as_ref()?;
        let d = &r.colony;
        let stands = |k: Building| s.sites.iter().find(|b| b.seat == s.acting && b.k == k && b.ready());
        if c.training > s.step || [B::FLESH, B::BONE].iter().any(|&k| stands(k).is_none()) {
            return None;
        }
        let mut alive = vec![0.; d.factories.len()];
        for u in s.units.iter().filter(|u| u.seat == s.acting && u.alive()) {
            if let Some(n) = d.factories.place(u.k) {
                alive[n] += 1.
            }
        }
        let road = c.expansion.rites.branch(r);
        let idle = alive.iter().all(|n| *n == 0.) && !c.hatch.iter().any(|h| d.trains(h.kind));
        let keep = c.savings(r, r.horde_tier(s.difficulty), stands(road.temple).is_some(), idle);
        let room = d.room(s, s.acting);
        let spare = |n: usize| c.goods[n] as f32 >= r.muster.expand * room[n] as f32;
        let mut best = None;
        let mut fewest = f32::INFINITY;
        for k in [road.escort, road.support, road.opening].into_iter().chain(d.factories.iter().map(|f| f.at)) {
            let Some(f) = r.workshop(k) else { continue };
            if c.goods[0] < keep + f.price[0] || !c.can_pay(f.price) {
                continue;
            }
            let Some(b) = stands(k).filter(|b| !c.busy(b.id)) else { continue };
            // Of kinds that are equally rare the one that eats what overflows comes first.
            let eaten = [1, 2].into_iter().filter(|&n| spare(n)).map(|n| f.price[n] as f32).sum::<f32>();
            let count = alive[d.factories.place(f.product)?] - eaten / (eaten + 1.);
            if count < fewest {
                fewest = count;
                best = Some(b.id)
            }
        }
        best
    }
    /// The doorstep, if whoever is next can take it now. He then waits there for company. Otherwise the works tries
    /// again soon, or gives him up (`true`) when no wave follows: nobody would clear the way any more, and the match
    /// must be able to end.
    pub(in crate::waves::colony) fn let_out(&self, r: &Rules, c: &mut Colony, i: usize, last: bool) -> Result<P, bool> {
        let t = self.s.step;
        let q = self.s.sites.iter().find(|b| b.id == c.hatch[i].door).map(|b| self.doorstep(r, c, b)).ok_or(true)?;
        let open = self.open_ground(q);
        let h = &mut c.hatch[i];
        if open && !self.crowded(r, q) {
            h.batch = if last { t } else { t + ticks(r.colony.troops.wait) };
            return Ok(q);
        }
        h.at = t + ticks(r.muster.retry);
        h.batch = h.at;
        Err(last && !open)
    }
    /// The middle of the side that looks at the enemy. Nobody appears across a cliff or behind the works: with the
    /// step blocked he waits inside.
    pub(in crate::waves::colony) fn doorstep(&self, r: &Rules, c: &Colony, b: &Site) -> P {
        let to = c.objective.unwrap_or_default();
        let (x, z) = (to.0 - b.p.0, to.1 - b.p.1);
        let (w, d) = r.buildings[b.k].dims(b.vertical);
        let step = if x.abs() > z.abs() {
            P((w as f32 * 0.5 + 0.5).copysign(x), 0.)
        } else {
            P(0., (d as f32 * 0.5 + 0.5).copysign(z))
        };
        P::center(b.p.offset(step.0, step.1).cell())
    }
    /// Whether the way out is open, whoever may stand on it.
    pub(in crate::waves::colony) fn open_ground(&self, p: P) -> bool {
        self.s.inside(p) && self.field.free(p) && self.field.dist[p.cell()] != u16::MAX
    }
    /// A sleeper does not count: he would close the works for good.
    fn crowded(&self, r: &Rules, p: P) -> bool {
        let near = math::square(r.muster.elbow);
        self.s.units.iter().any(|u| u.alive() && !u.asleep && u.pos.dist2(p) <= near)
    }
}
impl Colony {
    /// Flesh that training leaves alone, for whatever the camp saves up for.
    fn savings(&self, r: &Rules, tier: usize, temple: bool, idle: bool) -> i32 {
        let d = &r.colony;
        let rites = &self.expansion.rites;
        if idle && !temple {
            d.reserve
        } else if rites.nursing() {
            d.stock[tier]
        } else if temple {
            d.reserve * r.muster.temple
        } else if rites.known.is_empty() {
            d.reserve
        } else {
            d.campaign_reserve[tier]
        }
    }
}
