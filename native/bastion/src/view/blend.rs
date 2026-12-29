//! Blend clip transitions, stride and facing in the existing actor transform rows.
use crate::model::{Body, P, Rules};
use std::{
    collections::BTreeMap,
    f32::consts::{PI, TAU},
};
/// Steps without a stride after which a walker stands.
const STILL: u32 = 4;
/// Small enough to leave the matrix as good as untouched.
const UNIT: f32 = 1e-7;
/// The number also says that a blow lands, for the ear.
const LANDS: u32 = 8;
#[derive(Clone, Copy)]
struct Last {
    slot: u32,
    pos: P,
    origin: P,
    seen: u32,
    pose: f32,
    from: f32,
    since: u32,
    long: u32,
    /// Bearing shown in this step and in the one before.
    yaw: f32,
    old: f32,
    walks: bool,
    /// Steps in a row that say the opposite of `walks`.
    doubt: u32,
}
impl Last {
    fn new(step: u32, yaw: f32) -> Self {
        Self {
            slot: 0,
            pos: P::default(),
            origin: P::default(),
            seen: step,
            pose: -1.,
            from: 0.,
            since: 0,
            long: 0,
            yaw,
            old: yaw,
            walks: false,
            doubt: 0,
        }
    }
}
/// The bodies come in nearly the same order in every step, so the row of the next one lies just behind the last one's.
/// The ordered map is asked only when that fails.
#[derive(Default)]
pub struct Blend {
    rows: Vec<(u32, Last)>,
    spare: Vec<u32>,
    places: BTreeMap<u32, usize>,
    /// The row used last.
    at: usize,
    step: u32,
}
/// How many rows of the dead are skipped before the map is asked.
const SKIP: usize = 4;
/// A row nobody has touched for longer is begun anew.
const STALE: u32 = 3;
/// Past the four common clips a hero's skills have twenty frames each. Others go on in clips of their own length.
fn clip(pose: f32, hero: bool) -> u32 {
    let n = (pose / 20.) as u32;
    if hero { n } else { n.min(4) }
}
impl Blend {
    pub fn begin(&mut self, bodies: usize, step: u32) {
        // Another match, or one that was wound back.
        if self.step > step {
            self.rows.clear();
            self.spare.clear();
            self.places.clear()
        }
        if self.rows.len() > bodies + bodies / 4 + 64 {
            self.rows.retain(|(_, l)| {
                let keep = l.seen + STALE >= step;
                if !keep {
                    self.spare.push(l.slot);
                }
                keep
            });
            self.places = self.rows.iter().enumerate().map(|(i, (id, _))| (*id, i)).collect()
        }
        (self.at, self.step) = (0, step)
    }
    /// An index for camera detail that survives both packet rotation and compaction of the pose history.
    pub fn slot(&self) -> u32 {
        self.rows[self.at].1.slot
    }
    #[inline]
    fn row(&mut self, id: u32, new: Last) -> &mut Last {
        if self.rows.get(self.at).is_none_or(|l| l.0 != id) {
            self.seek(id, new)
        }
        &mut self.rows[self.at].1
    }
    fn seek(&mut self, id: u32, new: Last) {
        let next = self.rows.iter().skip(self.at + 1).take(SKIP).position(|l| l.0 == id);
        self.at = match next {
            Some(n) => self.at + 1 + n,
            None => *self.places.entry(id).or_insert_with(|| {
                let slot = self.spare.pop().unwrap_or(self.rows.len() as u32);
                self.rows.push((id, Last { slot, ..new }));
                self.rows.len() - 1
            }),
        }
    }
    fn last(&mut self, id: u32, yaw: f32, step: u32) -> &mut Last {
        let l = self.row(id, Last::new(step, yaw));
        if l.seen + STALE < step {
            *l = Last { slot: l.slot, ..Last::new(step, yaw) }
        }
        l
    }
    /// Pressure and wounds can move a body before march sets its origin. Never draw a path through a portal.
    pub fn origin(&mut self, u: &Body, step: u32, stride: f32) -> P {
        let l = self.last(u.id, u.yaw, step);
        if l.pose >= 0. && l.seen == step && l.pos == u.pos {
            return l.origin;
        }
        let adjacent = l.pose >= 0. && l.seen + 1 == step;
        // Crowd pressure is capped at nine centimetres per axis.
        let near = adjacent && l.pos != u.prev && l.pos.dist2(u.pos) <= crate::math::square(stride + 0.13);
        l.origin = if near {
            l.pos
        } else if !u.alive() || (u.condition.casting > step && l.pose >= 0. && l.pos == u.pos) {
            u.pos
        } else {
            u.prev
        };
        l.pos = u.pos;
        l.origin
    }
    /// A target fell during windup. Finish raising the weapon, stopping short of contact.
    pub fn raised(&mut self, r: &Rules, u: &Body, step: u32) -> Option<(f32, f32)> {
        if u.aim.mark != 0 || u.aim.until != u.cool || u.cool <= step || u.cool - step > STILL {
            return None;
        }
        if u.goal.is_some() || u.stun > step || u.swing == 0 || u.swing >= step {
            return None;
        }
        let l = self.last(u.id, u.yaw, step);
        let contact = 20. + 19. * crate::strike::contact(r, u.k);
        let pace = 19. / (u.cool - u.swing) as f32;
        let frame = contact - (u.cool - step) as f32 * pace;
        (frame >= 20. && (20. ..contact).contains(&l.pose)).then_some((frame, pace))
    }
    /// Whether a body strides that came `moved` metres in this step.
    pub fn strides(&mut self, id: u32, yaw: f32, moved: f32, step: u32) -> bool {
        let l = self.last(id, yaw, step);
        if l.pose < 0. {
            l.walks = moved > 0.003
        } else if step > l.seen {
            l.doubt = if (moved > 0.003) == l.walks { 0 } else { l.doubt + 1 };
            // A real stride is seen at once, a nudge only when it goes on.
            if l.doubt >= if l.walks { STILL } else { 2 } || !l.walks && moved > 0.05 {
                (l.walks, l.doubt) = (!l.walks, 0)
            }
        }
        l.walks
    }
    /// The bearing it shows, and how far it turned since the last step. It makes `share` of the way in one step.
    pub fn turn(&mut self, id: u32, yaw: f32, share: f32, step: u32) -> (f32, f32) {
        let l = self.last(id, yaw, step);
        if step > l.seen {
            l.old = l.yaw;
            l.yaw += (crate::math::rem_euclid(yaw - l.yaw + PI, TAU) - PI) * share
        }
        (l.yaw, l.yaw - l.old)
    }
    pub fn note(&mut self, id: u32, hero: bool, pose: f32, step: u32, lands: bool) -> f32 {
        let mark = if lands { LANDS } else { 0 };
        let l = self.row(id, Last::new(step, 0.));
        if l.pose < 0. {
            (l.pose, l.seen, l.long) = (pose, step, 0);
            return mark as f32 * UNIT;
        }
        let (was, now) = (clip(l.pose, hero), clip(pose, hero));
        // The end of a swing is not quite its beginning.
        let again = was == 1 && now == 1 && pose < l.pose - 0.25;
        if step > l.seen && (was != now || again) {
            // Caught in the middle of a change it goes on from the pose that shows most.
            let halfway = l.long > 0 && (step - l.since) * 2 < l.long;
            (l.from, l.since) = (if halfway { l.from } else { l.pose }, step);
            l.long = if now == 1 && !again || now > 3 { 2 } else { 4 }
        }
        (l.pose, l.seen) = (pose, step);
        let code = match (l.long, step - l.since.min(step)) {
            (2, 0) => 1,
            (2, 1) => 2,
            (4, n @ 0..4) => 3 + n,
            _ => return mark as f32 * UNIT,
        };
        ((l.from * 8.) as u32 * 16 + mark + code) as f32 * UNIT
    }
}
/// Whether the note of a row says that a blow lands in this step.
pub fn lands(note: f32) -> bool {
    (note / UNIT + 0.5) as u32 & LANDS != 0
}
#[test]
fn a_body_turns_the_short_way_and_a_nudge_is_no_stride() {
    let mut b = Blend::default();
    b.begin(1, 5);
    let mut at = |yaw, moved, step| {
        let walks = b.strides(1, yaw, moved, step);
        let (yaw, turned) = b.turn(1, yaw, 0.5, step);
        b.note(1, false, if walks { 3. } else { 63. }, step, false);
        (yaw, turned, walks)
    };
    assert_eq!(at(3., 0., 5), (3., 0., false));
    let (yaw, turned, walks) = at(-3., 0.01, 6);
    assert!(yaw > 3. && turned > 0. && turned < 0.2 && !walks);
    assert!(!at(-3., 0., 7).2);
    assert!(at(-3., 0.09, 8).2);
    assert!(at(-3., 0., 9).2 && at(-3., 0., 10).2 && at(-3., 0., 11).2);
    assert!(!at(-3., 0., 12).2);
}
#[test]
fn a_change_of_clip_fades_once_and_a_steady_one_never() {
    let mut b = Blend::default();
    b.begin(2, 5);
    let read = |v: f32| {
        let n = (v / UNIT + 0.5) as u32;
        (n / 16, n % 8)
    };
    assert_eq!(read(b.note(1, false, 63., 5, false)), (0, 0));
    assert_eq!(read(b.note(1, false, 63.5, 6, false)), (0, 0));
    let first = b.note(1, false, 31., 7, true);
    assert!(lands(first));
    assert_eq!(read(first), (508, 1));
    assert_eq!(read(b.note(1, false, 32., 8, false)), (508, 2));
    assert_eq!(read(b.note(1, false, 33., 9, false)), (0, 0));
    // Turned away again at once it still leaves the pose that showed most.
    assert_eq!(read(b.note(1, false, 63., 10, false)), (264, 3));
    assert_eq!(read(b.note(1, false, 31., 11, false)), (264, 1));
    // The widest frame of a skill keeps its place in the number.
    b.note(2, true, 139.875, 5, false);
    assert_eq!(read(b.note(2, true, 5., 6, false)), (1119, 3));
}
#[test]
fn every_body_keeps_its_row_when_others_fall_arrive_or_change_places() {
    let mut b = Blend::default();
    let mut ids: Vec<u32> = (1..400).collect();
    let mut poses = BTreeMap::new();
    let mut slots = BTreeMap::new();
    for step in 5..60 {
        b.begin(ids.len(), step);
        let mut occupied = std::collections::BTreeSet::new();
        for &id in &ids {
            assert_eq!(b.last(id, 0., step).pose, *poses.get(&id).unwrap_or(&-1.), "body {id} in step {step}");
            b.note(id, false, (id * step % 60) as f32, step, false);
            assert!(occupied.insert(b.slot()));
            assert_eq!(b.slot(), *slots.entry(id).or_insert(b.slot()));
            poses.insert(id, (id * step % 60) as f32);
        }
        assert!(b.rows.len() <= ids.len() + ids.len() / 4 + 66);
        ids.retain(|id| id % 57 != step % 57);
        ids.extend([1000 + 2 * step, 1001 + 2 * step]);
        ids.swap(3, step as usize);
    }
    // A match that was wound back begins anew.
    b.begin(ids.len(), 7);
    assert!(b.rows.is_empty() && b.places.is_empty());
}
