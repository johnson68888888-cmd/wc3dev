//! A side of the wall is paid for and laid in one go, or not at all. The horde looks after it every few seconds: a
//! breach first stays open for a while, then it is filled, then the next side goes up and the guns behind it.
use super::line::*;
use super::*;

impl Sim {
    /// Pieces of a side that do not stand.
    fn missing(&self, r: &Rules, line: &Line, side: u8) -> Vec<Piece> {
        let mut v = line.pieces(side, &r.outworks.wall, &self.field);
        let stands = |o: &Piece| {
            let id = self.field.cells[o.p.cell()];
            id != 0 && self.s.sites.iter().any(|b| b.id == id && b.seat == self.s.acting && b.k == o.k && b.hp > 0.)
        };
        v.retain(|o| !stands(o));
        v
    }
    /// What a side still costs, if it can be laid now.
    fn wall_order(&self, r: &Rules, c: &Colony, side: u8) -> Result<(Vec<Piece>, Goods), &'static str> {
        let line = c.expansion.outworks.line.filter(|l| side < l.sides()).ok_or("没有规划城墙")?;
        let todo = self.missing(r, &line, side);
        if todo.is_empty() {
            return Err("这一段城墙已经完好");
        }
        let mut price = [0; 3];
        for o in &todo {
            let plot = r.colony.plot(o.k).ok_or("无效的建筑")?;
            price.iter_mut().zip(plot.goods).for_each(|(sum, n)| *sum += n);
        }
        let keep =
            r.colony.stock[r.horde_tier(self.s.difficulty)] + if side == YARD { r.outworks.wall.reserve } else { 0 };
        if !c.can_pay(price) || c.goods[0] < price[0] + keep {
            return Err("储备不足");
        }
        if !todo.iter().all(|o| c.unlocked(r, &self.s, o.k)) {
            return Err("需要先完成前置建筑");
        }
        if !todo.iter().all(|o| c.on_soil(o.p) && self.founds(r, o)) || !line.keeps_ways(r, &self.field) {
            return Err("无法建造");
        }
        Ok((todo, price))
    }
    /// Whoever is within `gap` metres of a piece.
    fn on_piece(r: &Rules, o: &Piece, u: &Body, gap: f32) -> bool {
        let (w, d) = r.buildings[o.k].dims(o.vertical);
        let (x, z) = (w as f32 * 0.5 + gap, d as f32 * 0.5 + gap);
        u.alive() && (u.pos.0 - o.p.0).abs() < x && (u.pos.1 - o.p.1).abs() < z
    }
    pub(in crate::waves::colony) fn raise_wall(&mut self, r: &Rules, c: &mut Colony, side: u8) -> Answer {
        let (todo, price) = self.wall_order(r, c, side)?;
        if self.s.units.iter().any(|u| todo.iter().any(|o| Self::on_piece(r, o, u, 0.))) {
            return Err("墙线上有人");
        }
        c.pay(price);
        let seat = self.s.acting;
        for o in todo {
            self.erect_den(r, seat, o.k, o.p, false, c);
            self.s.sites.last_mut().unwrap().vertical = o.vertical;
        }
        Ok(())
    }
    /// The dead leave the ground of the wall, away from the court. Soldiers near it keep it from going up.
    fn clear_line(&mut self, r: &Rules, line: &Line, todo: &[Piece]) -> bool {
        let near = |u: &Body, gap| todo.iter().find(|o| Self::on_piece(r, o, u, gap)).copied();
        if self.s.units.iter().any(|u| self.s.teams.guided(u.seat) && near(u, 1.).is_some()) {
            return false;
        }
        for i in 0..self.s.units.len() {
            let u = self.s.units[i];
            let Some(o) = near(&u, 0.3).filter(|_| u.seat == self.s.acting) else { continue };
            let (x, z) = line.court.map_or(if line.vertical { (1., 0.) } else { (0., 1.) }, |c| {
                let (x, z) = (o.p.0 - c.p.0, o.p.1 - c.p.1);
                if x.abs() >= z.abs() { (x.signum(), 0.) } else { (0., z.signum()) }
            });
            let step = r.outworks.wall.aside;
            let clear =
                |q: &P| self.field.free(*q) && !todo.iter().any(|o| Self::on_piece(r, o, &Body { pos: *q, ..u }, 0.));
            let ways = [1., -1.].map(|s| u.pos.offset(x * step * s, z * step * s));
            if let Some(q) = ways.into_iter().find(clear) {
                self.s.units[i].pos = q
            }
        }
        true
    }
    fn lay(&mut self, r: &Rules, side: u8) -> bool {
        let Some(c) = self.s.seats[self.s.acting].colony.as_ref() else { return false };
        let Some(line) = c.expansion.outworks.line else { return false };
        let Ok((todo, _)) = self.wall_order(r, c, side) else { return false };
        self.clear_line(r, &line, &todo) && self.direct_horde(r, self.s.acting, Action::Wall { side }).is_ok()
    }
    /// Marks out a court before anything else is built, so that the works leave room for it.
    pub(super) fn reserve_court(&self, r: &Rules, c: &mut Colony) {
        let id = self.s.acting;
        let mut homes: Vec<_> = self.s.sites.iter().filter(|b| b.seat == id && nest(b.k) && b.ready()).collect();
        homes.sort_by_key(|b| b.k != B::HIVE);
        let line = homes.into_iter().find_map(|b| self.choose_court(r, c, b));
        let o = &mut c.expansion.outworks;
        o.line = line;
        o.look = self.s.step + r.outworks.wall.retry * HZ;
    }
    /// The court goes with its nest.
    pub(super) fn court_stands(&self, line: &Line) -> bool {
        line.court.is_none_or(|c| self.s.sites.iter().any(|b| b.id == c.nest && b.hp > 0.))
    }
    pub(super) fn fortify(&mut self, r: &Rules) {
        let (id, now) = (self.s.acting, self.s.step);
        let Some(c) = self.s.seats[id].colony.as_ref() else { return };
        let o = &c.expansion.outworks;
        let labs =
            |k| r.rites.disciplines.iter().any(|d| d.lab == k && r.rites.branches.iter().any(|b| b.base == d.kind));
        let learns = || self.s.sites.iter().any(|b| b.seat == id && b.hp > 0. && labs(b.k));
        if now < o.look || c.expansion.rites.known.is_empty() && !learns() {
            return;
        }
        let line = o.line;
        if line.is_none() && !c.expansion.rites.nursing() && !self.led(r) {
            return;
        }
        self.outworks().look = now + r.outworks.wall.retry * HZ;
        match line {
            Some(line) => self.tend_wall(r, &line),
            None => self.found_front(r),
        }
    }
    fn found_front(&mut self, r: &Rules) {
        let id = self.s.acting;
        let turn = (self.s.step / (r.outworks.wall.retry * HZ)) as usize;
        let homes: Vec<_> = self.s.sites.iter().filter(|b| b.seat == id && nest(b.k) && b.ready()).collect();
        let Some(home) = homes.get(turn % homes.len().max(1)) else { return };
        let Some(c) = self.s.seats[id].colony.as_ref() else { return };
        self.outworks().line = self.choose_front(r, c, home, turn);
        if !self.lay(r, 0) {
            self.outworks().line = None;
            self.defend(r, None)
        }
    }
    fn tend_wall(&mut self, r: &Rules, line: &Line) {
        let now = self.s.step;
        let paid = line.paid();
        if let Some(side) = (0..paid).find(|&k| !self.missing(r, line, k).is_empty()) {
            let mend = self.outworks().mend;
            if mend == 0 {
                self.outworks().mend = now + r.outworks.wall.rebuild * HZ
            } else if now >= mend && self.lay(r, side) {
                self.outworks().mend = 0
            }
            return;
        }
        self.outworks().mend = 0;
        if paid < line.sides() {
            let done = self.missing(r, line, paid).is_empty() || self.lay(r, paid);
            if done && let Some(court) = self.outworks().line.as_mut().and_then(|l| l.court.as_mut()) {
                court.paid += 1
            }
            if paid == 0 {
                if !done {
                    self.move_court(r, line)
                }
                return;
            }
        }
        self.defend(r, Some(line))
    }
    /// A court that a rich colony still cannot begin is given up for one round another nest.
    fn move_court(&mut self, r: &Rules, line: &Line) {
        let id = self.s.acting;
        let Some(c) = self.s.seats[id].colony.as_ref() else { return };
        if c.expansion.rites.known.len() < 2 || c.goods[0] < r.colony.reserve * 2 {
            return;
        }
        let old = line.court.map(|c| c.nest);
        let mut homes =
            self.s.sites.iter().filter(|b| b.seat == id && b.k == B::NEST && b.ready() && Some(b.id) != old);
        self.outworks().line = homes.find_map(|b| self.choose_court(r, c, b));
    }
}
