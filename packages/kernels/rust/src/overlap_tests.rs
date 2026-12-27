use super::*;

#[test]
fn stable_cells_live_queries_and_empty_rebuild() {
    // SAFETY: take sole ownership of a new kernel. 33 cells leave a short final block.
    let mut k = unsafe { Box::from_raw(overlap_new(33, 1, 2.0, 0.0, 0.0, 6, 1.0)) };
    k.qx[..6].copy_from_slice(&[65.5, 1.5, 0.25, 65.75, -2.0, 69.0]);
    k.rad.fill(0.5);
    overlap_index(&mut k, 6);
    assert_eq!(&k.list[..6], &[1, 2, 4, 0, 3, 5]);
    assert_eq!(k.start[0], 0);
    assert!(k.start[1..33].iter().all(|&n| n == 3));
    assert_eq!(k.start[33], 6);
    k.qx[1] = 65.25;
    k.qx[0] = f32::NAN;
    k.rad[3] = -1.0;
    assert_eq!(overlap_run(&mut k, 6, 5), 5);
    assert_eq!(&k.at[..6], &[0, 0, 1, 1, 1, 1]);
    assert_eq!(k.hits[0], 0);
    assert_eq!(k.sx[0], 1.5);
    overlap_index(&mut k, 0);
    assert!(k.start.iter().all(|&n| n == 0));
}

#[test]
fn a_full_buffer_leaves_the_first_unanswered_body_to_the_grid() {
    // SAFETY: take sole ownership of a new kernel.
    let mut k = unsafe { Box::from_raw(overlap_new(1, 1, 2.0, 0.0, 0.0, 16, 1.0)) };
    k.rad.fill(1.0);
    overlap_index(&mut k, 16);
    assert_eq!(overlap_run(&mut k, 16, 16), 8);
    assert_eq!(k.at[8], 8 * 15);
    assert_eq!(&k.hits[..15], &(1..16).collect::<Vec<u32>>());
}

#[test]
fn wide_queries_match_narrow_queries_across_partial_rows() {
    // SAFETY: take sole ownership of a new kernel.
    let mut k = unsafe { Box::from_raw(overlap_new(13, 3, 2.0, 0.0, 0.0, 197, 0.8)) };
    for i in 0..197 {
        k.qx[i] = (i % 53) as f32 * 0.46;
        k.qz[i] = (i / 53) as f32;
        k.rad[i] = if i % 13 == 0 { -1.0 } else { 0.33 };
    }
    overlap_index(&mut k, 197);
    k.qx[8] = f32::NAN;
    assert_eq!(overlap_run(&mut k, 197, 193), 193);
    let n = k.at[193] as usize;
    assert!(n > 160);
    let expected = (k.at.clone(), k.hits[..n].to_vec(), k.depth[..n].to_vec());
    for step in [overlaps::<4>, overlaps::<WIDE_RUN>] {
        k.hits.fill(0);
        k.depth.fill(0.0);
        assert_eq!(step(&mut k, 193, false), 193);
        assert_eq!(k.at, expected.0);
        assert_eq!(k.hits[..n], expected.1);
        assert_eq!(k.depth[..n], expected.2);
    }
}

#[test]
fn reverse_batches_keep_indices_depth_and_neighbours_across_refills() {
    const N: usize = 63;
    // SAFETY: take sole ownership of a new kernel.
    let mut k = unsafe { Box::from_raw(overlap_new(1, 1, 2.0, 0.0, 0.0, N, 1.0)) };
    for i in 0..N {
        k.qx[i] = i as f32 * 0.01;
        k.rad[i] = if i == 3 { -1.0 } else { 0.4 };
    }
    overlap_index(&mut k, N);
    k.qx[17] = f32::NAN;
    let mut top = N;
    let mut batches = 0;
    while top > 0 {
        let rows = overlap_back(&mut k, N, top, top == N);
        assert!(rows > 0);
        batches += 1;
        for row in 0..rows {
            let i = top - row - 1;
            let mut pos = k.at[row] as usize;
            if i != 17 && i != 3 {
                for j in (0..N).filter(|&j| j != i && j != 3) {
                    let d = (k.sx[i] - k.sx[j]).abs() + APART;
                    assert_eq!(k.hits[pos] as usize, j);
                    assert_eq!(k.depth[pos], (0.8 - d) / d);
                    pos += 1;
                }
            }
            assert_eq!(k.at[row + 1] as usize, pos);
        }
        top -= rows;
    }
    assert!(batches > 4);
}
