//! Check projection, shadows, tint and per-body detail at the boundaries of a moving view.
use super::*;

fn camera() -> Camera {
    Camera {
        eye: [0.; 3],
        right: Vec3::X.to_array(),
        up: Vec3::Y.to_array(),
        back: Vec3::Z.to_array(),
        sun: [1., 1., 0.],
        lens: [1., 0.5, 3000.],
        near: 0.45,
        far: 530.,
        fine: 37.,
        pad: 0.,
        awakened: false,
    }
}

fn body(x: f32, y: f32, z: f32, id: usize) -> [f32; 16] {
    let mut row = [0.; 16];
    row[3] = x;
    row[5] = 1.;
    row[7] = y;
    row[11] = z;
    row[12] = id as f32;
    row[15] = 512. * 3. + 6.5;
    row
}

#[test]
fn every_visible_body_has_one_color_and_one_shadow_even_at_the_four_edges() {
    let mut crowd = Crowd::default();
    let mut cam = camera();
    let forward = Vec3::new(0.6, -0.65, -0.5).normalize();
    let right = forward.cross(Vec3::Y).normalize();
    let up = right.cross(forward);
    cam.right = right.to_array();
    cam.up = up.to_array();
    cam.back = (-forward).to_array();
    crowd.look(cam);
    let mut rows = vec![];
    for z in [5., 36., 60., 130., 530.] {
        for x in -8..=8 {
            for y in -4..=4 {
                let at = (forward + (right * x as f32 + up * y as f32) / 8.) * z;
                rows.push(body(at.x, at.y, at.z, rows.len()));
            }
        }
    }
    let slots: Vec<_> = (0..rows.len() as u32).collect();
    assert!(!crowd.split(rows.as_flattened(), &slots, 2., 4));
    let mut colors = vec![0; rows.len()];
    let mut shadows = colors.clone();
    for (band, list) in crowd.lists.iter().enumerate() {
        for row in list {
            let i = row[12] as usize;
            assert_eq!(*row, tinted(rows[i], i));
            colors[i] += usize::from(band < 3);
            shadows[i] += usize::from(band != 0);
            if band < 3 && Vec3::new(row[3], row[7], row[11]).length() <= 37. {
                assert_eq!(band, 0);
            }
        }
    }
    assert!(colors.iter().chain(&shadows).all(|&n| n == 1));
}

#[test]
fn partial_pose_rewind_mountain_shadow_and_light_from_an_awakened_hero() {
    let mut crowd = Crowd::default();
    crowd.terrain(&[-20., 0., 8.]);
    crowd.look(camera());
    let mut rows = [
        body(-21., 0., -20., 0),
        body(-31., 0., -20., 1),
        body(36., 0., -20., 2),
        body(-26., 0., -20., 3),
        body(80., 0., -20., 4),
        body(0., 0., 30., 5),
        body(0., 0., -600., 6),
    ];
    rows[1][13] = 12.;
    let slots = [0, 1, 2, 3, 4, 5, 6];
    let ids = |list: &[[f32; 16]]| list.iter().map(|r| r[12] as usize).collect::<Vec<_>>();
    assert!(!crowd.split(rows.as_flattened(), &slots, 2., 4));
    assert_eq!(ids(&crowd.lists[0]), [0, 1]);
    assert_eq!(ids(&crowd.lists[3]), [0, 1, 2]);
    assert_eq!(crowd.lists[0][0][15], rows[0][15] + 16.);
    assert_eq!(crowd.lists[3][2][15], rows[2][15] + 48.);
    crowd.look(Camera { awakened: true, ..camera() });
    crowd.split(rows.as_flattened(), &slots, 2., 4);
    assert_eq!(ids(&crowd.lists[3]), [0, 1, 2, 3]);
}

