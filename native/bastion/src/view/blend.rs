//! Clips flow into one another. A body that changes its clip keeps the frame it leaves for two or four steps, and the
//! shader (actor.gdshader) lets go of it. It also turns instead of jumping to its new bearing, and somebody the crowd
//! jostles does not fall out of his stride or into it with every push. One small number beside the matrix carries that frame, so a row stays as long
//! as it was. In a crowd of thousands nobody sees the change: there only the heroes are followed.
use std::{
    collections::BTreeMap,
    f32::consts::{PI, TAU},
};
/// Up to this many bodies everybody is followed.
const CROWD: usize = 4000;
/// Steps without a stride after which a walker stands.
const STILL: u32 = 4;
/// Small enough to leave the matrix as good as untouched.
const UNIT: f32 = 1e-7;
/// The number also says that a blow lands, for the ear.
const LANDS: u32 = 8;
#[derive(Clone, Copy)]
struct Last {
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
        Self { seen: step, pose: -1., from: 0., since: 0, long: 0, yaw, old: yaw, walks: false, doubt: 0 }
    }
}
#[derive(Default)]
pub struct Blend {
    all: BTreeMap<u32, Last>,
    everybody: bool,
}
/// Past the four common clips a hero's skills have twenty frames each. Others go on in clips of their own length.
fn clip(pose: f32, hero: bool) -> u32 {
    let n = (pose / 20.) as u32;
    if hero { n } else { n.min(4) }
}
impl Blend {
    pub fn begin(&mut self, bodies: usize, step: u32) {
        self.everybody = bodies <= CROWD;
        // Another match, or one that was wound back.
        if self.all.values().next().is_some_and(|l| l.seen > step) {
            self.all.clear()
        }
        if self.all.len() > 2 * bodies + 64 {
            self.all.retain(|_, l| l.seen + 4 >= step)
        }
    }
    fn last(&mut self, id: u32, yaw: f32, step: u32) -> &mut Last {
        let l = self.all.entry(id).or_insert(Last::new(step, yaw));
        if l.seen + 3 < step {
            *l = Last::new(step, yaw)
        }
        l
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
        let l = self.all.entry(id).or_insert(Last::new(step, 0.));
        if l.pose < 0. || !hero && !self.everybody {
            (l.pose, l.seen, l.long) = (pose, step, 0);
            return mark as f32 * UNIT;
        }
        let (was, now) = (clip(l.pose, hero), clip(pose, hero));
        // The end of a swing is not quite its beginning.
        let again = was == 1 && now == 1 && pose < l.pose - 9.;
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
