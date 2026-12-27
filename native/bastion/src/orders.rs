//! All player decisions pass through the same validators. Rejections leave the command log untouched.
use crate::{game::Sim, model::*, space::footprint};
use serde::Deserialize;
#[derive(Deserialize)]
#[serde(tag = "op", rename_all = "snake_case")]
enum Order {
    Build {
        k: usize,
        p: P,
    },
    Train {
        k: usize,
    },
    Cancel,
    Remove,
    Repair,
    Hold,
    Stop,
    Select {
        lo: P,
        hi: P,
        add: bool,
    },
    Filter {
        k: usize,
    },
    All,
    Hero,
    Home,
    Move {
        p: P,
    },
    Skip,
    Learn {
        slot: usize,
    },
    Gift {
        tier: usize,
        pick: usize,
    },
    Toggle {
        slot: usize,
    },
    Cast {
        slot: usize,
        #[serde(default)]
        p: Option<P>,
    },
}
type ResultText = Result<(), &'static str>;
impl Sim {
    pub fn selected(&self) -> Option<usize> {
        self.s.sites.iter().position(|b| b.id == self.s.selected && b.hp > 0.)
    }
    pub fn affordable(&self, d: &Spec) -> ResultText {
        for k in &d.needs {
            if !self.s.sites.iter().any(|b| b.ready() && b.k == *k) {
                return Err(match *k {
                    4 => "需要先建好箭塔",
                    10 => "需要先建好英雄祭坛",
                    _ => "需要先建好兵营",
                });
            }
        }
        if self.s.gold < d.gold {
            return Err("金币不足");
        }
        if self.s.wood < d.wood {
            return Err("木材不足");
        }
        Ok(())
    }
    pub fn placement(&self, r: &Rules, k: usize, p: P) -> ResultText {
        if k == CC || k >= r.buildings.len() {
            return Err("无法建造");
        }
        let d = &r.buildings[k];
        self.affordable(d)?;
        let w = d.width as f32 * 0.5;
        if !p.inside() || (p.0 - w).fract() != 0. || (p.1 - w).fract() != 0. {
            return Err("请选择地块");
        }
        if !self.s.sites.iter().any(|b| b.ready() && p.dist2(b.p) <= r.buildings[b.k].zone.powi(2)) {
            return Err("超出领地范围");
        }
        if footprint(p, d.width).any(|i| self.field.cells[i] != 0) {
            return Err("地块已被占用");
        }
        for u in &self.s.units {
            let clear = if u.ally() { 0. } else { r.build.zombie_clear };
            if u.alive() && (u.pos.0 - p.0).abs() < w + clear && (u.pos.1 - p.1).abs() < w + clear {
                return Err("地块上有单位");
            }
        }
        if k == MILL && self.claims(p, r).is_empty() {
            return Err("附近没有可采伐的树木");
        }
        Ok(())
    }
    fn build(&mut self, r: &Rules, k: usize, p: P) -> ResultText {
        self.placement(r, k, p)?;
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
            hp: d.hp * r.build.site_hp,
            trees,
            ..Site::default()
        });
        self.focus(id);
        self.field.rebuild(&self.s, r);
        self.sound |= 1 << 3;
        Ok(())
    }
    fn train(&mut self, r: &Rules, k: usize) -> ResultText {
        let i = self.selected().ok_or("请先选择建筑")?;
        let b = &self.s.sites[i];
        if !b.ready() || !r.buildings[b.k].train.contains(&k) {
            return Err("此处无法招募");
        }
        if b.queue.len() >= r.build.queue {
            return Err("训练队列已满");
        }
        let d = &r.units[k];
        self.affordable(d)?;
        if is_hero(k)
            && (self.s.hero.is_some_and(|key| key != k)
                || self.s.units.iter().any(|u| u.hero() && u.alive())
                || self.s.sites.iter().any(|s| s.queue.iter().any(|q| is_hero(*q))))
        {
            return Err("只能召唤一名英雄");
        }
        let (used, cap) = self.population(r);
        if used + d.pop > cap {
            return Err("人口不足，请建造民居");
        }
        let (gold, wood) = self.training_cost(r, k);
        if self.s.gold < gold || self.s.wood < wood {
            return Err("复活资源不足");
        }
        self.s.gold -= gold;
        self.s.wood -= wood;
        self.s.sites[i].queue.push(k);
        self.sound |= 1 << 7;
        Ok(())
    }
    fn focus(&mut self, id: u32) {
        self.s.selected = id;
        for u in &mut self.s.units {
            u.selected = false
        }
    }
    fn select(&mut self, r: &Rules, a: P, b: P, add: bool) {
        let click = a.dist2(b) < 0.49;
        if !add {
            self.focus(0)
        }
        self.s.selected = 0;
        let mut best = 1.7;
        let mut index = None;
        for (i, u) in self.s.units.iter_mut().enumerate() {
            if !u.ally() || !u.alive() {
                continue;
            }
            if click {
                if u.pos.dist2(a) < best {
                    best = u.pos.dist2(a);
                    index = Some(i)
                }
            } else if u.pos.0 >= a.0.min(b.0)
                && u.pos.0 <= a.0.max(b.0)
                && u.pos.1 >= a.1.min(b.1)
                && u.pos.1 <= a.1.max(b.1)
            {
                u.selected = true
            }
        }
        if let Some(i) = index {
            self.s.units[i].selected = !add || !self.s.units[i].selected;
            return;
        }
        if click {
            for site in &self.s.sites {
                let radius = r.buildings[site.k].width as f32 * 0.5 + 0.32;
                if (site.p.0 - a.0).abs() <= radius && (site.p.1 - a.1).abs() <= radius {
                    self.focus(site.id);
                    return;
                }
            }
        }
    }
    fn march_to(&mut self, r: &Rules, p: P) -> ResultText {
        let target = self.field.opening(p).ok_or("无法到达")?;
        if let Some(i) = self.selected() {
            if !matches!(self.s.sites[i].k, 3 | 10) {
                return Err("请先选中部队");
            }
            self.s.sites[i].rally = Some(target);
            return Ok(());
        }
        let n = self.s.units.iter().filter(|u| u.selected && u.alive()).count();
        if n == 0 {
            return Err("请先选中部队");
        }
        let radius = ((n as f32).sqrt() * r.soldier.spacing * 0.57).max(0.55);
        for u in self.s.units.iter_mut().filter(|u| u.selected && u.alive()) {
            u.goal = Some(target);
            u.hold = false;
            u.due = 0;
            u.tolerance = radius;
        }
        Ok(())
    }
    fn execute(&mut self, r: &Rules, o: Order) -> ResultText {
        use Order::*;
        match o {
            Build { k, p } => return self.build(r, k, p),
            Train { k } => return self.train(r, k),
            Cancel => return self.cancel(r),
            Remove => return self.remove(r),
            Repair => return self.repair(r),
            Select { lo, hi, add } => self.select(r, lo, hi, add),
            Move { p } if p.inside() => return self.march_to(r, p),
            Hold | Stop => {
                for u in &mut self.s.units {
                    if u.selected {
                        u.goal = None;
                        u.hold = matches!(o, Hold)
                    }
                }
            }
            Learn { slot } => return self.learn(r, slot),
            Gift { tier, pick } => return self.gift(r, tier, pick),
            Toggle { slot } => return self.toggle(r, slot),
            Cast { slot, p } => return self.cast(r, slot, p),
            Filter { k } if k < r.units.len() => {
                for u in &mut self.s.units {
                    u.selected &= u.k == k
                }
            }
            All | Hero => {
                self.s.selected = 0;
                for u in &mut self.s.units {
                    u.selected = u.alive() && u.ally() && (matches!(o, All) || u.hero())
                }
            }
            Home => self.focus(self.s.sites[0].id),
            Skip if self.s.wave.number < r.waves && self.s.wave.remaining == 0 => self.s.wave.next = self.s.step + 1,
            _ => return Err("当前无法执行"),
        }
        Ok(())
    }
    pub fn command(&mut self, r: &Rules, text: &str) -> ResultText {
        if self.s.end != 0 {
            return Err("战役已经结束");
        }
        self.execute(r, serde_json::from_str(text).map_err(|_| "无效指令")?)?;
        self.s.log.push((self.s.step, text.to_owned()));
        Ok(())
    }
}
