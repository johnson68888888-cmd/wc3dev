//! Clip cues crossed in a step, in table order even when the clock skips beats.
use super::*;

#[derive(Clone, Copy)]
pub(super) struct Beats {
    pub was: f32,
    pub t: f32,
}
impl Beats {
    pub fn advance(was: &mut f32, t: &mut f32, delta: f32, u: &mut Body, now: u32) -> Self {
        *was = *t;
        *t += delta;
        u.prev = u.pos;
        u.condition.casting = now + 2;
        Self { was: *was, t: *t }
    }
    pub fn passed(self, at: f32) -> bool {
        self.was < at && self.t >= at
    }
    pub fn due<T>(self, rows: &[T], time: impl Fn(&T) -> f32) -> impl Iterator<Item = (usize, &T)> {
        rows.iter().enumerate().filter(move |(_, row)| self.passed(time(row)))
    }
    pub fn hits(self, times: &[f32]) -> impl Iterator<Item = usize> {
        self.due(times, |&at| at).map(|(k, _)| k)
    }
    pub fn sounds(self, rows: &[(f32, usize)]) -> impl Iterator<Item = usize> {
        self.due(rows, |row| row.0).map(|(_, row)| row.1)
    }
}
