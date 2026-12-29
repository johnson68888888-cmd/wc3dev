//! Map transitions rebuild immutable terrain and all derived path costs before swapping the live game.
use super::*;
use std::collections::VecDeque;
impl Sim {
    pub fn expedition(
        &mut self,
        r: &Rules,
        key: usize,
        home: P,
        difficulty: f32,
        fog: bool,
        sky: usize,
    ) -> crate::research::Answer {
        let mut mode = r.mode.clone();
        let viewer = mode.viewer();
        if mode.slot(viewer).base {
            mode.seats[viewer.index()].spawn = home;
        }
        self.enter_map(r, mode, key, difficulty, fog, sky)
    }
    pub fn enter_map(
        &mut self,
        r: &Rules,
        mode: crate::seats::Mode,
        key: usize,
        difficulty: f32,
        fog: bool,
        sky: usize,
    ) -> crate::research::Answer {
        let trip = r.maps.get(key).ok_or("无法读取地图")?.trip(key, fog, sky);
        self.begin_trip(r, mode, trip, difficulty, trip.seed)
    }
    pub fn begin_trip(
        &mut self,
        r: &Rules,
        mut mode: crate::seats::Mode,
        trip: Expedition,
        difficulty: f32,
        seed: u32,
    ) -> crate::research::Answer {
        let key = trip.key;
        if trip.sky >= 4 || !(0.1..=crate::waves::HELL).contains(&difficulty) {
            return Err("开局参数有误");
        }
        mode.validate()?;
        let b = self.board_for(r, key).ok_or("无法读取地图")?;
        if !b.found(mode.slot(mode.viewer()).spawn) {
            return Err("请选择远离地标和边缘的平地");
        }
        if mode.seats.iter().any(|cfg| cfg.base && !b.found(cfg.spawn)) {
            return Err("其他席位的出生点不是可建造地面");
        }
        self.install(Some(b));
        self.seed(r, mode, seed, difficulty, false);
        self.s.trip = Some(trip);
        for seat in &mut self.s.seats.0 {
            seat.frontier.claims.resize(r.maps[key].layer.sites.len(), Default::default());
        }
        self.clear_routes(r);
        for seat in crate::seats::members(self.s.teams.bases) {
            let start = self.s.mode.slot(seat).spawn.offset(-0.5, -0.5);
            for i in 0..r.preset.start_rangers {
                let goal = start.offset(
                    (i % 4) as f32 - (r.preset.start_rangers.min(4) - 1) as f32 * 0.5,
                    r.distance + (i / 4) as f32,
                );
                let free = self.field.opening(goal).unwrap_or(goal);
                self.s.spawn(r, seat, UnitKind::RANGER, free, false);
            }
        }
        if !self.s.mode.waves.is_empty() {
            self.place_groups(r);
        }
        self.post_guards(r);
        self.found_colonies(r);
        self.vision(r);
        self.near.rebuild(&self.s.units);
        self.changed = false;
        Ok(())
    }
    fn clear_routes(&mut self, r: &Rules) {
        let board = self.board.as_ref().unwrap();
        self.s.trees = board.trees.iter().map(|p| Tree { p: *p, stock: r.preset.stock() }).collect();
        for t in &mut self.s.trees {
            if self.s.sites.iter().any(|b| b.p.dist2(P::center(t.p.cell())) <= 14. * 14.) {
                t.stock = 0
            }
        }
        self.field.rebuild(&self.s, r);
        for b in &self.s.sites {
            if let Some(path) = board.to_lane(b.p, &self.field) {
                for i in path {
                    if let Some(k) = self.field.trees[i] {
                        self.s.trees[k].stock = 0
                    }
                }
                self.field.rebuild(&self.s, r);
            }
        }
    }
    pub fn install(&mut self, b: Option<Board>) {
        if b.is_some() || self.board.is_some() {
            self.field.load(b.as_ref())
        }
        self.board = b.map(std::sync::Arc::new);
    }
    pub fn saved_board(&self, r: &Rules, s: &State) -> Option<Option<Board>> {
        let Some(trip) = s.trip else { return Some(None) };
        if s.trial || s.heavy || !trip.matches(r.maps.get(trip.key)?) {
            return None;
        }
        let b = self.board_for(r, trip.key)?;
        s.mode.seats.iter().filter(|cfg| cfg.base).all(|cfg| b.found(cfg.spawn)).then_some(Some(b))
    }
}
impl Board {
    // A 0-1 search favours open ground and cuts trees only to connect a stranded starting plateau.
    fn to_lane(&self, p: P, field: &crate::space::Field) -> Option<Vec<usize>> {
        if self
            .tiles
            .iter()
            .enumerate()
            .any(|(i, t)| t[2] & BROAD != 0 && field.dist[P::from_tile(i, self.n).cell()] < u16::MAX)
        {
            return None;
        }
        let mut seen = vec![usize::MAX; self.tiles.len()];
        let start = p.local(self.n);
        seen[start] = start;
        let mut q = VecDeque::from([start]);
        while let Some(c) = q.pop_front() {
            let pt = P::from_tile(c, self.n);
            if self.tiles[c][2] & BROAD != 0 {
                let mut path = Vec::new();
                let mut k = c;
                while k != start {
                    let cell = P::from_tile(k, self.n).cell();
                    path.extend(
                        [cell, cell - 1, cell + 1, cell - SIDE, cell + SIDE].into_iter().filter(|i| *i < SIDE * SIDE),
                    );
                    k = seen[k];
                }
                return Some(path);
            }
            for (x, z) in [(1., 0.), (-1., 0.), (0., 1.), (0., -1.)] {
                let point = pt.offset(x, z);
                if !point.in_grid(self.n - 2) {
                    continue;
                }
                let i = point.local(self.n);
                if seen[i] != usize::MAX || barred(self.tiles[i][0]) {
                    continue;
                }
                seen[i] = c;
                if field.trees[point.cell()].is_some() { q.push_back(i) } else { q.push_front(i) }
            }
        }
        None
    }
}
