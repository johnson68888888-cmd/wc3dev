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
        Ok(self.found(r, k, p, vertical))
    }
    #[cfg(test)]
    pub(crate) fn erect_free(&mut self, r: &Rules, k: Building, p: P) -> u32 {
        self.found(r, k, p, false)
    }
    fn found(&mut self, r: &Rules, k: Building, p: P, vertical: bool) -> u32 {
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
            if let Some(tree) = self.field.trees[c].take() {
                self.topple(tree)
            }
            self.field.cells[c] = id
        }
        id
    }
    /// A tree gives way to what is built on its spot. No sawmill has it any more, and nobody gets its wood.
    pub(crate) fn topple(&mut self, tree: usize) {
        self.s.trees[tree].stock = 0;
        for b in &mut self.s.sites {
            b.trees.retain(|i| *i != tree)
        }
        self.changed = true
    }
    fn placed(&mut self, r: &Rules, from: Option<usize>) {
        if let Some(start) = from {
            self.retire_plans(r, start);
        }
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
    pub fn rampart(&mut self, r: &Rules, k: Building, p: P, q: P, gaps: bool) -> Answer {
        if k.index() >= r.buildings.len() || matches!(k, GATE | CC) || !self.s.inside(q) || !self.s.inside(p) {
            return Err("请选择地块");
        }
        let from = self.s.sites.len();
        let mut why = None;
        for (pos, vertical) in crate::probe::plots(r, k, p, q, false) {
            if let Err(msg) = self.erect(r, k, pos, vertical) {
                why = why.or(Some(msg));
                if !gaps {
                    break;
                }
            }
        }
        if self.s.sites.len() == from {
            return Err(why.unwrap_or("请选择地块"));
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
            && n < r.build.wall_run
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
