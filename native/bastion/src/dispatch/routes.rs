//! The briefing may reveal announced approaches but never a director's private plan, future RNG or hidden units.
use super::*;
use crate::{game::Sim, waves::HELL};
impl State {
    fn title<'a>(&self, r: &'a Rules, n: u32) -> &'a str {
        let cfg = &r.dispatch;
        let i = n.saturating_sub(1) as usize;
        if self.difficulty >= HELL
            && let Some(t) = i.checked_sub(cfg.titles.len()).and_then(|j| cfg.hell.get(j))
        {
            return t;
        }
        &cfg.titles[i % cfg.titles.len()]
    }
    fn roads(&self, r: &Rules, i: usize, n: u32, known: Option<usize>) -> Vec<usize> {
        if let Some(k) = known {
            if self.twin_front(r, i, n) { vec![k, (k + 2) % 4] } else { vec![k] }
        } else {
            let mut sides = self.trip.map(|t| r.maps[t.key].sides.clone()).unwrap_or_default();
            if sides.is_empty() {
                sides.extend(0..4)
            }
            if self.twin_front(r, i, n) {
                for j in 0..sides.len() {
                    sides.push((sides[j] + 2) % 4)
                }
            }
            sides.sort_unstable();
            sides.dedup();
            sides
        }
    }
    fn omens(&self, r: &Rules, wave: u32) -> Vec<usize> {
        let Some(t) = self.trip else { return Vec::new() };
        r.maps[t.key].layer.nights.iter().enumerate().filter(|(_, e)| e.due(wave)).map(|(i, _)| i).collect()
    }
}
impl Sim {
    /// A representative path down the same reverse field as a real arrival. Never draw a shortcut to the base.
    fn road(&self, r: &Rules, side: usize) -> Vec<P> {
        let row = if self.s.combined() { self.city_lane(r, self.s.acting, side) } else { self.field.lanes.row(side) };
        let Some(&start) = row.get(row.len() / 2) else { return Vec::new() };
        let mut line = vec![start];
        let mut p = start;
        let mut dir = P(0., 0.);
        for _ in 0..self.s.width() * 2 {
            let Some(next) = self.field.next_open(p) else { break };
            let delta = P(next.0 - p.0, next.1 - p.1);
            if dir != delta && p != start {
                line.push(p)
            }
            dir = delta;
            p = next;
        }
        if p != start {
            line.push(p)
        }
        line
    }
    fn forecast(&self, r: &Rules, i: usize, n: u32) -> Value {
        let s = &self.s;
        let side = s.mode.waves[i].approach.direction.side();
        let size = self.wave_size(r, i, n);
        let [guard, acid, champ] = self.reinforcements(r, n, size, s.factor(r, i));
        let king = s.royal_wave(r, n);
        let (hp, attack) = s.wave_growth(r);
        let growth = s.growth_wave(r, n).saturating_sub(1) as f32;
        let plan = r.plans.get(&n);
        let [runner, fat] = s.mix_shares(r, n);
        let share = |k| {
            plan.map_or_else(
                || if k == UnitKind::RUNNER { runner } else { fat },
                |row| if row.unit == k { 1. } else { 0. },
            )
        };
        let mut kinds = Vec::new();
        for (k, total) in [
            (if s.father_wave(r, n) { r.unsealed.hell.father } else { KING }, u32::from(king)),
            (CHAMPION, champ),
            (ELITE, guard),
            (SPITTER, acid),
            (r.legion.crowd.witch.unit, if plan.is_none() { self.witches(r, n).min(size) } else { 0 }),
        ] {
            if total > 0 {
                kinds.push([k.index(), total as usize])
            }
        }
        json!({"wave":n,
            "title":s.title(r,n),
            "last":s.last_wave(r,n),
            "size":size,
            "hp":(1.+hp*growth)*r.preset.zombie_hp*s.journey.enemy_hp(r,UnitKind::WALKER),
            "attack":1.+attack*growth,"fast":share(UnitKind::RUNNER),"fat":share(UnitKind::FATTY),
            "kinds":kinds,
            "king":king,
            "father":s.father_wave(r,n),
            "delay":if s.father_wave(r,n){r.unsealed.hell.delay}else{r.wave.boss_delay},
            "omens":s.omens(r,n),
            "roads":s.roads(r,i,n,side),
            "fixed":side.is_some(),
            "twin":s.twin_front(r,i,n),"warn":s.waves[i].next.saturating_sub(s.step)<=r.wave.warn_before*HZ})
    }
    fn marked_roads(&self, r: &Rules, arrows: [u8; 4]) -> Vec<Value> {
        let s = &self.s;
        let mut paths = Vec::new();
        if s.trip.is_some() {
            for (side, &status) in arrows.iter().enumerate().filter(|&(_, v)| *v != 0) {
                let path = self.road(r, side);
                if path.len() >= 2 {
                    paths.push(json!({"side":side,"status":status,"path":path}))
                }
            }
        }
        paths
    }
    pub(crate) fn fronts(&self, r: &Rules) -> Value {
        let s = &self.s;
        if s.waves.is_empty() {
            return Value::Null;
        }
        let mut arrows = [0u8; 4];
        let mut fronts = Vec::with_capacity(s.waves.len());
        for (i, w) in s.waves.iter().enumerate() {
            let n = w.number;
            let next = (!s.last_wave(r, n)).then(|| self.forecast(r, i, n + 1));
            let active = n > 0
                && (w.remaining > 0
                    || !w.extra.is_empty()
                    || w.king_at != 0
                    || s.last_wave(r, n)
                    || s.step < w.start + ticks(r.climate.night.len));
            let roads = if n > 0 { s.roads(r, i, n, Some(w.direction)) } else { vec![] };
            let front = s.mode.waves[i];
            if s.teams.hostile(front.seat, s.acting) && s.acting.in_set(s.teams.bases) && !s.seats[s.acting].eliminated
            {
                if active {
                    for &k in &roads {
                        arrows[k] = 3
                    }
                } else if !s.last_wave(r, n) {
                    let bearing = front.approach.direction.side();
                    for k in s.roads(r, i, n + 1, bearing) {
                        arrows[k] = arrows[k].max(if bearing.is_some() { 2 } else { 1 })
                    }
                }
            }
            fronts.push(
                json!({"seat":front.seat,"wave":n,"start":w.start,"size":w.count,"title":s.title(r,n),"roads":roads,
                "last":s.last_wave(r,n),"active":active,"next":next,"left":w.next.saturating_sub(s.step)}),
            );
        }
        let paths = self.marked_roads(r, arrows);
        let dusk = s.dusk(r).map(|(_, n)| n);
        json!({"rows":fronts,
            "paths":paths,
            "dusk":dusk,
            "omens":dusk.map(|n|s.omens(r,n)).unwrap_or_default(),
            "endless":s.endless(r)})
    }
}
