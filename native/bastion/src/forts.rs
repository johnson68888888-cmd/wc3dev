//! Buildings use an oriented footprint. Converting a gate consumes three intact contiguous stone sections.
use crate::math;
use crate::{game::Sim, model::*, research::*, space::footprint};

impl Site {
    pub fn spec<'a>(&self, r: &'a Rules, tech: &Knowledge) -> &'a Spec {
        if self.deep && self.k == FROST { &r.designs[FROST][0] } else { tech.design(r, self.k) }
    }
    pub fn max_hp(&self, r: &Rules, tech: &Knowledge) -> f32 {
        math::round(self.spec(r, tech).hp * tech.boost.wall)
    }
    pub fn frost_ready(&mut self, r: &Rules, tech: &Knowledge, step: u32) -> bool {
        if self.k != FROST || self.winter == 0 || self.winter > step {
            return false;
        }
        let ratio = self.hp / self.max_hp(r, tech);
        self.deep = true;
        self.winter = 0;
        self.hp = ratio * self.max_hp(r, tech);
        true
    }
    pub fn time(&self, d: &Spec, r: &Rules) -> u32 {
        if self.duration != 0 { self.duration } else { r.preset.build_ticks(d.seconds) }
    }
}
impl Sim {
    pub fn placement(&self, r: &Rules, k: Building, p: P, vertical: bool) -> Answer {
        crate::probe::Placement::test_site(self, r, k, p, vertical)
    }
    fn erect(&mut self, r: &Rules, k: Building, p: P, vertical: bool) -> Result<u32, &'static str> {
        self.placement(r, k, p, vertical)?;
        let d = &r.buildings[k];
        self.s.seats[self.s.acting].gold -= d.gold;
        self.s.seats[self.s.acting].wood -= d.wood;
        let id = self.s.next();
        let trees = if k == MILL { self.claims(p, r) } else { Vec::new() };
        self.s.sites.push(Site {
            seat: self.s.acting,
            id,
            k,
            p,
            left: r.preset.build_ticks(d.seconds),
            hp: self.s.seats[self.s.acting].tech.max_hp(r, k) * r.build.site_hp,
            vertical,
            trees,
            ..Site::default()
        });
        self.field.revision += 1;
        for c in footprint(p, d.dims(vertical)) {
            self.field.cells[c] = id
        }
        Ok(id)
    }
    fn placed(&mut self, r: &Rules, from: Option<usize>) {
        if self.changed || !from.is_some_and(|i| self.field.extend_towns(&self.s, r, i)) {
            self.field.rebuild(&self.s, r);
        }
        self.s.emit(Event::Placed);
    }
    pub fn build(&mut self, r: &Rules, k: Building, p: P, vertical: bool) -> Answer {
        let from = self.s.sites.len();
        self.erect(r, k, p, vertical)?;
        self.placed(r, Some(from));
        Ok(())
    }
    pub fn rampart(&mut self, r: &Rules, k: Building, p: P, q: P) -> Answer {
        if !matches!(k, WOOD | STONE) || !self.s.inside(q) || !self.s.inside(p) {
            return Err("请选择墙体");
        }
        let (a, b) = (q.0 - p.0, q.1 - p.1);
        let vertical = b.abs() > a.abs();
        let dist = if vertical { b } else { a };
        let from = self.s.sites.len();
        let mut last = 0;
        for j in 0..=math::round(dist.abs()) as i32 {
            let delta = j as f32 * math::sign(dist);
            let pos = if vertical { p.offset(0., delta) } else { p.offset(delta, 0.) };
            match self.erect(r, k, pos, vertical) {
                Ok(id) => last = id,
                Err(msg) if last == 0 => return Err(msg),
                Err(_) => break,
            }
        }
        self.placed(r, Some(from));
        Ok(())
    }
    pub fn upgrade(&mut self, r: &Rules, site: u32) -> Answer {
        let i = self.site_index(site).ok_or("请先选择建筑")?;
        let b = &self.s.sites[i];
        if !b.ready() {
            return Err("建筑尚未完成");
        }
        if let Some(key) = Knowledge::project(b.k) {
            return self.research(r, key, None, Some(b.id));
        }
        match b.k {
            WOOD => self.stone(r, i),
            STONE => self.gate(r, i),
            FROST => {
                if b.winter > self.s.step {
                    return Err("正在升级凛冬");
                }
                if b.deep {
                    return Err("凛冬已完成");
                }
                let d = &r.designs[FROST][0];
                self.affordable(d)?;
                self.s.seats[self.s.acting].gold -= d.gold;
                self.s.seats[self.s.acting].wood -= d.wood;
                self.s.sites[i].winter = self.s.step + r.preset.build_ticks(r.studies.winter);
                self.s.emit(Event::Advancement);
                Ok(())
            }
            _ => Err("此建筑没有可用的升级"),
        }
    }
    fn stone(&mut self, r: &Rules, first: usize) -> Answer {
        let c = &r.studies.wall;
        if self.s.seats[self.s.acting].gold < c.gold || self.s.seats[self.s.acting].wood < c.wood {
            return Err("资源不足");
        }
        let mut stack = vec![first];
        let mut n = 0;
        let ratio =
            self.s.seats[self.s.acting].tech.max_hp(r, STONE) / self.s.seats[self.s.acting].tech.max_hp(r, WOOD);
        while n < stack.len()
            && n < 400
            && self.s.seats[self.s.acting].gold >= c.gold
            && self.s.seats[self.s.acting].wood >= c.wood
        {
            let b = &mut self.s.sites[stack[n]];
            n += 1;
            if b.k != WOOD {
                continue;
            }
            self.s.seats[self.s.acting].gold -= c.gold;
            self.s.seats[self.s.acting].wood -= c.wood;
            b.k = STONE;
            b.hp *= ratio;
            let p = b.p;
            for (j, other) in self.s.sites.iter().enumerate() {
                if other.seat == self.s.acting
                    && other.k == WOOD
                    && other.ready()
                    && p.dist2(other.p) == 1.
                    && !stack.contains(&j)
                {
                    stack.push(j)
                }
            }
        }
        self.changed = true;
        self.s.emit(Event::Reinforced);
        Ok(())
    }
    fn gate(&mut self, r: &Rules, i: usize) -> Answer {
        let c = &r.studies.gate;
        let b = &self.s.sites[i];
        let hp = self.s.seats[self.s.acting].tech.max_hp(r, STONE);
        if !self.s.sites.iter().any(|q| q.seat == self.s.acting && q.ready() && q.k == Building::BARRACKS) {
            return Err("需要先建成兵营");
        }
        if self.s.seats[self.s.acting].gold < c.gold || self.s.seats[self.s.acting].wood < c.wood {
            return Err("资源不足");
        }
        if b.hp < hp {
            return Err("需要三段完好的石墙");
        }
        let p = b.p;
        let find = |pos: P| {
            self.s
                .sites
                .iter()
                .find(|u| u.seat == self.s.acting && u.k == STONE && u.p == pos && u.ready() && u.hp >= hp)
                .map(|b| b.id)
        };
        for (dx, dz) in [(1., 0.), (0., 1.)] {
            let (Some(a), Some(b)) = (find(p.offset(dx, dz)), find(p.offset(-dx, -dz))) else { continue };
            self.s.seats[self.s.acting].gold -= c.gold;
            self.s.seats[self.s.acting].wood -= c.wood;
            let span = r.preset.build_ticks(c.bt);
            let gate = &mut self.s.sites[i];
            gate.k = GATE;
            gate.left = span;
            gate.duration = span;
            gate.vertical = dz != 0.;
            gate.hp = self.s.seats[self.s.acting].tech.max_hp(r, GATE) * r.build.site_hp;
            self.s.sites.retain(|u| u.id != a && u.id != b);
            self.placed(r, None);
            return Ok(());
        }
        Err("请选择连续三段完好石墙的中间一段")
    }
}
