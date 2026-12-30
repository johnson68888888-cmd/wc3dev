//! Partition a packed army by screen size and by where its shadows can land.
use glam::{Vec3, Vec4};

#[cfg(test)]
mod tests;

pub struct Camera {
    pub eye: [f32; 3],
    pub right: [f32; 3],
    pub up: [f32; 3],
    pub back: [f32; 3],
    pub sun: [f32; 3],
    /// Half width and height at unit depth, then focal length in render pixels.
    pub lens: [f32; 3],
    pub near: f32,
    pub far: f32,
    pub fine: f32,
    pub pad: f32,
    pub awakened: bool,
}

// The near boundary is a floor even when rendering below native resolution.
const FINE_BAND: f32 = 1.;
// The formation shares the exact corrected vertex tracks with the foreground.
// Keep every triangle at portrait range, for magnified actors, and on the first row at minimum zoom.
pub const BANDS: usize = 5;
const FRONT: f32 = 15.5;
const FRONT_PX: f32 = 460.;
const HORIZON_PX: f32 = 62.;
const PIXEL_BAND: f32 = 6.;
// An awakened hero's light reaches 5.8 metres.
const LAMP: f32 = 6.;
// Spheres about half height enclose the baked poses, including the hammer and the fall. Single-mesh
// creatures also carry long weapons, trailing wings or parts of a spell.
const CROWD_RADIUS: f32 = 1.25;
const RIG_RADIUS: f32 = 2.;
const GIANT_RADIUS: f32 = 4.;
const GIANT_HEIGHT: f32 = 10.;

fn pose_radius(tall: f32, levels: bool) -> f32 {
    if levels {
        CROWD_RADIUS
    } else if tall >= GIANT_HEIGHT {
        GIANT_RADIUS
    } else {
        RIG_RADIUS
    }
}

#[derive(Default)]
struct Frustum {
    eye: Vec3,
    forward: Vec3,
    // Inward normals of the four sides, one side per lane.
    x: Vec4,
    y: Vec4,
    z: Vec4,
    cast: Vec4,
    cast_depth: f32,
    near: f32,
    far: f32,
    pad: f32,
    lamp: f32,
    fine: f32,
    focal: f32,
}

impl Frustum {
    fn edges(&self, p: Vec3) -> Vec4 {
        self.x * p.x + self.y * p.y + self.z * p.z
    }

    fn new(camera: Camera) -> Self {
        let [w, h, focal] = camera.lens;
        let right = Vec3::from_array(camera.right);
        let up = Vec3::from_array(camera.up);
        let forward = -Vec3::from_array(camera.back);
        let sides = |v: Vec3| Vec4::new(v.x, v.y, v.z, 0.);
        let planes = glam::Mat4::from_cols(
            sides((forward * w + right).normalize()),
            sides((forward * w - right).normalize()),
            sides((forward * h + up).normalize()),
            sides((forward * h - up).normalize()),
        )
        .transpose();
        let mut view = Self {
            eye: Vec3::from_array(camera.eye),
            forward,
            x: planes.x_axis,
            y: planes.y_axis,
            z: planes.z_axis,
            near: camera.near,
            far: camera.far,
            fine: camera.fine,
            pad: camera.pad,
            lamp: if camera.awakened { LAMP } else { 0. },
            focal,
            ..Self::default()
        };
        let sun = Vec3::from_array(camera.sun);
        let ray = -sun / sun.y;
        view.cast = view.edges(ray).max(Vec4::ZERO);
        view.cast_depth = view.forward.dot(ray);
        view
    }

    fn sight(&self, p: Vec3, depth: f32, radius: f32, floor: f32) -> Sight {
        let clearance = self.edges(p) + Vec4::splat(radius + self.pad);
        let near = depth - self.near + radius + self.pad;
        let far = self.far - depth + radius + self.pad;
        if clearance.min_element() >= 0. && near.min(far) >= 0. {
            return Sight::Body;
        }
        // A ray from any part of the pose can reach a receiver as low as the bottom of the map.
        let drop = (p.y + self.eye.y + radius - floor).max(0.);
        let reach = (self.cast * drop).max(Vec4::splat(self.lamp));
        let travel = self.cast_depth * drop;
        let clipped = near + travel.max(self.lamp) < 0. || far + (-travel).max(self.lamp) < 0.;
        if clipped || (clearance + reach).min_element() < 0. { Sight::Outside } else { Sight::Shadow }
    }

    fn level(&self, last: Level, distance2: f32, depth: f32, height: f32, shift: f32, ranked: bool) -> Level {
        let fine = self.fine + shift + if last.near() { FINE_BAND } else { 0. };
        let pixels = if last == Level::Horizon { HORIZON_PX + PIXEL_BAND } else { HORIZON_PX };
        if distance2 <= fine * fine {
            let front = FRONT + shift + if last == Level::Full { FINE_BAND } else { 0. };
            let large = if last == Level::Full { FRONT_PX - 24. } else { FRONT_PX };
            if ranked && distance2 > front * front && self.focal * height <= depth * large {
                Level::Ranks
            } else {
                Level::Full
            }
        } else if self.focal * height <= depth * pixels {
            Level::Horizon
        } else {
            Level::Mass
        }
    }

