//! The father's hands charge the ruby. The client remembers the road each marked body actually took.
use super::{Body, Kit, P, laments};
use crate::deeds::horde::{Technique, Verse};

/// A dial, followed by four pairs of positions per row. Keep the stroke in the verse even if the father falls.
fn dial(k: &mut Kit, act: &Technique, foot: P, field: P, t: f32, past: &[(P, P)], struck: bool) {
    let [wind, .., hit] = act.events.as_slice() else { return };
    if k.borrowed.remaining() < 1 + past.len().div_ceil(4) {
        return;
    }
    let mut row = [0.; 16];
    row[1..5].copy_from_slice(&[foot.0, foot.1, field.0, field.1]);
    row[5..10].copy_from_slice(&[t, wind.time, hit.time, hit.stop, wind.r]);
    row[10] = f32::from(struck);
    row[11] = past.len() as f32;
    k.borrowed.push(row);
    for group in past.chunks(4) {
        let mut points = [0.; 16];
        for (out, &(now, then)) in points.as_chunks_mut::<4>().0.iter_mut().zip(group) {
            *out = [now.0, now.1, then.0, then.1];
        }
        k.borrowed.push(points)
    }
}

pub fn cast(b: &Body, k: &mut Kit, st: &super::Stance) {
    let [wind, .., hit] = b.act.events.as_slice() else { return };
    if st.t >= hit.time {
        return;
    }
    laments::brim(k, b, b.s / hit.time, 0.35);
    if st.t >= wind.time {
        dial(k, b.act, st.p, st.p.along(st.yaw, st.reach), b.s, &st.past, false);
    }
}

pub fn returned(k: &mut Kit, v: &Verse, act: &Technique, age: f32) {
    let Some(hit) = act.events.last() else { return };
    const FRAGMENTS: f32 = 0.56;
    if age < hit.stop + FRAGMENTS {
        dial(k, act, v.p.along(v.yaw, -v.reach), v.p, hit.time + age, &[], true);
    }
}

#[test]
fn one_clock_across_the_verse_and_no_truncated_path() {
    let (r, _) = crate::tests::setup();
    let kin = r.legion.kin.iter().find(|k| k.id == "father").unwrap();
    let mut g = crate::deeds::tests::staged(&r, kin.unit, Some(3));
    let mut kit = Kit::default();
    let mut scene = crate::deeds::Scene::default();
    let mut wind = false;
    let mut stroke = None;
    for _ in 0..100 {
        g.step(&r);
        g.s.scene(&r, &mut scene);
        kit.begin([0.; 3], 0., 0., 0.);
        super::draw(&mut kit, &scene.camp, scene.step, &r.legion, 0.);
        let rows = &kit.borrowed.rows;
        if let Some(first) = stroke
            && scene.step - first >= 26
        {
            assert!(rows.is_empty());
            return;
        }
        if let Some(row) = rows.first() {
            assert_eq!(&row[6..10], &[0.5, 2.05, 0.7, 4.4]);
            assert_eq!(rows.len(), 1 + (row[11] as usize).div_ceil(4));
            if row[10] == 0. {
                assert!(stroke.is_none());
                wind |= row[11] > 0.;
            } else if stroke.is_none() {
                assert!(wind);
                assert_eq!(row[5], row[7]);
                stroke = Some(scene.step);
            }
        }
    }
    panic!("rewind did not finish")
}
