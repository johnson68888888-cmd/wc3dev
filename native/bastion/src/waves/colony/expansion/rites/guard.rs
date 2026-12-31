//! A boss comes out of his temple, and soldiers of the camp keep him company: they stand by his temple while he grows,
//! gather round him before he leaves, and a few march with him.
use super::learning::Reign;
use super::*;

impl Rules {
    /// The temple that raises a boss of this kind.
    pub(crate) fn temple_of(&self, k: UnitKind) -> Option<Building> {
        self.colony.factories.of(k).map(|f| f.at).filter(|&at| self.rites.branch_of(at).is_some())
    }
    /// A trained soldier of the camp, no boss.
    fn retainer(&self, k: UnitKind) -> bool {
        self.colony.trains(k) && self.temple_of(k).is_none()
    }
}
impl Sim {
    fn clear(&self, p: P) -> bool {
        self.s.inside(p) && self.field.free(p) && self.field.dist[p.cell()] != u16::MAX
    }
    /// The cell before the doorway that faces the enemy, and the way out of it.
    fn doorway(&self, r: &Rules, b: &Site, goal: P) -> (P, P) {
        let (x, z) = (goal.0 - b.p.0, goal.1 - b.p.1);
        let d = &r.buildings[b.k];
        let across = x.abs() > z.abs();
        let way = if across { P(x.signum(), 0.) } else { P(0., z.signum()) };
        let half = if across { d.width } else { d.depth } as f32 * 0.5 + 0.5;
        (P::center(b.p.offset(way.0 * half, way.1 * half).cell()), way)
    }
    /// Where a boss comes to stand: straight out of the doorway as far as the ground is clear. Nowhere behind a shut one.
    fn footing(&self, r: &Rules, b: &Site, goal: P, apron: u32) -> Option<P> {
        let (door, way) = self.doorway(r, b, goal);
        (0..=apron).map(|k| door.offset(way.0 * k as f32, way.1 * k as f32)).take_while(|&p| self.clear(p)).last()
    }
    /// Lets the boss of road `j` out of his temple, or finds the way shut.
    pub(super) fn deliver_boss(&mut self, r: &Rules, id: SeatId, c: &mut Colony, (j, temple): (usize, u32)) -> bool {
        let goal = c.objective.unwrap_or_default();
        let road = &r.rites.branches[j];
        let Some(b) = self.s.sites.iter().find(|b| b.id == temple) else { return true };
        let (home, Some(post)) = (b.p, self.footing(r, b, goal, road.apron)) else { return false };
        if self.s.units.len() >= MAX_BODIES {
            return false;
        }
        for i in 0..self.s.units.len() {
            let mut u = self.s.units[i];
            if u.alive() && !self.s.teams.guided(u.seat) && u.pos.dist2(post) < math::square(r.rites.shove) {
                u.asleep = false;
                let aim = if u.pos.dist2(post) > 1e-4 { post.aim(u.pos) } else { home.aim(post) };
                self.shove(&mut u, aim, r.rites.shove);
                self.s.units[i] = u;
            }
        }
        self.s.spawn(r, id, r.colony.recipe(road.temple).expect("validated temple").product, post, false);
        c.sent += 1;
        let difficulty = self.s.difficulty;
        let u = self.s.units.last_mut().unwrap();
        r.colony.legion.enlist(u, difficulty);
        u.strains = c.research.traits();
        u.yaw = home.aim(post);
        let q = &mut c.expansion.rites.reigns[j];
        *q = Reign { id: u.id, out: self.s.step, home: temple, post, ..std::mem::take(q) };
        true
    }
    /// Bosses that have waited long enough leave with the soldiers about them.
    pub(super) fn send_off(&mut self, r: &Rules, id: SeatId, c: &mut Colony, last: bool) {
        let reigns = &mut c.expansion.rites.reigns;
        if reigns.iter().all(|q| q.out == 0) {
            return;
        }
        let d = &r.rites.guard;
        let now = self.s.step;
        let tier = r.horde_tier(self.s.difficulty);
        let due = |w: &Wave| w.next >= now && w.next - now <= d.rendezvous * HZ;
        let wave = self.s.mode.waves.iter().zip(&self.s.waves).any(|(a, w)| a.seat == id && due(w));
        let wait = if wave || reigns.iter().filter(|q| q.id > 0).count() > 1 { d.parade } else { d.wait[tier] };
        for j in 0..reigns.len() {
            let q = &reigns[j];
            if q.out == 0 || !last && q.home != 0 && now < q.out + wait * HZ {
                continue;
            }
            let at = self.s.units.iter().find(|u| u.id == q.id).map_or(q.post, |u| u.pos);
            let guards = self.s.muster_round(r, id, reigns, j, (at, d.radius, d.march[tier]));
            reigns[j].out = 0;
            reigns[j].guards = guards;
        }
    }
    /// Soldiers near a boss who waits, or else near a temple where one grows, go and stand by.
    pub(super) fn call_guards(&mut self, r: &Rules) {
        let id = self.s.acting;
        let Some(c) = self.s.seats[id].colony.as_ref() else { return };
        let q = &c.expansion.rites;
        let (j, post) = if let Some(j) = q.reigns.iter().position(|q| q.out > 0) {
            (j, q.reigns[j].post)
        } else if let Some((j, temple)) = q.nursing()
            && let Some(b) = self.s.sites.iter().find(|b| b.id == temple)
        {
            // Beside the doorway, not in it.
            let (door, way) = self.doorway(r, b, c.objective.unwrap_or_default());
            let beside = door.offset(way.1.abs(), way.0.abs());
            let Some(post) = self.field.opening_if(beside, |p| self.clear(p)) else { return };
            (j, post)
        } else {
            return;
        };
        let d = &r.rites.guard;
        let most = d.most.min(r.horde_tier(self.s.difficulty) + 1);
        let guards = self.s.muster_round(r, id, &q.reigns, j, (post, d.reach, most));
        let q = &mut self.s.seats[id].colony.as_mut().unwrap().expansion.rites.reigns[j];
        q.post = post;
        q.guards = guards;
    }
    /// The order of a boss who waits or of a guard with nobody to fight: where to walk, or to stand still.
    pub(crate) fn retinue_order(&mut self, r: &Rules, u: &Body) -> Option<Option<P>> {
        r.colony.factories.place(u.k)?;
        let reigns = &self.s.seats[u.seat].colony.as_ref()?.expansion.rites.reigns;
        let q = reigns.iter().find(|q| q.id == u.id && q.out > 0 || q.guards.contains(&u.id))?;
        let marches = q.id > 0 && q.out == 0;
        let (id, post) = (q.id, q.post);
        let p = if marches { self.s.units.get(*self.near.index_of(&id)?).filter(|u| u.id == id)?.pos } else { post };
        if u.id == id || u.pos.dist2(p) < math::square(r.unsealed.host.escort[0]) {
            return Some(None);
        }
        if marches {
            // Out of his sight they take the way of the horde. It is his as well.
            return self.field.straight(u.seat, u.pos, p).then_some(Some(p));
        }
        Some(Some(self.field.walk(u.seat, u.pos, Some(p))))
    }
}
impl State {
    /// The nearest `most` soldiers within `reach` of `p` who are free or already with boss `j`.
    fn muster_round(
        &self,
        r: &Rules,
        id: SeatId,
        reigns: &[Reign],
        j: usize,
        (p, reach, most): (P, f32, usize),
    ) -> Vec<u32> {
        let taken = |id: u32| reigns.iter().enumerate().any(|(i, q)| i != j && q.guards.contains(&id));
        let mut near: Vec<_> = self
            .units
            .iter()
            .filter(|u| u.seat == id && u.alive() && !u.asleep && u.camp == 0 && r.retainer(u.k))
            .map(|u| (u.pos.dist2(p), u.id))
            .filter(|&(d, id)| d <= math::square(reach) && !taken(id))
            .collect();
        near.sort_unstable_by(|a, b| a.0.total_cmp(&b.0).then(a.1.cmp(&b.1)));
        near.truncate(most);
        near.into_iter().map(|q| q.1).collect()
    }
}
