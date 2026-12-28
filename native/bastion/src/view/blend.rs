//! Clips flow into one another. A body that changes its clip keeps the frame it leaves for two or three steps, and the
//! shader (actor.gdshader) lets go of it. One small number beside the matrix carries that frame, so a row stays as long
//! as it was. In a crowd of thousands nobody sees the change: there only the heroes are followed.
use std::collections::BTreeMap;
/// Up to this many bodies everybody is followed.
const CROWD: usize = 1500;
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
    pub fn note(&mut self, id: u32, hero: bool, pose: f32, step: u32, lands: bool) -> f32 {
        let mark = if lands { LANDS } else { 0 };
        if !hero && !self.everybody {
            return mark as f32 * UNIT;
        }
        let new = Last { seen: step, pose, from: 0., since: 0, long: 0 };
        let l = self.all.entry(id).or_insert(new);
        if l.seen + 3 < step {
            *l = new
        }
        let (was, now) = (clip(l.pose, hero), clip(pose, hero));
        // The end of a swing is not quite its beginning.
        let again = was == 1 && now == 1 && pose < l.pose - 9.;
        if step > l.seen && (was != now || again) {
            (l.from, l.since) = (l.pose, step);
            l.long = if now == 1 && !again || now > 3 { 2 } else { 3 }
        }
        (l.pose, l.seen) = (pose, step);
        let code = match (l.long, step - l.since.min(step)) {
            (2, 0) => 1,
            (2, 1) => 2,
            (3, 0) => 3,
            (3, 1) => 4,
            (3, 2) => 5,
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
    // The widest frame of a skill keeps its place in the number.
    b.note(2, true, 139.875, 5, false);
    assert_eq!(read(b.note(2, true, 5., 6, false)), (1119, 3));
}
