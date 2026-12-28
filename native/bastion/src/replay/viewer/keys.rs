//! Sparse, bounded rewind points. The immutable board is shared by the entire film.
use super::*;
use crate::orders::History;
use std::collections::VecDeque;
struct Point {
    state: State,
    history: History,
    cost: usize,
}
impl Point {
    fn take(g: &Sim) -> Self {
        let mut state = g.s.clone();
        state.events.rows = vec![];
        let cost = size_of::<State>()
            + size_of_val(state.units.as_slice())
            + size_of_val(state.sites.as_slice())
            + size_of_val(state.trees.as_slice())
            + size_of_val(state.shots.as_slice())
            + size_of_val(g.history.orders.as_slice())
            + size_of_val(g.history.checks.as_slice())
            + state.seats.0.iter().map(|s| s.eyes.mask.len() + size_of_val(s)).sum::<usize>();
        Self { state, history: g.history.clone(), cost }
    }
    fn restore(&self, g: &mut Sim, r: &Rules) {
        g.s.clone_from(&self.state);
        g.history.clone_from(&self.history);
        g.field.rebuild(&g.s, r);
        g.near.rebuild(&g.s.units);
        g.changed = false;
    }
}
pub(super) struct Bookmarks {
    first: Point,
    points: VecDeque<Point>,
    cost: usize,
}
impl Bookmarks {
    pub(super) fn initial(g: &Sim) -> Self {
        Self { first: Point::take(g), points: Default::default(), cost: 0 }
    }
    pub(super) fn clear(&mut self) {
        self.points.clear();
        self.cost = 0;
    }
    pub(super) fn add(&mut self, g: &Sim) {
        if self.points.iter().any(|p| p.state.step == g.s.step) {
            return;
        }
        let next = Point::take(g);
        self.cost += next.cost;
        self.points.push_back(next);
        while !self.points.is_empty()
            && (self.points.len() >= PLAY.max_keys || self.cost + self.first.cost > PLAY.cache_mib * 1024 * 1024)
        {
            self.cost -= self.points.pop_front().unwrap().cost
        }
    }
    pub(super) fn seek(&self, g: &mut Sim, r: &Rules, goal: u32, force: bool) {
        let from =
            self.points.iter().filter(|p| p.state.step <= goal).max_by_key(|p| p.state.step).unwrap_or(&self.first);
        if force || goal < g.s.step || from.state.step > g.s.step {
            from.restore(g, r)
        }
    }
}