    // A wide shot often contains the entire formation. Test the box before partitioning thousands of rows.
    fn panorama(&self, rows: &[[f32; 16]], tall: f32) -> bool {
        if self.eye.y < self.fine || rows.is_empty() {
            return false;
        }
        let mut low = Vec4::splat(f32::INFINITY);
        let mut high = Vec4::splat(f32::NEG_INFINITY);
        for r in rows {
            let p = Vec4::new(r[3], r[7], r[11], r[5]);
            let previous = p + Vec4::new(r[13], r[4], r[14], 0.);
            low = low.min(p.min(previous));
            high = high.max(p.max(previous));
        }
        let height = high.w * tall;
        let delta = Vec3::Y * height;
        let center = (low.truncate() + high.truncate() + delta) * 0.5 - self.eye;
        let half = (high.truncate() - low.truncate() + delta) * 0.5;
        let extent = self.forward.abs().dot(half);
        let depth = self.forward.dot(center);
        let closest = depth - extent;
        let edges = self.edges(center) - self.x.abs() * half.x - self.y.abs() * half.y - self.z.abs() * half.z;
        closest > (self.fine + FINE_BAND).max(self.near)
            && depth + extent <= self.far
            && height * self.focal <= closest * HORIZON_PX
            && edges.min_element() >= 0.
    }
}

#[derive(PartialEq)]
enum Sight {
    Body,
    Shadow,
    Outside,
}
#[derive(Clone, Copy, Default, PartialEq, Debug)]
enum Level {
    Full,
    #[default]
    Mass,
    Horizon,
    // The fourth list is reserved for shadows.
    Ranks = 4,
}

impl Level {
    fn near(self) -> bool {
        matches!(self, Self::Full | Self::Ranks)
    }
}

#[derive(Default)]
pub struct Crowd {
    view: Frustum,
    floor: f32,
    last: Vec<Level>,
    /// Full, mass, horizon, shadows for both near levels and offscreen casters, optional ranks.
    pub lists: [Vec<[f32; 16]>; BANDS],
}

/// The actor shader normally uses the instance number. Keep that tint when the list loses rows.
pub fn tinted(mut row: [f32; 16], index: usize) -> [f32; 16] {
    row[15] += 16. * (1 + index % 16) as f32;
    row
}

impl Crowd {
    pub fn terrain(&mut self, heights: &[f32]) {
        self.floor = heights.iter().copied().fold(0., f32::min);
        self.last.clear();
        self.last.resize(crate::model::MAX_BODIES, Level::default());
    }

    pub fn look(&mut self, camera: Camera) {
        self.view = Frustum::new(camera);
    }

    /// True means the original buffer is already a single horizon draw, in its original tint order.
    pub fn split(&mut self, source: &[f32], slots: &[u32], tall: f32, bands: usize) -> bool {
        let levels = bands >= 4;
        let rows = source.as_chunks::<16>().0;
        debug_assert_eq!(rows.len(), slots.len());
        if let Some(&max) = slots.iter().max()
            && max as usize >= self.last.len()
        {
            self.last.resize(max as usize + 1, Level::default());
        }
        if levels && self.view.panorama(rows, tall) {
            for &slot in slots {
                self.last[slot as usize] = Level::Horizon;
            }
            return true;
        }
        for list in &mut self.lists {
            list.clear();
            list.reserve(rows.len());
        }
        let view = &self.view;
        let radius = pose_radius(tall, levels);
        for (i, (row, &slot)) in rows.iter().zip(slots).enumerate() {
            let feet = Vec3::new(row[3], row[7], row[11]) - view.eye;
            let height = tall * row[5];
            let center = feet + Vec3::Y * (height * 0.5);
            let depth = view.forward.dot(center);
            // Cover a prone body, an extended weapon and the entire interpolation back to its previous position.
            let shift = Vec3::new(row[13], row[4], row[14]).length();
            let sight = view.sight(center, depth, height * radius + shift, self.floor);
            if sight == Sight::Outside {
                continue;
            }
            let body = tinted(*row, i);
            if !levels {
                self.lists[0].push(body);
            } else if sight == Sight::Shadow {
                self.lists[3].push(body);
            } else {
                let slot = slot as usize;
                let level = view.level(self.last[slot], feet.length_squared(), depth, height, shift, bands == BANDS);
                self.last[slot] = level;
                self.lists[level as usize].push(body);
                if level.near() {
                    self.lists[3].push(body);
                }
            }
        }
        false
    }
}
