//! Named body points interpolated between the same poses as the client.
use super::*;

/// Named points of one body: `rows` holds all of them for the first pose, then for the second.
#[derive(Default)]
pub struct Rig {
    pub names: Vec<String>,
    pub rows: Vec<P3>,
}
/// A body at the moment that is drawn: where it stands, and between which two of its baked poses.
pub struct Figure<'a> {
    rig: Option<&'a Rig>,
    pub pose: (usize, usize, f32),
    row: &'a [f32; 16],
    pub p: P3,
}
impl<'a> Figure<'a> {
    /// The same walk between two steps as the shader of the bodies takes, `back` steps before `row` was written.
    pub fn new(row: &'a [f32; 16], rig: Option<&'a Rig>, back: f32) -> Self {
        let mut pace = (row[15] / 512.).floor() / 16.;
        if pace >= 4. {
            pace = 4. - pace
        }
        let first = (row[12] / 20.).floor() * 20.;
        let mut key = row[12] - pace * back;
        if key < first && row[12] < 80. {
            key = if first == 0. || first == 60. { key + 19. } else { first }
        }
        let low = key.max(0.).floor();
        Self {
            rig,
            pose: (low as usize, key.max(0.).ceil() as usize, key.max(0.) - low),
            row,
            p: [row[3] + back * row[13], row[7] + back * row[4], row[11] + back * row[14]],
        }
    }
    /// The row its body is drawn from.
    pub fn frame(&self) -> [f32; 16] {
        *self.row
    }
    /// The pose it is in, between two of the baked ones.
    pub fn key(&self) -> f32 {
        self.pose.0 as f32 + self.pose.2
    }
    /// Where a named point would be, stood it here in pose `key`.
    pub fn posed(&self, name: &str, key: f32) -> Option<P3> {
        let key = key.max(0.);
        Figure { pose: (key.floor() as usize, key.ceil() as usize, key.fract()), ..*self }.on(name)
    }
    pub fn has(&self, name: &str) -> bool {
        self.rig.is_some_and(|r| r.names.iter().any(|n| n == name))
    }
    fn point(&self, i: usize) -> Option<P3> {
        let r = self.rig?;
        let n = r.names.len();
        let [x, y, z] = part(*r.rows.get(self.pose.0 * n + i)?, *r.rows.get(self.pose.1 * n + i)?, self.pose.2);
        let w = self.row;
        Some([self.p[0] + w[0] * x + w[2] * z, self.p[1] + w[5] * y, self.p[2] + w[8] * x + w[10] * z])
    }
    /// Where a named point of the body is.
    pub fn on(&self, name: &str) -> Option<P3> {
        self.point(self.rig?.names.iter().position(|n| n == name)?)
    }
    /// All points of one set: `hem0`, `hem1` and so on.
    pub fn set(&self, name: &str) -> Vec<P3> {
        let Some(r) = self.rig else { return vec![] };
        let own =
            |n: &String| n.strip_prefix(name).is_some_and(|k| !k.is_empty() && k.bytes().all(|b| b.is_ascii_digit()));
        (0..r.names.len()).filter(|&i| own(&r.names[i])).filter_map(|i| self.point(i)).collect()
    }
}
