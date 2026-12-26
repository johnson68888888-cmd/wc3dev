//! Fractal simplex noise over a grid of cell centres, bit for bit the numbers of @wc3dev/core fbm3 (noise.ts): same
//! permutation, same order of every sum. Two cells at a time (WebAssembly SIMD, f64x2).

/// The permutation of noise.ts (its PERM, from the seed 1337).
#[rustfmt::skip]
const PERM: [u8; 256] = [
    238, 184, 179, 185, 206, 6, 115, 50, 64, 232, 152, 76, 233, 174, 28, 199, 106, 0, 156, 235, 122, 123, 159,
    138, 23, 38, 100, 66, 18, 35, 88, 145, 218, 249, 77, 119, 146, 97, 170, 203, 31, 173, 42, 139, 210, 16, 71,
    81, 140, 128, 36, 91, 90, 130, 168, 244, 19, 89, 207, 57, 40, 236, 157, 253, 3, 212, 118, 102, 133, 125, 92,
    39, 200, 220, 107, 254, 177, 37, 1, 24, 13, 75, 72, 5, 126, 117, 182, 61, 70, 163, 11, 161, 209, 112, 127,
    79, 34, 246, 248, 21, 116, 86, 195, 137, 142, 85, 171, 113, 63, 186, 214, 73, 158, 132, 12, 217, 189, 228,
    219, 190, 197, 44, 194, 187, 243, 87, 56, 227, 14, 176, 149, 53, 188, 237, 165, 94, 22, 80, 151, 183, 224,
    17, 204, 148, 15, 208, 60, 68, 164, 245, 103, 83, 240, 74, 4, 9, 172, 129, 78, 160, 29, 230, 175, 147, 193,
    211, 216, 58, 82, 99, 181, 166, 144, 180, 213, 55, 191, 154, 201, 226, 239, 109, 110, 242, 202, 225, 155,
    234, 33, 10, 251, 114, 101, 104, 143, 196, 215, 223, 65, 51, 26, 25, 52, 32, 8, 141, 198, 222, 98, 93, 120,
    62, 121, 69, 54, 30, 2, 59, 84, 231, 124, 7, 178, 45, 229, 41, 153, 27, 43, 167, 169, 250, 67, 105, 241, 255,
    20, 150, 221, 135, 192, 49, 96, 111, 46, 252, 247, 134, 136, 131, 95, 108, 162, 205, 48, 47,
];
/// Corner offsets (i1, j1, k1, i2, j2, k2) by the bits x >= y, y >= z, x >= z.
const ORDER: [[u8; 6]; 8] = [
    [0, 0, 1, 0, 1, 1], // x < y < z
    [0, 0, 1, 1, 0, 1], // z > x >= y
    [0, 1, 0, 0, 1, 1], // y >= z > x
    [0; 6],
    [0; 6],
    [1, 0, 0, 1, 0, 1], // x >= z > y
    [0, 1, 0, 1, 1, 0], // y > x >= z
    [1, 0, 0, 1, 1, 0], // x >= y >= z
];
const GX: [f64; 12] = [1., -1., 1., -1., 1., -1., 1., -1., 0., 0., 0., 0.];
const GY: [f64; 12] = [1., 1., -1., -1., 0., 0., 0., 0., 1., -1., 1., -1.];
const GZ: [f64; 12] = [0., 0., 0., 0., 1., 1., -1., -1., 1., 1., -1., -1.];
const F3: f64 = 1.0 / 3.0;
const G3: f64 = 1.0 / 6.0;

/// Two lanes; each operation maps to one f64x2 instruction.
type V = [f64; 2];
#[inline(always)]
fn v(f: impl Fn(usize) -> f64) -> V {
    [f(0), f(1)]
}

#[inline(always)]
fn corner(g: [usize; 2], x: V, y: V, z: V) -> V {
    v(|l| {
        let t = (0.6 - x[l] * x[l] - y[l] * y[l] - z[l] * z[l]).max(0.0);
        let t = t * t;
        t * t * (GX[g[l]] * x[l] + GY[g[l]] * y[l] + GZ[g[l]] * z[l])
    })
}

