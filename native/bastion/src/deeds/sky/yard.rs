//! The power grid of a side: one for all its machines, no wires. Every step it counts what the plants and the shrine
//! give and lets as many machines run as that feeds. Then what they do with it: mend, shock, drive, shelter.
use super::*;

#[derive(Clone, Deserialize, Serialize)]
pub struct Plant {
    pub site: u32,
    pub id: Mech,
    pub seat: SeatId,
    pub p: P,
    /// Switched off by its master.
    pub off: bool,
    /// It has its current.
    pub run: bool,
    /// A running overloader drives it past its pace.
    pub over: bool,
    /// Until a machine that was cut off may start again.
    wait: f32,
    /// Overloader: what is left of the rush, and until the next may begin.
    pub rush: f32,
    pub cool: f32,
    /// Shield: what it can still take, how long nothing has struck it, until a broken one is back, how far it is up.
    pub left: f32,
    calm: f32,
    pub gone: f32,
    pub rose: f32,
    /// What reaches its works, 0..1.9 as they wind up and run down, and the seconds their loop has run.
    pub power: f32,
    pub t: f32,
    /// It has nothing to do: its loop waits.
    pub idle: bool,
    pub gun: Option<Gun>,
}
impl Plant {
    fn new(b: &Site, id: Mech, bears: f32, front: f32) -> Self {
        Self {
            site: b.id,
            id,
            seat: b.seat,
            p: b.p,
            off: false,
            run: false,
            over: false,
            wait: 0.,
            rush: 0.,
            cool: 0.,
            left: bears,
            calm: 0.,
            gone: 0.,
            rose: 0.,
            power: 0.,
            t: 0.,
            idle: false,
            gun: id.gun().then(|| Gun::new(front, b.p)),
        }
    }
    fn closed(&self) -> bool {
        self.id == P06 && self.run && self.gone <= 0. && self.rose > 0.9
    }
    pub fn shut(&self) -> bool {
        self.closed()
    }
}
/// The account of one side: what its plants give, what is asked for, and how many were cut off.
#[derive(Clone, Copy, Default, Serialize)]
pub struct Grid {
    pub made: i32,
    pub asked: i32,
    pub cut: i32,
}
impl State {
    pub fn grid(&self, r: &Rules, seat: SeatId) -> Grid {
        let y = &r.sky.yard;
        let mut out = Grid { made: if self.landmark(r, seat, "sky-shrine") { y.shrine } else { 0 }, ..Grid::default() };
        for w in self.war_of_forge.plants.iter().filter(|w| w.seat == seat) {
            let power = y.plan(w.id).power;
            if power > 0 {
                out.made += power
            } else if !w.off {
                out.asked -= power;
                out.cut += i32::from(!w.run)
            }
        }
        out
    }
    pub fn plant(&self, site: u32) -> Option<&Plant> {
        self.war_of_forge.plants.iter().find(|w| w.site == site)
    }
    /// What the panel of a machine tells.
    pub fn plant_note(&self, r: &Rules, site: u32) -> Option<serde_json::Value> {
        let w = self.plant(site)?;
        let ward = &r.sky.yard.ward;
        Some(
            serde_json::json!({"power": r.sky.yard.plan(w.id).power, "off": w.off, "run": w.run, "over": w.over || w.rush > 0.,
            "rush": w.rush, "cool": w.cool, "gone": w.gone, "left": w.left, "bears": ward.bears, "gun": w.id.gun(), "ward": w.id == P06, "driver": w.id == P04}),
        )
    }
    /// The two pylons of every line of current on one side.
    pub fn fences(&self, r: &Rules) -> Vec<(P, P)> {
        let on = |w: &&Plant| w.id == P05 && w.run;
        let posts: Vec<&Plant> = self.war_of_forge.plants.iter().filter(on).collect();
        let mut out = vec![];
        for (k, a) in posts.iter().enumerate() {
            for b in &posts[k + 1..] {
                if a.seat == b.seat && a.p.dist2(b.p) <= math::square(r.sky.yard.shock.line) {
                    out.push((a.p, b.p))
                }
            }
        }
        out
    }
}
impl Sim {
    /// New machines join, the fallen leave.
    fn muster_works(&mut self, r: &Rules) {
        let y = &r.sky.yard;
        let stands = |b: &Site| b.ready() && b.hp > 0.;
        let sites = &self.s.sites;
        self.s.war_of_forge.plants.retain(|w| sites.iter().any(|b| b.id == w.site && stands(b)));
        let mut fresh = vec![];
        for b in sites.iter().filter(|b| stands(b)) {
            if let Some(w) = y.work(b.k)
                && self.s.plant(b.id).is_none()
            {
                // It wakes looking outward.
                let keep = self.s.keep_of(b.seat);
                let front = if self.s.trial { 0. } else { keep.aim(b.p) };
                fresh.push(Plant::new(b, w.id, y.ward.bears, front))
            }
        }
        if !fresh.is_empty() {
            let all = &mut self.s.war_of_forge.plants;
            all.append(&mut fresh);
            all.sort_by_key(|w| (w.id.place(), w.site))
        }
    }
    /// The first in line get their current until the grid has no more to give.
    fn share(&mut self, r: &Rules) {
        let y = &r.sky.yard;
        let mut seats: Vec<SeatId> = self.s.war_of_forge.plants.iter().map(|w| w.seat).collect();
        seats.sort();
        seats.dedup();
        for seat in seats {
            // The laboratory has all the current it needs.
            let made = if self.s.trial { i32::MAX } else { self.s.grid(r, seat).made };
            let (mut used, mut short) = (0, false);
            for w in self.s.war_of_forge.plants.iter_mut().filter(|w| w.seat == seat) {
                let power = y.plan(w.id).power;
                w.wait = (w.wait - DT).max(0.);
                if w.off {
                    w.run = false;
                    continue;
                }
                if power > 0 {
                    w.run = true;
                    continue;
                }
                used -= power;
                short |= used > made;
                if short && w.run {
                    w.wait = y.cut
                }
                w.run = !short && w.wait <= 0.
            }
        }
    }
    pub(super) fn step_yard(&mut self, r: &Rules) {
        let any = |b: &Site| r.sky.yard.work(b.k).is_some();
        if self.s.war_of_forge.plants.is_empty() && !self.s.sites.iter().any(any) {
            return;
        }
        self.muster_works(r);
        self.share(r);
        let mut all = std::mem::take(&mut self.s.war_of_forge.plants);
        self.drive(r, &mut all);
        self.mend_works(r, &mut all);
        for w in all.iter_mut().filter(|w| w.id == P06) {
            self.shelter_yard(r, w)
        }
        for w in &mut all {
            let goal = if !w.run {
                0.
            } else if w.over || w.rush > 0. {
                1.9
            } else {
                1.
            };
            w.power += (goal - w.power) * (DT * 1.6);
            if w.power < 0.01 {
                w.power = 0.
            }
            if !w.idle {
                w.t += DT * w.power
            }
            let (run, over) = (w.run, w.over);
            if let Some(mut gun) = w.gun.take() {
                self.as_seat(w.seat, |g| g.run_gun(r, w, &mut gun, run, over));
                w.gun = Some(gun)
            }
        }
        self.s.war_of_forge.plants = all;
        if self.s.step.is_multiple_of(ticks(r.sky.yard.shock.tick)) {
            self.shock(r)
        }
    }
    fn drive(&mut self, r: &Rules, all: &mut [Plant]) {
        let o = &r.sky.yard.overload;
        for w in all.iter_mut() {
            w.cool = (w.cool - DT).max(0.);
            w.rush = (w.rush - DT).max(0.);
            // In the laboratory it shows what it does without being asked.
            if self.s.trial && w.id == P04 && w.rush <= 0. && w.t > 4. {
                w.rush = o.lasts * 0.6;
                w.t = 0.
            }
        }
        let hot: Vec<(SeatId, P)> =
            all.iter().filter(|w| w.id == P04 && w.run && w.rush > 0.).map(|w| (w.seat, w.p)).collect();
        for w in all.iter_mut().filter(|w| w.id.gun()) {
            w.over = hot.iter().any(|(s, p)| *s == w.seat && p.dist2(w.p) <= o.r * o.r)
        }
    }
    /// One station looks after each machine, however many reach it.
    fn mend_works(&mut self, r: &Rules, all: &mut [Plant]) {
        let m = &r.sky.yard.mender;
        let posts: Vec<(SeatId, P)> = all.iter().filter(|w| w.id == P03 && w.run).map(|w| (w.seat, w.p)).collect();
        let now = self.s.step;
        let slowed = |hit: u32| hit > 0 && now - hit < ticks(r.build.repair_hit_t);
        let share = |hit: u32| m.heal * DT * if slowed(hit) { m.hurt } else { 1. };
        let mut busy = vec![false; posts.len()];
        let mut reached = |seat: SeatId, p: P| {
            let mut any = false;
            for (k, q) in posts.iter().enumerate() {
                if q.0 == seat && q.1.dist2(p) <= m.r * m.r {
                    busy[k] = true;
                    any = true
                }
            }
            any
        };
        if !posts.is_empty() {
            for i in 0..self.s.sites.len() {
                let b = &self.s.sites[i];
                if b.hp <= 0. || !b.ready() || r.sky.yard.work(b.k).is_none() {
                    continue;
                }
                let full = b.max_hp(r, &self.s.seats[b.seat].tech);
                if b.hp < full && reached(b.seat, b.p) {
                    let b = &mut self.s.sites[i];
                    b.hp = (b.hp + full * share(b.hit)).min(full)
                }
            }
            for u in self.s.units.iter_mut() {
                if u.alive() && u.hp < u.max && r.sky.yard.mends.contains(&u.k) && reached(u.seat, u.pos) {
                    u.hp = (u.hp + u.max * share(u.hit)).min(u.max)
                }
            }
        }
        let mut k = 0;
        for w in all.iter_mut().filter(|w| w.id == P03) {
            if w.run {
                w.idle = !busy[k] && !self.s.trial;
                k += 1
            }
        }
    }
    /// Who draws no blood of their own strikes with the hand of a machine of the same kind of blow.
    pub(super) fn machine_hand(&self, r: &Rules, seat: SeatId, attack: DamageKind) -> Who {
        let own = r.sky.machines.iter().find(|m| r.units[m.unit].attack == attack);
        Who { id: 0, k: own.unwrap_or(&r.sky.machines[0]).unit, seat }
    }
    /// Whoever comes near a pylon or crosses the line between two is shocked and slowed, nobody twice in one beat.
    fn shock(&mut self, r: &Rules) {
        let d = &r.sky.yard.shock;
        const TOP: f32 = 4.4;
        const SPARKS: usize = 8;
        let on = |w: &&Plant| w.id == P05 && w.run;
        let posts: Vec<(SeatId, P)> = self.s.war_of_forge.plants.iter().filter(on).map(|w| (w.seat, w.p)).collect();
        let mut struck: Vec<(Foe, P, SeatId)> = vec![];
        let mut take = |all: Vec<Foe>, from: P, seat: SeatId| {
            for q in all {
                if !struck.iter().any(|s| s.0.id == q.id) {
                    struck.push((q, from, seat))
                }
            }
        };
        for &(seat, p) in &posts {
            take(self.foes_near(r, seat, p, d.r), p, seat)
        }
        for (a, b) in self.s.fences(r) {
            let Some(&(seat, _)) = posts.iter().find(|w| w.1 == a) else { continue };
            let long = math::sqrt(a.dist2(b));
            let (s, c) = math::sin_cos(a.aim(b));
            let mut all = self.foes_near(r, seat, a.along(a.aim(b), long / 2.), long / 2.);
            all.retain(|q| {
                let (x, z) = (q.p.0 - a.0, q.p.1 - a.1);
                let u = x * s + z * c;
                u >= 0. && u <= long && (x * c - z * s).abs() <= d.wide + q.r
            });
            take(all, a, seat)
        }
        for (k, (q, from, seat)) in struck.into_iter().enumerate() {
            if k < SPARKS {
                let y = r.units[self.s.units[q.i].k].height * 0.5;
                self.omen(r, Omen::Shock, q.p, y, 0., 1., &[from.0, TOP, from.1, q.p.0, y, q.p.1])
            }
            if !self.firm(r, q.i) {
                self.s.units[q.i].condition.shocked = self.s.step + ticks(d.slowed)
            }
            let by = self.machine_hand(r, seat, DamageKind::MAGIC);
            self.harm(r, by, q.i, d.dmg)
        }
    }
    /// What it stopped since the last step comes off its strength. The first that covers somebody takes the blow alone.
    fn shelter_yard(&mut self, r: &Rules, w: &mut Plant) {
        let d = &r.sky.yard.ward;
        w.calm += DT;
        if w.gone > 0. {
            w.rose = 0.;
            if w.run {
                w.gone -= DT * if self.s.trial { 6. } else { 1. }
            }
            if w.gone <= 0. {
                (w.left, w.gone) = (d.bears, 0.)
            }
            return;
        }
        w.rose = (w.rose + if w.run { DT } else { -DT } / d.close).clamp(0., 1.);
        if !w.closed() {
            return;
        }
        if w.calm >= d.calm {
            w.left = (w.left + d.bears * d.mend * DT).min(d.bears)
        }
        let now = self.s.step;
        let mut dents = vec![];
        self.near.visit(w.p, d.r, |j| {
            let u = &mut self.s.units[j];
            if u.alive() && self.s.teams.friendly(w.seat, u.seat) && u.pos.dist2(w.p) <= d.r * d.r {
                let held = std::mem::take(&mut u.condition.screened);
                if held > 0. {
                    dents.push((u.pos, held))
                }
                u.condition.screen = now + 2
            }
            true
        });
        for b in &mut self.s.sites {
            if b.hp > 0. && self.s.teams.friendly(w.seat, b.seat) && b.p.dist2(w.p) <= d.r * d.r {
                let held = std::mem::take(&mut b.screened);
                if held > 0. {
                    dents.push((b.p, held))
                }
                b.screen = now + 2
            }
        }
        for (p, held) in dents {
            if w.calm > 0.12 {
                self.omen(r, Omen::Dent, p, 1., 0., 1., &[w.p.0, 0., w.p.1])
            }
            w.left -= held;
            w.calm = 0.;
            if w.left <= 0. {
                w.left = 0.;
                w.gone = d.down;
                self.omen(r, Omen::Burst, p, 2., 0., d.r, &[w.p.0, 0., w.p.1]);
                break;
            }
        }
        if w.gone > 0. {
            self.unscreen(w.p, d.r)
        }
    }
    /// A broken shield covers nobody from this moment on.
    fn unscreen(&mut self, p: P, reach: f32) {
        self.near.visit(p, reach, |j| {
            self.s.units[j].condition.screen = 0;
            true
        });
        for b in self.s.sites.iter_mut().filter(|b| b.p.dist2(p) <= reach * reach) {
            b.screen = 0
        }
    }
    /// In the laboratory nobody shoots at a shield, so the room does.
    pub(crate) fn try_shield(&mut self, r: &Rules, site: u32) {
        let d = &r.sky.yard.ward;
        let turn = (self.s.step % 97) as f32 * 2.4;
        let Some(w) = self.s.war_of_forge.plants.iter_mut().find(|w| w.site == site && w.closed()) else { return };
        w.left = (w.left - d.bears / 26.).max(0.);
        w.calm = 0.;
        let p = w.p;
        let at = p.along(turn, d.r * 0.8);
        let broken = w.left <= 0.;
        if broken {
            w.gone = d.down
        }
        let sign = if broken { Omen::Burst } else { Omen::Dent };
        self.omen(r, sign, at, 1., 0., if broken { d.r } else { 1. }, &[p.0, 0., p.1])
    }
    pub(crate) fn switch(&mut self, site: u32, on: bool) -> Result<(), &'static str> {
        let seat = self.s.acting;
        let w = self.s.war_of_forge.plants.iter_mut().find(|w| w.site == site && w.seat == seat);
        let w = w.filter(|w| !matches!(w.id, P01 | P02)).ok_or("这座建筑没有电源开关")?;
        w.off = !on;
        Ok(())
    }
    pub(crate) fn overdrive(&mut self, r: &Rules, site: u32) -> Result<(), &'static str> {
        let (seat, o) = (self.s.acting, &r.sky.yard.overload);
        let w = self.s.war_of_forge.plants.iter_mut().find(|w| w.site == site && w.seat == seat && w.id == P04);
        let w = w.ok_or("请先选择超载装置")?;
        if !w.run {
            return Err("没有电力");
        }
        if w.cool > 0. {
            return Err("超载装置正在冷却");
        }
        (w.rush, w.cool) = (o.lasts, o.wait);
        Ok(())
    }
}
