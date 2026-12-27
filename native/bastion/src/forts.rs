//! Buildings use an oriented footprint. Converting a gate consumes three intact contiguous stone sections.
use crate::{game::Sim, model::*, research::*, space::footprint};

impl Site {
    pub fn spec<'a>(&self, r: &'a Rules, tech: &Knowledge) -> &'a Spec {
        if self.deep && self.k == FROST { &r.designs[FROST][0] } else { tech.design(r, self.k) }
    }
    pub fn max_hp(&self, r: &Rules, tech: &Knowledge) -> f32 {
        (self.spec(r, tech).hp * tech.boost.wall).round()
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
    pub fn time(&self, d: &Spec) -> u32 {
        if self.duration != 0 { self.duration } else { ticks(d.seconds).max(1) }
    }
}
impl Sim {
    fn shore(&self, p: P) -> bool {
        (-4..=4).any(|x| (-4..=4).any(|z| self.water(p.offset(x as f32, z as f32))))
    }
    pub fn placement(&self, r: &Rules, k: usize, p: P, vertical: bool) -> Answer {
        if k == CC || k >= r.buildings.len() {
            return Err("无法建造");
        }
        let d = &r.buildings[k];
        self.s.contract_building(r, k)?;
        self.affordable(d)?;
        let size = d.dims(vertical);
        let (w, h) = (size.0 as f32 * 0.5, size.1 as f32 * 0.5);
        if !self.s.inside(p) || (p.0 - w).fract() != 0. || (p.1 - h).fract() != 0. {
            return Err("请选择地块");
        }
        if !self.s.sites.iter().any(|b| b.ready() && p.dist2(b.p) <= self.s.tech.design(r, b.k).zone.powi(2)) {
            return Err("超出领地范围");
        }
        if footprint(p, size).any(|i| self.field.cells[i] != 0) {
            return Err("地块已被占用");
        }
        if let Some(board) = &self.board
            && footprint(p, size).any(|i| !board.buildable(i, board.sample(p)))
        {
            return Err("需要平整且未预留的地块");
        }
        for u in &self.s.units {
            let clear = if u.ally() { 0. } else { r.build.zombie_clear };
            if u.alive() && (u.pos.0 - p.0).abs() < w + clear && (u.pos.1 - p.1).abs() < h + clear {
                return Err("地块上有单位");
            }
        }
        if k == MILL && self.claims(p, r).is_empty() {
            return Err("附近没有可采伐的树木");
        }
        if k == DOCK && !self.shore(p) {
            return Err("请靠近水域建造");
        }
        Ok(())
    }
    fn erect(&mut self, r: &Rules, k: usize, p: P, vertical: bool) -> Result<u32, &'static str> {
        self.placement(r, k, p, vertical)?;
        let d = &r.buildings[k];
        self.s.gold -= d.gold;
        self.s.wood -= d.wood;
        let id = self.s.next();
        let trees = if k == MILL { self.claims(p, r) } else { Vec::new() };
        self.s.sites.push(Site {
            id,
            k,
            p,
            left: ticks(d.seconds),
            hp: self.s.tech.max_hp(r, k) * r.build.site_hp,
            vertical,
            trees,
            ..Site::default()
        });
        for c in footprint(p, d.dims(vertical)) {
            self.field.cells[c] = id
        }
        Ok(id)
    }
    fn placed(&mut self, r: &Rules, id: u32) {
        self.focus(id);
        self.field.rebuild(&self.s, r);
        self.sound |= 1 << 3;
    }
    pub fn build(&mut self, r: &Rules, k: usize, p: P, vertical: bool) -> Answer {
        let id = self.erect(r, k, p, vertical)?;
        self.placed(r, id);
        Ok(())
    }
    pub fn rampart(&mut self, r: &Rules, k: usize, p: P, q: P) -> Answer {
        if !matches!(k, WOOD | STONE) || !self.s.inside(q) || !self.s.inside(p) {
            return Err("请选择墙体");
        }
        let (a, b) = (q.0 - p.0, q.1 - p.1);
        let vertical = b.abs() > a.abs();
        let dist = if vertical { b } else { a };
        let mut last = 0;
        for j in 0..=dist.abs().round() as i32 {
            let delta = j as f32 * dist.signum();
            let pos = if vertical { p.offset(0., delta) } else { p.offset(delta, 0.) };
            match self.erect(r, k, pos, vertical) {
                Ok(id) => last = id,
                Err(msg) if last == 0 => return Err(msg),
                Err(_) => break,
            }
        }
        self.placed(r, last);
        Ok(())
    }
    pub fn upgrade(&mut self, r: &Rules) -> Answer {
        let i = self.selected().ok_or("请先选择建筑")?;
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
                self.s.gold -= d.gold;
                self.s.wood -= d.wood;
                self.s.sites[i].winter = self.s.step + ticks(r.studies.winter);
                self.sound |= 1 << 11;
                Ok(())
            }
            _ => Err("此建筑没有可用的升级"),
        }
    }
    fn stone(&mut self, r: &Rules, first: usize) -> Answer {
        let c = &r.studies.wall;
        if self.s.gold < c.gold || self.s.wood < c.wood {
            return Err("资源不足");
        }
        let mut stack = vec![first];
        let mut n = 0;
        let ratio = self.s.tech.max_hp(r, STONE) / self.s.tech.max_hp(r, WOOD);
        while n < stack.len() && n < 400 && self.s.gold >= c.gold && self.s.wood >= c.wood {
            let b = &mut self.s.sites[stack[n]];
            n += 1;
            if b.k != WOOD {
                continue;
            }
            self.s.gold -= c.gold;
            self.s.wood -= c.wood;
            b.k = STONE;
            b.hp *= ratio;
            let p = b.p;
            for (j, other) in self.s.sites.iter().enumerate() {
                if other.k == WOOD && other.ready() && p.dist2(other.p) == 1. && !stack.contains(&j) {
                    stack.push(j)
                }
            }
        }
        self.changed = true;
        self.sound |= 1 << 4;
        Ok(())
    }
    fn gate(&mut self, r: &Rules, i: usize) -> Answer {
        let c = &r.studies.gate;
        let b = &self.s.sites[i];
        let hp = self.s.tech.max_hp(r, STONE);
        if !self.s.sites.iter().any(|q| q.ready() && q.k == 3) {
            return Err("需要先建成兵营");
        }
        if self.s.gold < c.gold || self.s.wood < c.wood {
            return Err("资源不足");
        }
        if b.hp < hp {
            return Err("需要三段完好的石墙");
        }
        let p = b.p;
        let find =
            |pos: P| self.s.sites.iter().find(|u| u.k == STONE && u.p == pos && u.ready() && u.hp >= hp).map(|b| b.id);
        for (dx, dz) in [(1., 0.), (0., 1.)] {
            let (Some(a), Some(b)) = (find(p.offset(dx, dz)), find(p.offset(-dx, -dz))) else { continue };
            self.s.gold -= c.gold;
            self.s.wood -= c.wood;
            let span = ticks(c.bt);
            let gate = &mut self.s.sites[i];
            gate.k = GATE;
            gate.left = span;
            gate.duration = span;
            gate.vertical = dz != 0.;
            gate.hp = self.s.tech.max_hp(r, GATE) * r.build.site_hp;
            self.s.sites.retain(|u| u.id != a && u.id != b);
            self.placed(r, self.s.selected);
            return Ok(());
        }
        Err("请选择连续三段完好石墙的中间一段")
    }
}