/// noise3 at two points.
#[inline(always)]
fn noise3(x: V, y: V, z: V) -> V {
    let s = v(|l| (x[l] + y[l] + z[l]) * F3);
    let i = v(|l| (x[l] + s[l]).floor());
    let j = v(|l| (y[l] + s[l]).floor());
    let k = v(|l| (z[l] + s[l]).floor());
    let t = v(|l| (i[l] + j[l] + k[l]) * G3);
    let x0 = v(|l| x[l] - (i[l] - t[l]));
    let y0 = v(|l| y[l] - (j[l] - t[l]));
    let z0 = v(|l| z[l] - (k[l] - t[l]));
    let mut g = [[0usize; 2]; 4];
    let mut o = [[0.0; 2]; 6];
    for l in 0..2 {
        let code = (x0[l] >= y0[l]) as usize | ((y0[l] >= z0[l]) as usize) << 1 | ((x0[l] >= z0[l]) as usize) << 2;
        let [i1, j1, k1, i2, j2, k2] = ORDER[code];
        let (ii, jj, kk) = (i[l] as i32 as u8, j[l] as i32 as u8, k[l] as i32 as u8);
        let grad = |di: u8, dj: u8, dk: u8| {
            let p = |a: u8, d: u8, q: u8| PERM[a.wrapping_add(d).wrapping_add(q) as usize];
            (p(ii, di, p(jj, dj, PERM[kk.wrapping_add(dk) as usize])) % 12) as usize
        };
        g[0][l] = grad(0, 0, 0);
        g[1][l] = grad(i1, j1, k1);
        g[2][l] = grad(i2, j2, k2);
        g[3][l] = grad(1, 1, 1);
        for (d, &b) in o.iter_mut().zip(&ORDER[code]) {
            d[l] = b as f64;
        }
    }
    let n0 = corner(g[0], x0, y0, z0);
    let at = |p: V, d: V, m: f64| v(|l| p[l] - d[l] + m * G3);
    let n1 = corner(g[1], at(x0, o[0], 1.0), at(y0, o[1], 1.0), at(z0, o[2], 1.0));
    let n2 = corner(g[2], at(x0, o[3], 2.0), at(y0, o[4], 2.0), at(z0, o[5], 2.0));
    let one = [1.0; 2];
    let n3 = corner(g[3], at(x0, one, 3.0), at(y0, one, 3.0), at(z0, one, 3.0));
    v(|l| 32.0 * (n0[l] + n1[l] + n2[l] + n3[l]))
}

/// fbm3((x + ox) * freq, y, (z + oz) * freq, octaves) at the centre (x, z) of every cell of an n × n map of 1 m
/// cells around the origin, into `out` (n² values, row by row; n is even).
#[unsafe(no_mangle)]
pub extern "C" fn fbm_grid(n: usize, ox: f64, oz: f64, y: f64, freq: f64, octaves: u32, out: *mut f64) {
    // SAFETY: JS passes a block of n² f64 from mem_alloc
    let out = unsafe { std::slice::from_raw_parts_mut(out, n * n) };
    let half = (n / 2) as f64;
    for (iz, row) in out.chunks_exact_mut(n).enumerate() {
        let z = [(iz as f64 - half + 0.5 + oz) * freq; 2];
        let (pairs, _) = row.as_chunks_mut::<2>();
        for (ix, cell) in pairs.iter_mut().enumerate() {
            let x = v(|l| ((2 * ix + l) as f64 - half + 0.5 + ox) * freq);
            let (mut a, mut f, mut s) = (0.5, 1.0, [0.0; 2]);
            for _ in 0..octaves {
                let h = noise3(v(|l| x[l] * f), [y * f; 2], v(|l| z[l] * f));
                s = v(|l| s[l] + a * h[l]);
                f *= 2.03;
                a *= 0.5;
            }
            *cell = s;
        }
    }
}