#[test]
fn no_popping_at_either_threshold_when_neighbors_leave() {
    let mut crowd = Crowd::default();
    crowd.look(camera());
    let pair = [body(0., 0., -36., 0), body(0., 0., -100., 1)];
    crowd.split(pair.as_flattened(), &[4, 11], 2., 4);
    for i in 0..50 {
        let delta = if i % 2 == 0 { 0.1 } else { -0.1 };
        let positions = [body(0., 0., -6000. / HORIZON_PX + delta, 1), body(0., 0., -37. + delta, 0)];
        crowd.split(positions.as_flattened(), &[11, 4], 2., 4);
        assert_eq!(crowd.lists[2][0][12], 1.);
        assert_eq!(crowd.lists[0][0][12], 0.);
    }
    for (id, depth) in [(11, 85.), (4, 39.), (11, 92.), (4, 37.5)] {
        crowd.split(&body(0., 0., -depth, 0), &[id], 2., 4);
        assert_eq!(crowd.lists[1].len(), 1);
    }
    crowd.split(&body(0., 0., -37., 0), &[11], 2., 4);
    assert_eq!(crowd.lists[0].len(), 1);
}

#[test]
fn render_scale_and_body_scale_change_pixel_size_but_never_demote_a_close_body() {
    let mut crowd = Crowd::default();
    let mut rows = [body(0., 0., -60., 0), body(0., 0., -60., 1), body(0., 0., -30., 2)];
    rows[1][5] = 2.;
    rows[2][5] = 0.5;
    crowd.look(camera());
    crowd.split(rows.as_flattened(), &[0, 1, 2], 2., 4);
    assert_eq!(crowd.lists.each_ref().map(Vec::len), [1, 2, 0, 1, 0]);
    crowd.look(Camera { lens: [1., 0.5, 1500.], ..camera() });
    crowd.split(rows.as_flattened(), &[0, 1, 2], 2., 4);
    assert_eq!(crowd.lists.each_ref().map(Vec::len), [1, 1, 1, 1, 0]);
    assert_eq!(crowd.lists[2][0][12], 0.);
    crowd.split(rows.as_flattened(), &[0, 1, 2], 2., 3);
    assert_eq!(crowd.lists.each_ref().map(Vec::len), [3, 0, 0, 0, 0]);
}

#[test]
fn only_an_entire_visible_distant_batch_can_bypass_the_split() {
    let mut crowd = Crowd::default();
    crowd.look(Camera { eye: [0., 100., 0.], ..camera() });
    let mut rows = [body(-80., 100., -120., 0), body(95., 100., -111., 1)];
    assert!(crowd.split(rows.as_flattened(), &[1, 3], 2., 4));
    rows[1][3] = 200.;
    assert!(!crowd.split(rows.as_flattened(), &[1, 3], 2., 4));
    assert_eq!(crowd.lists[2].len(), 1);
    rows[1] = body(0., 100., -20., 1);
    assert!(!crowd.split(rows.as_flattened(), &[1, 3], 2., 4));
    assert_eq!(crowd.lists[0].len(), 1);
}

#[test]
fn the_second_row_has_one_shadow_and_retains_detail_on_zoom_boundary() {
    let mut crowd = Crowd::default();
    crowd.look(camera());
    let mut rows = [body(0., 0., -14., 0), body(0., 0., -25., 1), body(0., 0., -20., 2)];
    rows[2][5] = 2.;
    let slots = [1, 5, 8];
    crowd.split(rows.as_flattened(), &slots, 2., BANDS);
    assert_eq!(crowd.lists.each_ref().map(Vec::len), [2, 0, 0, 3, 1]);
    assert_eq!(crowd.lists[4][0], crowd.lists[3][1]);
    for (z, front) in [(15.7, true), (16.7, false), (15.7, false), (15.4, true)] {
        crowd.split(&body(0., 0., -z, 0), &[1], 2., BANDS);
        assert_eq!(crowd.lists[0].len(), usize::from(front));
        assert_eq!(crowd.lists[4].len(), usize::from(!front));
        assert_eq!(crowd.lists[3].len(), 1);
    }
}
