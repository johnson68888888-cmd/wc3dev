"""Unwrap reduced fur and project the dense material in the bind pose. Called by fur-atlas.mjs."""
import sys
from pathlib import Path

import igl
import numpy as np
import xatlas
from PIL import Image
from scipy.ndimage import distance_transform_edt, map_coordinates

folder = Path(sys.argv[1])


def read(name, width=3, dtype=np.float32):
    return np.fromfile(folder / name, dtype).reshape(-1, width)


def unit(v):
    return v / np.maximum(np.linalg.norm(v, axis=1, keepdims=True), 1e-10)


def blend(attr, faces, weights):
    return np.einsum("ijk,ij->ik", attr[faces], weights)


def basis(positions, normals, tex, faces, weights):
    i, j, k = faces.T
    u, v = (tex[j] - tex[i]).T
    s, t = (tex[k] - tex[i]).T
    sign = np.where(u * t < s * v, -1., 1.)[:, None]
    n = unit(blend(normals, faces, weights))
    tx = ((positions[j] - positions[i]) * t[:, None] - (positions[k] - positions[i]) * v[:, None]) * sign
    x = unit(tx - n * np.sum(n * tx, axis=1, keepdims=True))
    return np.stack((x, np.cross(n, x) * sign, n), axis=1)


def unwrap(positions, low, size):
    # Parameterize just the retained vertices. Splits duplicate all original attributes in the caller.
    used, remap = np.unique(low.ravel(), return_inverse=True)
    atlas = xatlas.Atlas()
    atlas.add_mesh(positions[used], remap.reshape(-1, 3).astype(np.uint32))
    pack = xatlas.PackOptions()
    pack.resolution = size
    pack.padding = 4
    atlas.generate(pack_options=pack)
    mapping, faces, uv = atlas[0]
    original = used[mapping]
    assert atlas.atlas_count == 1 and np.array_equal(original[faces], low)
    faces.astype(np.uint32).tofile(folder / "faces")
    original.tofile(folder / "mapping")
    uv.tofile(folder / "tex")
    return faces, original, uv


def pixels(uv, faces, size):
    # Barycentric rasterization with per-chart gutters filled after all projections.
    tri = uv[faces] * size - 0.5
    face = np.full((size, size), -1, dtype=np.int32)
    weights = np.empty((size, size, 3), dtype=np.float32)
    lo = np.maximum(0, np.ceil(tri.min(axis=1)).astype(int))
    hi = np.minimum(size, np.floor(tri.max(axis=1)).astype(int) + 1)
    for f, (a, b, c) in enumerate(tri):
        u, v = b - a
        s, t = c - a
        det = u * t - s * v
        if abs(det) < 1e-9:
            continue
        i, j = lo[f]
        m, n = hi[f]
        x = np.arange(i, m) - a[0]
        y = np.arange(j, n)[:, None] - a[1]
        p = (x * t - y * s) / det
        q = (y * u - x * v) / det
        valid = (p >= 0) & (q >= 0) & (p + q <= 1)
        face[j:n, i:m][valid] = f
        weights[j:n, i:m][valid] = np.stack((1 - p - q, p, q), axis=2)[valid]
    return face, weights


def transfer(samples, point, frame, high, positions, normals, original_uv):
    _, index, closest = igl.point_mesh_squared_distance(point, positions, high)
    hits = high[index]
    a, b, c = hits.T
    w = igl.barycentric_coordinates(closest, positions[a], positions[b], positions[c])
    uv = blend(original_uv, hits, w)
    coords = (uv[:, ::-1] * samples[0].shape[:2] - 0.5).T
    result = []
    for image in samples:
        channels = (map_coordinates(src, coords, order=1, mode="nearest") for src in image.transpose(2, 0, 1))
        result.append(np.column_stack(list(channels)))
    source = basis(positions, normals, original_uv, hits, w)
    world = np.einsum("nij,ni->nj", source, result[0] / 127.5 - 1)
    local = np.einsum("nij,nj->ni", frame, world)
    local[:, :2] *= 0.72
    local[:, 2] = np.maximum(local[:, 2], 0.62)
    result[0] = np.clip((unit(local) + 1) * 127.5, 0, 255).round().astype(np.uint8)
    return result


def coat_normals(positions, faces, mapping):
    # Fur tufts overlap. A smooth coat frame keeps the retained tip normals from shading entire clumps black.
    from scipy.spatial import cKDTree

    mesh = positions[mapping]
    tri = mesh[faces]
    area_normals = np.cross(tri[:, 1] - tri[:, 0], tri[:, 2] - tri[:, 0])
    centres = tri.mean(axis=1)
    distance, index = cKDTree(centres).query(mesh, k=24)
    radius = np.ptp(positions, axis=0).max() * 0.009
    weights = np.exp(-0.5 * np.square(distance / radius))
    return unit(np.einsum("ij,ijk->ik", weights, area_normals[index]))


def bake():
    samples = [np.asarray(Image.open(folder / f"{i}.png").convert("RGB")) for i in range(3)]
    size = samples[0].shape[0]
    assert all(im.shape == (size, size, 3) for im in samples)
    positions = read("POSITION")
    low = read("low", 3, np.uint32)
    faces, mapping, uv = unwrap(positions, low, size)
    positions = positions.astype(np.float64)
    normals = read("NORMAL")
    coat = coat_normals(positions, faces, mapping)
    coat.astype(np.float32).tofile(folder / "coat")
    original_uv = read("TEXCOORD_0", 2)
    high = read("high", 3, np.uint32).astype(np.int64)
    # Skip the tiny triangles connecting distant UV islands and degenerate faces at fur tips.
    high = high[np.ptp(original_uv[high], axis=1).max(axis=1) < 0.045]
    high = high[igl.doublearea(positions, high) > 1e-12]
    face, weights = pixels(uv, faces, size)
    y, x = np.where(face >= 0)
    assert len(y) > size * size * 0.18
    dest = [np.empty_like(im) for im in samples]
    for i in range(0, len(x), 180000):
        at = y[i:i + 180000], x[i:i + 180000]
        local = faces[face[at]]
        w = weights[at]
        points = blend(positions, mapping[local], w)
        frame = basis(positions[mapping], coat, uv, local, w)
        points += frame[:, 2] * (np.ptp(positions, axis=0).max() * 0.0025)
        for image, rgb in zip(dest, transfer(samples, points, frame, high, positions, normals, original_uv)):
            image[at] = rgb
    near = distance_transform_edt(face < 0, return_distances=False, return_indices=True)
    for i, image in enumerate(dest):
        Image.fromarray(image[tuple(near)]).save(folder / f"{i}.png", compress_level=2)


bake()
