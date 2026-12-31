//! Walls, gates and guns round the nests, and the works that salvage, spread the rot, command and move troops. The
//! numbers of the guns are in the rows of their buildings, all others in the row core:outworks.
use super::*;
mod battery;
mod court;
mod defs;
mod line;
mod marshal;
mod rampart;
pub use defs::*;

/// What the outworks remember between steps.
#[derive(Clone, Default, PartialEq, Serialize, Deserialize)]
#[serde(default)]
pub(in crate::waves::colony) struct Outworks {
    line: Option<line::Line>,
    /// The step of the next look at the walls. Zero until a court was looked for.
    look: u32,
    /// From when on a breach is filled. Zero while there is none.
    mend: u32,
    /// From when on the portal opens again.
    portal: u32,
    /// The yard that was fed last, and until when it shows.
    fed: Option<(u32, u32)>,
}
impl Outworks {
    pub fn valid(&self, s: &State) -> bool {
        let turn = |n: u32| n < 100_000_000;
        [self.look, self.mend, self.portal].into_iter().all(turn)
            && self.fed.is_none_or(|(id, t)| id <= s.next_id && turn(t))
            && self.line.is_none_or(|l| {
                let court = l.court.is_none_or(|c| s.inside(c.p) && c.nest <= s.next_id && c.paid <= l.sides());
                court && s.inside(l.p) && l.out.abs() == 1 && (1..=24).contains(&l.wing)
            })
    }
    /// The ground of the wall and what lies before its gate belong to it.
    pub fn claims(&self, r: &Rules, k: Building, p: P) -> bool {
        self.line.is_some_and(|l| l.claims(p, r.buildings[k].dims(false), &r.outworks.wall))
    }
    pub fn feeds(&self, site: u32) -> bool {
        self.fed.is_some_and(|f| f.0 == site)
    }
}
impl Growth<'_> {
    /// The next of the outworks to raise: while a boss is bred, or while one is out and the stores are full.
    pub(super) fn outworks_site(&self) -> Option<Action> {
        let Self { r, c, game, .. } = *self;
        let flesh = c.goods[0];
        let calm = c.expansion.rites.nursing() || flesh > r.colony.reserve * 4 && game.led(r);
        if !calm || flesh < r.colony.reserve * 2 {
            return None;
        }
        let lacking = r.outworks.extras.iter().filter(|&&k| self.count(k) == 0 && self.can(k));
        lacking.into_iter().find_map(|&k| self.yards(k).into_iter().find_map(|h| self.lot(h, k)))
    }
    /// The middles that a building may stand round, the best first: a salvage yard belongs to a pit, a portal to the
    /// foremost nest. The heart of the rot is as good as a nest for all else.
    fn yards(&self, k: Building) -> Vec<&Site> {
        let mut v = self.homes.clone();
        match k {
            B::SALVAGE => v.sort_by_key(|h| self.near(h, B::PIT) == 0),
            B::PORTAL => {
                v.sort_by(|a, b| a.p.dist2(self.goal).total_cmp(&b.p.dist2(self.goal)));
                v.sort_by_key(|h| h.k == B::HIVE)
            }
            _ => {
                let seat = self.game.s.acting;
                v.extend(self.game.s.sites.iter().filter(|b| b.seat == seat && b.ready() && b.k == B::HEART))
            }
        }
        v
    }
}
impl Sim {
    fn outworks(&mut self) -> &mut Outworks {
        let id = self.s.acting;
        &mut self.s.seats[id].colony.as_mut().expect("a thinking colony").expansion.outworks
    }
    pub(super) fn outworks_step(&mut self, r: &Rules, id: SeatId, c: &mut Colony) {
        let o = &mut c.expansion.outworks;
        if o.fed.is_some_and(|f| f.1 <= self.s.step) {
            o.fed = None
        }
        if o.line.is_some_and(|l| !self.court_stands(&l)) {
            (o.line, o.look, o.mend) = (None, 0, 0)
        }
        let i = self.s.mode.waves.iter().position(|w| w.seat == id);
        if o.look == 0 && !i.is_some_and(|i| self.s.last_wave(r, self.s.waves[i].number)) {
            self.as_seat(id, |g| g.reserve_court(r, c))
        }
    }
    pub(super) fn outworks_orders(&mut self, r: &Rules, _i: usize) {
        self.fortify(r);
        self.raise_marshal(r);
    }
    /// The bones of what a pit has eaten, if a yard is near.
    pub(in crate::waves::colony) fn salvage(&self, r: &Rules, id: SeatId, c: &mut Colony, p: P) {
        if !r.colony.expansion {
            return;
        }
        let reach = math::square(r.outworks.salvage);
        let yard = |b: &&Site| b.seat == id && b.k == B::SALVAGE && b.ready() && b.p.dist2(p) <= reach;
        let Some(yard) = self.s.sites.iter().find(yard) else { return };
        if c.goods[1] < r.colony.room(&self.s, id)[1] {
            c.goods[1] += 1;
            c.expansion.outworks.fed = Some((yard.id, self.s.step + HZ / 2))
        }
    }
    /// A party that a new nest would send comes out of the portal instead, nearer to the foe. The hive keeps its own.
    pub(in crate::waves::colony) fn detour<'a>(&'a self, r: &Rules, c: &Colony, doors: &mut [(&'a Site, bool)]) {
        if !r.colony.expansion || c.expansion.outworks.portal > self.s.step || doors.len() < 2 {
            return;
        }
        let open = |b: &&Site| {
            let way = c.objective.map_or(0., |p| b.p.aim(p));
            let door = b.p.along(way, r.buildings[b.k].width as f32 * 0.5 + r.colony.door);
            self.field.free(door) && self.field.dist[door.cell()] != u16::MAX
        };
        let own = self.s.sites.iter().filter(|b| b.seat == self.s.acting && b.k == B::PORTAL && b.ready());
        if let Some(b) = own.into_iter().find(open)
            && let Some(door) = doors.iter_mut().find(|d| d.0.k == B::NEST)
        {
            *door = (b, false)
        }
    }
    /// The portal closes for a while once somebody was sent through it.
    pub(in crate::waves::colony) fn close_portal(&self, r: &Rules, c: &mut Colony, before: usize) {
        let portal = |id| self.s.sites.iter().any(|b| b.id == id && b.k == B::PORTAL);
        if r.colony.expansion && c.hatch[before..].iter().any(|h| portal(h.door)) {
            c.expansion.outworks.portal = self.s.step + r.outworks.portal * HZ
        }
    }
}
#[cfg(test)]
mod tests;
