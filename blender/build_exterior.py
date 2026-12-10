"""
Builds the V8's outer casing in Blender and exports it for the website.

    blender --background --factory-startup --python blender/build_exterior.py -- \
        public/models/engine-exterior.glb [preview.png]

Everything here is modelled in the website's coordinates (three.js: Y up,
Z = along the crankshaft, front = +Z) inside a root that converts to
Blender's Z-up, so the exported model lines up exactly with the moving
parts drawn in code. The numbers below must match src/engine/kinematics.js
and src/engine/layout.js.
"""

import math
import sys

import bmesh
import bpy
from mathutils import Matrix, Vector

# ---------------------------------------------------------------------------
# Engine layout (keep in sync with kinematics.js / layout.js)
# ---------------------------------------------------------------------------
CRANK_Y = 1.2
DECK_Y = 3.65  # CRANK_Y + CRANK_R + ROD_L + PIN_TO_CROWN + CLEARANCE
SLICE_Z = [1.875, 0.625, -0.625, -1.875]  # cylinder pairs, front -> back
BANKS = {
    "right": dict(beta=-45.0, mirror=1.0, z=0.15),
    "left": dict(beta=45.0, mirror=-1.0, z=-0.15),
}
FRONT_Z = 2.75
BLOCK_FRONT = 2.65
BLOCK_BACK = -2.75
HEAD_TOP = DECK_Y + 0.6

args = sys.argv[sys.argv.index("--") + 1 :] if "--" in sys.argv else []
OUT = args[0] if args else "engine-exterior.glb"
PREVIEW = args[1] if len(args) > 1 else None

bpy.ops.wm.read_factory_settings(use_empty=True)
scene = bpy.context.scene

# three.js (Y up) -> Blender (Z up): rotate +90° about X.
TO_BLENDER = Matrix.Rotation(math.radians(90), 4, "X")


# ---------------------------------------------------------------------------
# Materials (exported as glTF PBR; the website adds the x-ray cut on top)
# ---------------------------------------------------------------------------
def srgb(c):
    return [((v / 255) / 12.92) if v / 255 <= 0.04045 else (((v / 255) + 0.055) / 1.055) ** 2.4 for v in c]


MATS = {}


def material(name, rgb, metal, rough, coat=0.0):
    m = bpy.data.materials.new(name)
    m.use_nodes = True
    bsdf = m.node_tree.nodes["Principled BSDF"]
    bsdf.inputs["Base Color"].default_value = (*srgb(rgb), 1)
    bsdf.inputs["Metallic"].default_value = metal
    bsdf.inputs["Roughness"].default_value = rough
    if coat:
        bsdf.inputs["Coat Weight"].default_value = coat
        bsdf.inputs["Coat Roughness"].default_value = 0.08
    m.diffuse_color = (*srgb(rgb), 1)  # colour in quick (workbench) previews
    m.metallic = metal
    m.roughness = rough
    MATS[name] = m
    return m


material("cast_iron", (78, 80, 84), 0.75, 0.62)  # block, exhaust manifolds
material("cast_alu", (168, 172, 176), 0.85, 0.45)  # heads, timing cover, pan
material("machined", (205, 208, 212), 1.0, 0.18)  # bolts, freeze plugs, faces
material("paint", (196, 52, 22), 0.25, 0.38, coat=1.0)  # valve covers
material("black", (24, 25, 28), 0.1, 0.5)  # coil packs, plastics
material("rubber", (14, 14, 15), 0.0, 0.8)
material("cast_exhaust", (92, 74, 64), 0.55, 0.78)  # heat-darkened cast-iron manifolds
material("composite", (40, 42, 46), 0.0, 0.48)  # glass-filled nylon intake manifold
material("badge", (220, 222, 226), 1.0, 0.12)  # polished "V8" lettering
material("anodized", (40, 95, 210), 0.8, 0.3)  # blue anodised fittings
material("yellow", (255, 190, 20), 0.0, 0.4)  # dipstick pull ring
material("filter", (25, 70, 160), 0.3, 0.35, coat=0.6)  # painted oil filter can
material("stand", (58, 62, 68), 0.6, 0.42)  # powder-coated steel engine stand


# ---------------------------------------------------------------------------
# Geometry helpers. All take points/matrices in three.js coordinates.
# ---------------------------------------------------------------------------
def rounded(pts, r=0.08, steps=4):
    """Fillet every corner of a 2D polygon (quadratic Bezier per corner)."""
    out = []
    n = len(pts)
    for i in range(n):
        p = Vector(pts[i])
        a = Vector(pts[i - 1])
        b = Vector(pts[(i + 1) % n])
        rr = r[i] if isinstance(r, (list, tuple)) else r
        d = min(rr, (a - p).length * 0.45, (b - p).length * 0.45)
        if d <= 1e-4:
            out.append(tuple(p))
            continue
        p0 = p + (a - p).normalized() * d
        p2 = p + (b - p).normalized() * d
        for k in range(steps + 1):
            t = k / steps
            q = (1 - t) ** 2 * p0 + 2 * (1 - t) * t * p + t * t * p2
            out.append((q.x, q.y))
    return out


def bank_matrix(bank):
    """Bank frame: rotate about the crank axis, mirror for the left bank."""
    b = BANKS[bank]
    return (
        Matrix.Translation((0, CRANK_Y, b["z"]))
        @ Matrix.Rotation(math.radians(b["beta"]), 4, "Z")
        @ Matrix.Diagonal((b["mirror"], 1, 1, 1))
        @ Matrix.Translation((0, -CRANK_Y, 0))
    )


# Every object is tagged with the layer it belongs to in the exploded view
# (and which bank it sits on); the website moves each layer apart.
CUR = {"layer": "block", "bank": ""}


def layer(name, bank=""):
    CUR["layer"], CUR["bank"] = name, bank


def tag(ob):
    ob["layer"], ob["bank"] = CUR["layer"], CUR["bank"]
    return ob


def finish(name, bm, mat, M=None, bevel=0.0, segments=3, angle=35):
    if M is not None:
        bm.transform(M)
        if M.determinant() < 0:  # mirrored: flip faces back outward
            bmesh.ops.reverse_faces(bm, faces=bm.faces[:])
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces[:])
    me = bpy.data.meshes.new(name)
    bm.to_mesh(me)
    bm.free()
    ob = bpy.data.objects.new(name, me)
    ob.matrix_world = TO_BLENDER
    scene.collection.objects.link(ob)
    tag(ob)
    me.materials.append(MATS[mat])
    if bevel > 0:
        mod = ob.modifiers.new("bevel", "BEVEL")
        mod.width = bevel
        mod.segments = segments
        mod.limit_method = "ANGLE"
        mod.angle_limit = math.radians(angle)
        mod.use_clamp_overlap = True
    return ob


def prism(name, pts, z0, z1, mat, M=None, bevel=0.03, segments=3):
    """Extrude a 2D outline (x, y) between two depths along z."""
    bm = bmesh.new()
    lo = [bm.verts.new((x, y, z0)) for x, y in pts]
    hi = [bm.verts.new((x, y, z1)) for x, y in pts]
    bm.faces.new(list(reversed(lo)))
    bm.faces.new(hi)
    n = len(pts)
    for i in range(n):
        j = (i + 1) % n
        bm.faces.new((lo[i], lo[j], hi[j], hi[i]))
    return finish(name, bm, mat, M, bevel, segments)


def box(name, size, center, mat, M=None, bevel=0.02, segments=2):
    bm = bmesh.new()
    bmesh.ops.create_cube(bm, size=1.0)
    bm.transform(Matrix.Translation(center) @ Matrix.Diagonal((*size, 1)))
    return finish(name, bm, mat, M, bevel, segments)


def cylinder(name, r, h, mat, axis="y", at=(0, 0, 0), M=None, segments=32, r2=None, bevel=0.0):
    bm = bmesh.new()
    bmesh.ops.create_cone(bm, cap_ends=True, segments=segments, radius1=r, radius2=r if r2 is None else r2, depth=h)
    # create_cone builds along Z; point it along the requested axis
    rot = {"z": Matrix(), "y": Matrix.Rotation(math.radians(-90), 4, "X"), "x": Matrix.Rotation(math.radians(90), 4, "Y")}[axis]
    bm.transform(Matrix.Translation(at) @ rot)
    return finish(name, bm, mat, M, bevel, 2)


# ---------------------------------------------------------------------------
# Engine block: one casting with both banks, the valley and the skirt.
# Front profile (x, y) extruded along the crank.
# ---------------------------------------------------------------------------
def to_world(bank, x, y):
    v = bank_matrix(bank) @ Vector((x, y, 0))
    return v.x, v.y


DECK_HALF = 0.8  # half-width of each bank's deck
inner_deck = to_world("right", -DECK_HALF, DECK_Y)
outer_deck = to_world("right", DECK_HALF, DECK_Y)
# Outer bank wall runs down at 45°; it meets the skirt at x = SKIRT_X.
SKIRT_X = 1.36
skirt_top_y = outer_deck[1] - (outer_deck[0] - SKIRT_X)
VALLEY_Y = 2.55
valley_x = inner_deck[0] - (inner_deck[1] - VALLEY_Y)
PAN_RAIL = 0.6

right_half = [
    (valley_x, VALLEY_Y),
    inner_deck,
    outer_deck,
    (SKIRT_X, skirt_top_y),
    (SKIRT_X, PAN_RAIL),
]
profile = [(-x, y) for x, y in reversed(right_half)] + right_half
# Round the corners like a casting (sharp only where the head bolts on).
radii = []
for x, y in profile:
    on_deck = abs(y - inner_deck[1]) < 1e-3 or abs(y - outer_deck[1]) < 1e-3
    radii.append(0.04 if on_deck else 0.18)
prism("block", rounded(profile, radii, 5), BLOCK_BACK, BLOCK_FRONT, "cast_iron", bevel=0.035)

for bank in BANKS:
    M = bank_matrix(bank)
    for z in SLICE_Z:
        # Water-jacket bulge for each cylinder on the outside of the bank
        cylinder("barrel", 0.5, 1.4, "cast_iron", axis="y", at=(0.38, DECK_Y - 0.85, z), M=M, segments=40, bevel=0.03)
        # Freeze plug pressed into each jacket
        cylinder("freeze_plug", 0.12, 0.05, "machined", axis="x", at=(0.9, DECK_Y - 1.05, z), M=M, segments=24)
    # Head bolt bosses between the cylinders along the outer wall
    for z in [2.45, 1.25, 0.0, -1.25, -2.45]:
        cylinder("boss", 0.09, 0.9, "cast_iron", axis="y", at=(DECK_HALF - 0.04, DECK_Y - 0.5, z), M=M, segments=16, bevel=0.015)

# Engine mount pads and a stiffening rib on each side of the skirt
for sx in (-1, 1):
    for z in (-0.3, 0.9):
        box("mount_pad", (0.16, 0.5, 0.55), (sx * (SKIRT_X + 0.06), 1.25, z), "cast_iron", bevel=0.04)
        for dz in (-0.16, 0.16):
            cylinder("mount_bolt", 0.045, 0.06, "machined", axis="x", at=(sx * (SKIRT_X + 0.15), 1.3, z + dz), segments=6)
    box("skirt_rib", (0.07, 0.09, 4.9), (sx * (SKIRT_X + 0.03), 0.85, -0.05), "cast_iron", bevel=0.025)

# ---------------------------------------------------------------------------
# Cylinder heads + valve covers (built once in the bank frame, used twice)
# ---------------------------------------------------------------------------
HEAD_LEN = (BLOCK_BACK + 0.05, BLOCK_FRONT - 0.04)

cover_profile = rounded(
    [(-0.94, HEAD_TOP + 0.06), (-0.94, HEAD_TOP + 0.42), (-0.62, HEAD_TOP + 0.86), (0.62, HEAD_TOP + 0.9), (0.94, HEAD_TOP + 0.44), (0.94, HEAD_TOP + 0.06)],
    [0.0, 0.25, 0.3, 0.3, 0.25, 0.0],
    8,
)

for bank in BANKS:
    M = bank_matrix(bank)
    layer("heads", bank)
    # Head casting with a slight taper and rounded edges
    head = rounded([(-1.0, DECK_Y), (1.0, DECK_Y), (0.96, HEAD_TOP), (-0.96, HEAD_TOP)], 0.06, 3)
    prism("head", head, HEAD_LEN[0], HEAD_LEN[1], "cast_alu", M=M, bevel=0.03)
    # Head gasket: pokes out just below the head so its face never sits on the
    # same plane as the head's (that flickers once the head lifts off)
    box("gasket", (2.02, 0.03, HEAD_LEN[1] - HEAD_LEN[0] + 0.02), (0, DECK_Y - 0.01, sum(HEAD_LEN) / 2), "black", M=M, bevel=0.0)
    # Exhaust-side ribs between the ports, intake-side flange
    for z in [2.5, 1.25, 0.0, -1.25, -2.5]:
        box("head_rib", (0.08, 0.5, 0.12), (1.0, DECK_Y + 0.3, z), "cast_alu", M=M, bevel=0.02)
    box("intake_flange", (0.08, 0.36, HEAD_LEN[1] - HEAD_LEN[0] - 0.2), (-1.0, DECK_Y + 0.32, sum(HEAD_LEN) / 2), "machined", M=M, bevel=0.015)

    # Valve cover: flange + sculpted body
    layer("covers", bank)
    box("cover_flange", (1.98, 0.07, HEAD_LEN[1] - HEAD_LEN[0] - 0.04), (0, HEAD_TOP + 0.035, sum(HEAD_LEN) / 2), "paint", M=M, bevel=0.02)
    prism("cover", cover_profile, HEAD_LEN[0] + 0.12, HEAD_LEN[1] - 0.12, "paint", M=M, bevel=0.14, segments=6)
    for x in (-0.88, 0.88):
        for z in [2.3, 1.15, 0.0, -1.15, -2.3]:
            cylinder("cover_bolt", 0.045, 0.06, "machined", axis="y", at=(x, HEAD_TOP + 0.1, z), M=M, segments=6)

    # Coil-on-plug: one coil over each spark plug (plug sits 0.3 behind the bore centre)
    for z in SLICE_Z:
        zc = z - 0.3
        box("coil", (0.36, 0.22, 0.46), (0.0, HEAD_TOP + 1.0, zc), "black", M=M, bevel=0.05)
        box("coil_plug", (0.16, 0.12, 0.18), (0.27, HEAD_TOP + 1.0, zc), "black", M=M, bevel=0.03)
        for dz in (-0.15, 0.15):
            cylinder("coil_bolt", 0.035, 0.05, "machined", axis="y", at=(-0.12, HEAD_TOP + 1.13, zc + dz), M=M, segments=6)
    # Coil mounting rail + harness along the cover
    box("coil_rail", (0.5, 0.05, 4.4), (0.0, HEAD_TOP + 0.88, -0.25), "black", M=M, bevel=0.015)

# Oil filler cap on the left cover only
layer("covers", "left")
cylinder("oil_cap", 0.17, 0.12, "black", axis="y", at=(-0.42, HEAD_TOP + 0.9, 1.9), M=bank_matrix("left"), segments=12, bevel=0.02)

# ---------------------------------------------------------------------------
# Oil pan
# ---------------------------------------------------------------------------
layer("pan")
pan = rounded([(-1.24, PAN_RAIL), (-1.24, 0.42), (-1.06, 0.1), (1.06, 0.1), (1.24, 0.42), (1.24, PAN_RAIL)], [0, 0.12, 0.14, 0.14, 0.12, 0], 4)
prism("pan", pan, BLOCK_BACK + 0.15, BLOCK_FRONT - 0.15, "cast_alu", bevel=0.12, segments=5)
box("pan_rail", (2.84, 0.07, BLOCK_FRONT - BLOCK_BACK - 0.06), (0, PAN_RAIL + 0.01, (BLOCK_FRONT + BLOCK_BACK) / 2), "cast_alu", bevel=0.02)
for sx in (-1.36, 1.36):
    for z in [2.3, 1.4, 0.5, -0.4, -1.3, -2.2]:
        cylinder("pan_bolt", 0.04, 0.05, "machined", axis="y", at=(sx, PAN_RAIL + 0.07, z), segments=6)
for x in (-0.55, 0.0, 0.55):
    box("pan_rib", (0.06, 0.12, 3.9), (x, 0.13, -0.05), "cast_alu", bevel=0.025)

# ---------------------------------------------------------------------------
# Front timing cover: wraps the crank snout and the water pump
# ---------------------------------------------------------------------------
layer("front")
cover = []
for i in range(48):
    a = i / 48 * math.tau
    # superellipse-ish outline: wide at the bottom (crank), narrower up top (pump)
    y_mid = 2.05
    x = 1.0 * math.copysign(abs(math.cos(a)) ** 0.7, math.cos(a))
    y = y_mid + 1.3 * math.copysign(abs(math.sin(a)) ** 0.8, math.sin(a))
    if y > y_mid:
        x *= 1 - 0.35 * (y - y_mid) / 1.3
    cover.append((x, y))
prism("timing_cover", cover, BLOCK_FRONT - 0.02, FRONT_Z + 0.08, "cast_alu", bevel=0.06, segments=4)
for i in range(10):
    a = i / 10 * math.tau
    cylinder("tc_bolt", 0.04, 0.05, "machined", axis="z", at=(0.88 * math.cos(a), 2.05 + 1.15 * math.sin(a), FRONT_Z + 0.1), segments=6)


# ---------------------------------------------------------------------------
# More helpers: curves that match three.js, swept tubes, lathed parts
# ---------------------------------------------------------------------------
VALVE_X = 0.25
BELT_Z = FRONT_Z + 0.25  # same plane as the harmonic balancer in Crankshaft.jsx


def world_to_frame(x, y, bank="right"):
    v = bank_matrix(bank).inverted() @ Vector((x, y, 0))
    return v.x, v.y


def catmull_rom(pts, n=60):
    """Same curve as THREE.CatmullRomCurve3 (centripetal, open)."""
    P = [Vector(p) for p in pts]
    l = len(P)
    out = []
    for k in range(n + 1):
        p = (l - 1) * k / n
        i = int(math.floor(p))
        w = p - i
        if i >= l - 1:
            i, w = l - 2, 1.0
        p0 = P[i - 1] if i > 0 else 2 * P[0] - P[1]
        p1, p2 = P[i], P[i + 1]
        p3 = P[i + 2] if i + 2 < l else 2 * P[l - 1] - P[l - 2]
        dt0, dt1, dt2 = ((b - a).length ** 0.5 for a, b in ((p0, p1), (p1, p2), (p2, p3)))
        dt1 = dt1 if dt1 >= 1e-4 else 1.0
        dt0 = dt0 if dt0 >= 1e-4 else dt1
        dt2 = dt2 if dt2 >= 1e-4 else dt1
        q = []
        for c in range(3):
            x0, x1, x2, x3 = p0[c], p1[c], p2[c], p3[c]
            t1 = ((x1 - x0) / dt0 - (x2 - x0) / (dt0 + dt1) + (x2 - x1) / dt1) * dt1
            t2 = ((x2 - x1) / dt1 - (x3 - x1) / (dt1 + dt2) + (x3 - x2) / dt2) * dt1
            c2 = -3 * x1 + 3 * x2 - 2 * t1 - t2
            c3 = 2 * x1 - 2 * x2 + t1 + t2
            q.append(x1 + t1 * w + c2 * w * w + c3 * w ** 3)
        out.append(Vector(q))
    return out


def sweep(name, pts, r, mat, M=None, caps=True, radii=None):
    """Round tube along a polyline (Blender curve, converted to mesh at the end)."""
    cu = bpy.data.curves.new(name, "CURVE")
    cu.dimensions = "3D"
    cu.bevel_depth = r
    cu.bevel_resolution = 5
    cu.use_fill_caps = caps
    sp = cu.splines.new("POLY")
    sp.points.add(len(pts) - 1)
    for k, (pt, q) in enumerate(zip(sp.points, pts)):
        v = (M @ Vector(q)) if M is not None else Vector(q)
        pt.co = (v.x, v.y, v.z, 1)
        if radii:
            pt.radius = radii[k]
    cu.materials.append(MATS[mat])
    ob = bpy.data.objects.new(name, cu)
    ob.matrix_world = TO_BLENDER
    scene.collection.objects.link(ob)
    return tag(ob)


def lathe_bm(profile, segments=48):
    """Revolve (radius, z) points around the z axis (the crank direction)."""
    bm = bmesh.new()
    rings = []
    for r, z in profile:
        if r < 1e-6:
            v = bm.verts.new((0, 0, z))
            rings.append([v] * segments)
        else:
            rings.append([bm.verts.new((r * math.cos(math.tau * k / segments), r * math.sin(math.tau * k / segments), z)) for k in range(segments)])
    for a, b in zip(rings, rings[1:]):
        for k in range(segments):
            j = (k + 1) % segments
            vs = []
            for v in (a[k], a[j], b[j], b[k]):
                if v not in vs:
                    vs.append(v)
            if len(vs) >= 3:
                bm.faces.new(vs)
    return bm


def lathe(name, profile, mat, at, segments=48, bevel=0.0):
    bm = lathe_bm(profile, segments)
    bm.transform(Matrix.Translation(at))
    return finish(name, bm, mat, None, bevel, 2)


# ---------------------------------------------------------------------------
# Intake: composite manifold in the valley. A central plenum with a "V8"
# engine cover on top, eight runners sweeping out to the heads, a throttle
# body at the front.
# ---------------------------------------------------------------------------
layer("intake")
PLENUM_Z = (-2.25, 2.0)
plenum = rounded([(-0.95, 3.55), (0.95, 3.55), (1.02, 4.2), (0.7, 4.62), (-0.7, 4.62), (-1.02, 4.2)], [0.2, 0.2, 0.3, 0.35, 0.35, 0.3], 6)
prism("plenum", plenum, PLENUM_Z[0], PLENUM_Z[1], "composite", bevel=0.12, segments=5)
# Raised cover panel with grooves either side of the badge
cover_top = rounded([(-0.62, 4.6), (0.62, 4.6), (0.56, 4.7), (-0.56, 4.7)], 0.04, 3)
prism("engine_cover", cover_top, PLENUM_Z[0] + 0.25, PLENUM_Z[1] - 0.25, "black", bevel=0.03)
for x in (-0.42, 0.42):
    box("cover_ridge", (0.06, 0.05, 3.2), (x, 4.73, -0.4), "composite", bevel=0.02)

# "V8" badge, lying on the cover and readable from the front
cu = bpy.data.curves.new("v8", "FONT")
cu.body = "V8"
cu.size = 0.62
cu.extrude = 0.025
cu.align_x = "CENTER"
cu.align_y = "CENTER"
txt = bpy.data.objects.new("v8", cu)
scene.collection.objects.link(txt)
dg = bpy.context.evaluated_depsgraph_get()
me = bpy.data.meshes.new_from_object(txt.evaluated_get(dg))
bpy.data.objects.remove(txt)
bm = bmesh.new()
bm.from_mesh(me)
bm.transform(Matrix.Translation((0, 4.73, 1.05)) @ Matrix.Rotation(math.radians(-90), 4, "X"))
finish("badge", bm, "badge")

intake_points = lambda: [  # noqa: E731  (same as ports.js intakeCurve)
    (*world_to_frame(0.85, 3.95), 0),
    (-0.8, DECK_Y + 0.32, 0),
    (-VALVE_X - 0.1, DECK_Y + 0.18, 0),
    (-VALVE_X, DECK_Y + 0.02, 0),
]
for bank in BANKS:
    M = bank_matrix(bank)
    for z in SLICE_Z:
        curve = [p + Vector((0, 0, z)) for p in catmull_rom(intake_points(), 50)]
        runner = [p for p in curve if p.x < -0.95]  # stops at the head's intake face
        # Lift the runner start up into the plenum and give it a bellmouth flare
        start = runner[0] + Vector((0.35, 0.18, 0))
        pts = [start] + runner
        radii = [1.25] + [1.0] * len(runner)
        sweep("runner", pts, 0.17, "composite", M=M, radii=radii)
        # Bolt-on flange where the runner meets the head
        end = runner[-1]
        box("runner_flange", (0.06, 0.44, 0.44), (end.x + 0.02, end.y, z), "composite", M=M, bevel=0.04)

# Throttle body + rubber intake elbow at the front of the plenum
TB = Vector((0, 4.15, PLENUM_Z[1]))
lathe(
    "throttle_body",
    [(0, -0.05), (0.36, -0.05), (0.36, 0.05), (0.3, 0.08), (0.3, 0.34), (0.34, 0.36), (0.34, 0.42), (0.27, 0.42), (0.27, 0.0), (0, 0.0)],
    "cast_alu",
    TB,
    segments=48,
)
box("tb_motor", (0.26, 0.42, 0.26), (0.42, 4.15, PLENUM_Z[1] + 0.2), "black", bevel=0.05)
elbow = catmull_rom([(0, 4.15, PLENUM_Z[1] + 0.42), (0, 4.2, PLENUM_Z[1] + 0.95), (0.35, 4.55, PLENUM_Z[1] + 1.55), (0.95, 4.75, PLENUM_Z[1] + 1.85)], 40)
# Bellows ribs on the elbow
rib = [1.0 + 0.08 * (math.sin(k * 1.4) > 0.6) for k in range(len(elbow))]
sweep("intake_elbow", elbow, 0.3, "rubber", radii=rib)
# Hose clamps
for k in (2, len(elbow) - 3):
    a, b = elbow[k], elbow[k + 1]
    sweep("clamp", [a, b], 0.33, "machined")

# ---------------------------------------------------------------------------
# Exhaust: cast-iron log manifolds bolted to each head, downpipe at the back.
# Stubs follow ports.js exhaustCurve, which ends inside the log.
# ---------------------------------------------------------------------------
LOG = (1.72, DECK_Y + 0.02)
exhaust_points = [
    (VALVE_X, DECK_Y + 0.02, 0),
    (VALVE_X + 0.08, DECK_Y + 0.18, 0),
    (0.75, DECK_Y + 0.38, 0),
    (1.3, DECK_Y + 0.36, 0),
    (1.62, DECK_Y + 0.16, 0),
    (LOG[0], LOG[1], 0),
]
LOG_Z = (-2.5, 2.3)
for bank in BANKS:
    M = bank_matrix(bank)
    layer("exhaust", bank)
    for z in SLICE_Z:
        curve = [p + Vector((0, 0, z)) for p in catmull_rom(exhaust_points, 60)]
        stub = [p for p in curve if p.x > 0.98]
        sweep("ex_stub", stub, 0.16, "cast_exhaust", M=M)
        # Port flange with two studs
        f = stub[0]
        box("ex_flange", (0.08, 0.42, 0.5), (1.04, f.y, z), "cast_exhaust", M=M, bevel=0.03)
        for dz in (-0.17, 0.17):
            cylinder("ex_nut", 0.045, 0.06, "machined", axis="x", at=(1.1, f.y - 0.12, z + dz), M=M, segments=6)
    # The log itself, a little fatter toward the outlet at the back
    log = [Vector((LOG[0], LOG[1], LOG_Z[1] - k * (LOG_Z[1] - LOG_Z[0]) / 20)) for k in range(21)]
    sweep("ex_log", log, 0.22, "cast_exhaust", M=M, radii=[0.9 + 0.2 * k / 20 for k in range(21)])
    # Casting ribs across the log between the stubs
    for z in (1.25, 0.0, -1.25):
        box("ex_rib", (0.08, 0.3, 0.06), (LOG[0] + 0.12, LOG[1] - 0.12, z), "cast_exhaust", M=M, bevel=0.02)

    # Downpipe from the back of the log, curving down under the car (world coords)
    mx = BANKS[bank]["mirror"]
    lx, ly, _ = M @ Vector((LOG[0], LOG[1], LOG_Z[0]))
    down = catmull_rom([(lx, ly, LOG_Z[0] + 0.15), (lx, ly - 0.05, LOG_Z[0] - 0.35), (lx - mx * 0.15, ly - 0.7, LOG_Z[0] - 0.75), (lx - mx * 0.25, 0.1, LOG_Z[0] - 1.0)], 40)
    sweep("downpipe", down, 0.24, "cast_exhaust")
    sweep("down_flange", [down[-1] - Vector((0, 0.02, 0)), down[-1] - Vector((0, 0.1, 0))], 0.34, "machined")

# ---------------------------------------------------------------------------
# Front accessory drive: serpentine belt round the crank, A/C compressor,
# alternator, water pump, power steering pump and an automatic tensioner.
# Pulleys are separate objects ("pulley_*") so the website can spin them.
# ---------------------------------------------------------------------------
# (name, x, y, radius, wrap): wrap +1 = ribbed side, -1 = belt's back side.
# Listed counter-clockwise round the belt loop.
layer("front")
PULLEYS = [
    ("crank", 0.0, CRANK_Y, 0.55, 1),
    ("ac", 2.0, 1.2, 0.3, 1),
    ("alternator", 1.75, 2.9, 0.2, 1),
    ("pump", 0.0, 2.95, 0.38, 1),
    ("steering", -1.7, 2.85, 0.3, 1),
    ("tensioner", -1.35, 2.0, 0.17, -1),
]
BELT_T = 0.05  # thickness
BELT_W = 0.24  # width


def serpentine(pulleys, steps=24):
    n = len(pulleys)
    tangents = []
    for i in range(n):
        _, ax, ay, ar, asg = pulleys[i]
        _, bx, by, br, bsg = pulleys[(i + 1) % n]
        ra, rb = (ar + BELT_T / 2) * asg, (br + BELT_T / 2) * bsg
        D = Vector((bx - ax, by - ay))
        k = rb - ra
        L = math.sqrt(D.length_squared - k * k)
        ang = math.atan2(D.y, D.x) - math.atan2(k, L)
        d = Vector((math.cos(ang), math.sin(ang)))
        nl = Vector((-d.y, d.x))
        tangents.append((Vector((ax, ay)) - ra * nl, Vector((bx, by)) - rb * nl))
    pts = []
    for i in range(n):
        _, cx, cy, r, sg = pulleys[i]
        R = r + BELT_T / 2
        pin, pout = tangents[i - 1][1], tangents[i][0]
        a0 = math.atan2(pin.y - cy, pin.x - cx)
        a1 = math.atan2(pout.y - cy, pout.x - cx)
        sweep_a = (a1 - a0) % math.tau if sg > 0 else -((a0 - a1) % math.tau)
        m = max(2, int(abs(sweep_a) / math.tau * steps * 4))
        for k in range(m + 1):
            a = a0 + sweep_a * k / m
            q = Vector((cx + R * math.cos(a), cy + R * math.sin(a)))
            if not pts or (q - pts[-1]).length > 1e-4:
                pts.append(q)
    return pts


belt = serpentine(PULLEYS)
bm = bmesh.new()
rings = []
n = len(belt)
for i, p in enumerate(belt):
    d = (belt[(i + 1) % n] - belt[i - 1]).normalized()
    nl = Vector((-d.y, d.x))
    ring = []
    for off, zz in ((-1, -1), (1, -1), (1, 1), (-1, 1)):
        q = p + nl * (off * BELT_T / 2)
        ring.append(bm.verts.new((q.x, q.y, BELT_Z + zz * BELT_W / 2)))
    rings.append(ring)
for i in range(n):
    a, b = rings[i], rings[(i + 1) % n]
    for k in range(4):
        j = (k + 1) % 4
        bm.faces.new((a[k], a[j], b[j], b[k]))
finish("belt", bm, "rubber")


def pulley(name, x, y, r, ribbed, hub=0.12):
    """A pulley with a ribbed (poly-V) or smooth rim, dished face and hub nut."""
    w = BELT_W / 2 + 0.02
    rim = [(r - 0.03, -w - 0.01), (r + 0.02, -w), (r + 0.02, -w + 0.02)]
    if ribbed:
        for k in range(7):
            z = -w + 0.03 + k * (2 * w - 0.06) / 6
            rim.append((r - 0.012 if k % 2 else r, z))
    else:
        rim.append((r, 0))
    rim += [(r + 0.02, w - 0.02), (r + 0.02, w), (r - 0.03, w + 0.01)]
    prof = [(0, -w + 0.02), (r - 0.05, -w + 0.02)] + rim + [(r * 0.72, w - 0.04), (hub + 0.03, w - 0.02), (hub, w + 0.06), (0, w + 0.06)]
    bm = lathe_bm(prof, 56)
    ob = finish(f"pulley_{name}", bm, "machined" if ribbed else "black")
    ob.matrix_world = TO_BLENDER @ Matrix.Translation((x, y, BELT_Z))
    ob["radius"] = r
    # hex nut in the middle, parented so it spins too
    nut = cylinder(f"pulley_{name}_nut", 0.06, 0.08, "machined", axis="z", at=(x, y, BELT_Z + w + 0.08), segments=6)
    return ob, nut


spinning = []
for name, x, y, r, sg in PULLEYS:
    if name == "crank":
        continue  # the harmonic balancer is drawn (and turned) by Crankshaft.jsx
    ob, nut = pulley(name, x, y, r, ribbed=sg > 0)
    ob["wrap"] = sg
    spinning.append((ob, nut))

# Accessory bodies behind their pulleys (they don't spin)
zb = BELT_Z - BELT_W / 2 - 0.04  # back face of the pulleys
# Alternator: finned case, rear housing, wiring post
lathe("alternator", [(0, zb - 0.62), (0.36, zb - 0.62), (0.4, zb - 0.55), (0.4, zb - 0.1), (0.3, zb - 0.02), (0.08, zb - 0.02), (0.08, zb + 0.02), (0, zb + 0.02)], "cast_alu", (1.75, 2.9, 0), segments=40, bevel=0.0)
for k in range(12):
    a = k / 12 * math.tau
    box("alt_fin", (0.03, 0.06, 0.3), (1.75 + 0.41 * math.cos(a), 2.9 + 0.41 * math.sin(a), zb - 0.32), "cast_alu", bevel=0.0)
cylinder("alt_post", 0.05, 0.16, "machined", axis="z", at=(1.95, 3.1, zb - 0.68))
# A/C compressor: long body, clutch face, two hose fittings on top
lathe("ac", [(0, zb - 1.0), (0.32, zb - 1.0), (0.36, zb - 0.92), (0.36, zb - 0.1), (0.3, zb - 0.02), (0, zb - 0.02)], "cast_alu", (2.0, 1.2, 0), segments=40)
for k, dz in enumerate((-0.35, -0.7)):
    box("ac_fitting", (0.16, 0.2, 0.16), (2.0, 1.62, zb + dz), "black", bevel=0.03)
# Water pump body bolted to the timing cover
lathe("pump_body", [(0, FRONT_Z + 0.06), (0.36, FRONT_Z + 0.06), (0.3, zb - 0.06), (0.14, zb - 0.02), (0.06, zb + 0.02), (0, zb + 0.02)], "cast_alu", (0, 2.95, 0), segments=40)
# Power-steering pump with its fluid reservoir and cap
lathe("ps_pump", [(0, zb - 0.55), (0.3, zb - 0.55), (0.3, zb - 0.05), (0.1, zb - 0.02), (0, zb - 0.02)], "cast_alu", (-1.7, 2.85, 0), segments=40)
cylinder("ps_reservoir", 0.24, 0.34, "black", axis="y", at=(-1.7, 3.3, zb - 0.3), segments=32, bevel=0.03)
cylinder("ps_cap", 0.17, 0.08, "black", axis="y", at=(-1.7, 3.5, zb - 0.3), segments=12, bevel=0.015)
# Tensioner: spring can + arm out to its pulley
cylinder("tensioner_can", 0.2, 0.22, "black", axis="z", at=(-1.0, 1.75, zb - 0.1), segments=32, bevel=0.03)
box("tensioner_arm", (0.5, 0.12, 0.08), (-1.18, 1.88, zb - 0.02), "black", M=None, bevel=0.03)
# Brackets tying the accessories back to the heads/block
for x, y, w, h in ((1.75, 2.9, 0.9, 0.9), (-1.7, 2.85, 0.8, 0.8), (2.0, 1.2, 0.8, 0.7)):
    prism("bracket", rounded([(x - w / 2, y - h / 2), (x + w / 2, y - h / 2), (x + w / 2, y + h / 2), (x - w / 2, y + h / 2)], 0.15, 4), BLOCK_FRONT - 0.02, zb - 0.62 if x != 2.0 else zb - 1.02, "cast_alu", bevel=0.02)


# ---------------------------------------------------------------------------
# Rear: cast timing-chain cover, rear main seal, flywheel with ring gear,
# starter motor. (The chain and cam sprockets are drawn by Timing.jsx.)
# ---------------------------------------------------------------------------
layer("rear")
CHAIN_Z = -2.75
CAM_X = VALVE_X + 1.2 * math.sin(math.radians(15))
CAM_Y = DECK_Y + 1.2 * math.cos(math.radians(15))
cams = []
for bank in BANKS:
    for x in (-CAM_X, CAM_X):
        v = bank_matrix(bank) @ Vector((x, CAM_Y, 0))
        cams.append((v.x, v.y))
cams.sort(key=lambda c: math.atan2(c[1] - 2.8, c[0]))  # counter-clockwise from the right
SPROCKET_R = 0.44
COVER_Z = (CHAIN_Z - 0.26, CHAIN_Z + 0.12)


def hull_outline(extra):
    loop = [("crank", 0.0, CRANK_Y, 0.22 + extra, 1)] + [("cam", x, y, SPROCKET_R + extra, 1) for x, y in cams]
    return [(p.x, p.y) for p in serpentine(loop, steps=40)]


outline = hull_outline(0.2)
prism("chain_cover", outline, COVER_Z[0], COVER_Z[1], "cast_alu", bevel=0.07, segments=4)
# Gasket flange lip round the edge
prism("chain_cover_lip", hull_outline(0.26), COVER_Z[1] - 0.08, COVER_Z[1] - 0.012, "cast_alu", bevel=0.02)  # set back: no shared face with the cover
# Bolts every ~0.45 round the cover
bolt_loop = hull_outline(0.12)
acc = 0.0
for a, b in zip(bolt_loop, bolt_loop[1:] + bolt_loop[:1]):
    acc += (Vector(b) - Vector(a)).length
    if acc > 0.45:
        acc = 0.0
        cylinder("cc_bolt", 0.045, 0.06, "machined", axis="z", at=(b[0], b[1], COVER_Z[0] - 0.02), segments=6)
# Domes over each cam sprocket, with the cam sensor on one of them
for k, (x, y) in enumerate(cams):
    lathe("cam_dome", [(0, COVER_Z[0] + 0.02), (0.56, COVER_Z[0] + 0.02), (0.5, COVER_Z[0] - 0.07), (0.3, COVER_Z[0] - 0.12), (0, COVER_Z[0] - 0.12)], "cast_alu", (x, y, 0), segments=40)
x, y = cams[0]
cylinder("cam_sensor", 0.1, 0.2, "black", axis="z", at=(x + 0.15, y + 0.1, COVER_Z[0] - 0.2), segments=20, bevel=0.02)
box("cam_sensor_plug", (0.14, 0.18, 0.12), (x + 0.15, y + 0.28, COVER_Z[0] - 0.24), "black", bevel=0.03)
# Stiffening ribs radiating from the crank boss toward the cams
for x, y in cams:
    d = Vector((x, y - CRANK_Y))
    length = d.length - SPROCKET_R - 0.55
    mid = Vector((0, CRANK_Y)) + d.normalized() * (0.55 + length / 2)
    rot = Matrix.Rotation(math.atan2(d.y, d.x), 4, "Z")
    bm = bmesh.new()
    bmesh.ops.create_cube(bm, size=1.0)
    bm.transform(Matrix.Translation((mid.x, mid.y, COVER_Z[0] - 0.03)) @ rot @ Matrix.Diagonal((length, 0.1, 0.1, 1)))
    finish("cc_rib", bm, "cast_alu", None, 0.03, 2)
# Rear main seal housing round the crank
lathe("seal_housing", [(0, COVER_Z[0] + 0.02), (0.62, COVER_Z[0] + 0.02), (0.6, COVER_Z[0] - 0.1), (0.42, COVER_Z[0] - 0.14), (0.3, COVER_Z[0] - 0.24), (0, COVER_Z[0] - 0.24)], "cast_alu", (0, CRANK_Y, 0), segments=48)
for k in range(6):
    a = k / 6 * math.tau + 0.3
    cylinder("seal_bolt", 0.035, 0.05, "machined", axis="z", at=(0.52 * math.cos(a), CRANK_Y + 0.52 * math.sin(a), COVER_Z[0] - 0.12), segments=6)


def filled_plate(loops, z0, z1):
    """Flat plate from closed 2D loops (first = outline, rest = holes)."""
    bm = bmesh.new()
    edges = []
    for loop in loops:
        vs = [bm.verts.new((x, y, z0)) for x, y in loop]
        edges += [bm.edges.new((vs[i], vs[(i + 1) % len(vs)])) for i in range(len(vs))]
    res = bmesh.ops.triangle_fill(bm, use_beauty=True, use_dissolve=True, edges=edges)
    faces = [f for f in res["geom"] if isinstance(f, bmesh.types.BMFace)]
    ext = bmesh.ops.extrude_face_region(bm, geom=faces)
    bmesh.ops.translate(bm, verts=[v for v in ext["geom"] if isinstance(v, bmesh.types.BMVert)], vec=(0, 0, z1 - z0))
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces[:])
    return bm


def circle(r, n, cx=0.0, cy=0.0, reverse=False):
    pts = [(cx + r * math.cos(math.tau * k / n), cy + r * math.sin(math.tau * k / n)) for k in range(n)]
    return pts[::-1] if reverse else pts


# Flywheel, built round its own centre so the website can spin it
FLY_Z = CHAIN_Z - 0.75
layer("flywheel")
fly = bmesh.new()
parts = []
# flexplate with six lightening holes
parts.append(filled_plate([circle(0.98, 96)] + [circle(0.13, 24, 0.62 * math.cos(a), 0.62 * math.sin(a), True) for a in (k * math.tau / 6 + 0.26 for k in range(6))], -0.04, 0.04))
# ring gear: 110 teeth round the rim
teeth = []
N = 110
for k in range(N):
    a0 = math.tau * k / N
    step = math.tau / N
    for frac, r in ((0.0, 1.0), (0.18, 1.08), (0.5, 1.08), (0.68, 1.0)):
        a = a0 + step * frac
        teeth.append((r * math.cos(a), r * math.sin(a)))
parts.append(filled_plate([teeth, circle(0.9, 110, reverse=True)], -0.08, 0.06))
# crank flange / hub reaching forward to the seal housing
parts.append(lathe_bm([(0, 0.04), (0.3, 0.04), (0.3, 0.12), (0.22, 0.5), (0, 0.5)], 40))
for part in parts:
    me = bpy.data.meshes.new("tmp")
    part.to_mesh(me)
    part.free()
    fly.from_mesh(me)
    bpy.data.meshes.remove(me)
fly_ob = finish("pulley_flywheel", fly, "cast_iron")
fly_ob.matrix_world = TO_BLENDER @ Matrix.Translation((0, CRANK_Y, FLY_Z))
fly_ob["radius"] = 0.55  # same ratio as the balancer: turns with the crank
fly_ob["wrap"] = 1
fly_bolts = []
for k in range(6):
    a = k / 6 * math.tau
    fly_bolts.append(cylinder("fly_bolt", 0.05, 0.07, "machined", axis="z", at=(0.2 * math.cos(a), CRANK_Y + 0.2 * math.sin(a), FLY_Z - 0.06), segments=6))
fly_mark = box("fly_mark", (0.05, 0.16, 0.02), (0, CRANK_Y + 0.88, FLY_Z - 0.05), "paint", bevel=0.0)
spinning.append((fly_ob, None))

# Starter motor beside the oil pan, nose reaching back to the ring gear
layer("block")
SX, SY = -1.7, 0.75
lathe("starter", [(0, -2.25), (0.22, -2.25), (0.27, -2.32), (0.27, -3.05), (0.22, -3.12), (0, -3.12)], "black", (SX, SY, 0), segments=40)
lathe("starter_nose", [(0, -3.1), (0.24, -3.1), (0.2, -3.5), (0, -3.5)], "cast_alu", (SX, SY, 0), segments=32)
box("starter_ear", (0.85, 0.3, 0.14), (SX + 0.45, SY + 0.05, -3.42), "cast_alu", bevel=0.04)
lathe("solenoid", [(0, -2.35), (0.12, -2.35), (0.13, -2.4), (0.13, -3.0), (0, -3.0)], "machined", (SX + 0.05, SY + 0.36, 0), segments=24)
cylinder("starter_post", 0.04, 0.1, "machined", axis="z", at=(SX + 0.05, SY + 0.36, -2.3), segments=6)
sweep("starter_cable", catmull_rom([(SX + 0.05, SY + 0.36, -2.3), (SX + 0.1, SY + 0.5, -2.0), (SX + 0.35, SY + 0.9, -1.8), (SX + 0.4, SY + 1.4, -1.9)], 20), 0.045, "rubber")


# ---------------------------------------------------------------------------
# Plumbing and wiring: fuel rails and injectors, wiring looms with a plug on
# every injector and coil, coolant hoses with clamps, breather and vacuum
# lines, sensors, dipstick and oil filter.
# ---------------------------------------------------------------------------
def aim(direction):
    """Rotation turning +z toward direction."""
    return Vector((0, 0, 1)).rotation_difference(Vector(direction).normalized()).to_matrix().to_4x4()


def lathe_along(name, profile, mat, at, direction, M=None, segments=32):
    bm = lathe_bm(profile, segments)
    bm.transform(Matrix.Translation(at) @ aim(direction))
    return finish(name, bm, mat, M)


def clamp(center, direction, r, M=None):
    """Worm-drive hose clamp: a band with a screw housing."""
    w = 0.03
    lathe_along("clamp", [(r, -w), (r + 0.02, -w), (r + 0.02, w), (r, w), (r, -w)], "machined", center, direction, M, 32)
    bm = bmesh.new()
    bmesh.ops.create_cube(bm, size=1.0)
    bm.transform(Matrix.Translation(center) @ aim(direction) @ Matrix.Translation((r + 0.035, 0, 0)) @ Matrix.Diagonal((0.05, 0.07, 0.08, 1)))
    finish("clamp_screw", bm, "machined", M, 0.01, 1)


def corrugated(name, pts, r, mat, M=None, n=140):
    """Ribbed plastic wiring conduit."""
    dense = catmull_rom(pts, n)
    sweep(name, dense, r, mat, M=M, radii=[1.0 if k % 2 else 1.18 for k in range(len(dense))])


def plug(at, size, M=None, direction=(0, 1, 0)):
    """Electrical connector body with a grey locking tab."""
    bm = bmesh.new()
    bmesh.ops.create_cube(bm, size=1.0)
    bm.transform(Matrix.Translation(at) @ aim(direction) @ Matrix.Diagonal((*size, 1)))
    finish("plug", bm, "black", M, 0.015, 2)
    bm = bmesh.new()
    bmesh.ops.create_cube(bm, size=1.0)
    bm.transform(Matrix.Translation(at) @ aim(direction) @ Matrix.Translation((0, size[1] / 2 + 0.008, 0)) @ Matrix.Diagonal((size[0] * 0.5, 0.016, size[2] * 0.6, 1)))
    finish("plug_tab", bm, "cast_alu", M, 0.0, 1)


# --- Fuel rails, injectors and injector harness (bank frame, ride with the intake)
INJ_DIR = Vector((math.sin(0.5), math.cos(0.5), 0))  # injector axis, tip pointing into the runner
for bank in BANKS:
    M = bank_matrix(bank)
    layer("intake", bank)
    RAIL = (-1.15, DECK_Y + 0.52)
    box("fuel_rail", (0.15, 0.13, 4.75), (RAIL[0], RAIL[1], -0.15), "cast_alu", M=M, bevel=0.035)
    for z in (1.25, -0.6, -2.1):
        box("rail_mount", (0.06, 0.22, 0.12), (RAIL[0] + 0.1, RAIL[1] - 0.12, z), "cast_alu", M=M, bevel=0.015)
        cylinder("rail_bolt", 0.035, 0.05, "machined", axis="y", at=(RAIL[0] + 0.1, RAIL[1] + 0.0, z), M=M, segments=6)
    lathe_along("rail_cap", [(0, 0), (0.08, 0), (0.08, 0.08), (0.05, 0.1), (0, 0.1)], "anodized", (RAIL[0], RAIL[1], 2.22), (0, 0, 1), M)
    for z in SLICE_Z:
        c = Vector((-1.1, DECK_Y + 0.36, z))
        prof = [(0, -0.16), (0.03, -0.16), (0.045, -0.1), (0.05, -0.02), (0.06, 0.0), (0.06, 0.05), (0.052, 0.06), (0.052, 0.12), (0.06, 0.13), (0.06, 0.16), (0, 0.16)]
        lathe_along("injector", prof, "black", tuple(c), INJ_DIR, M, 24)
        lathe_along("inj_oring", [(0.052, -0.005), (0.066, -0.005), (0.066, 0.02), (0.052, 0.02), (0.052, -0.005)], "anodized", tuple(c + INJ_DIR * 0.13), INJ_DIR, M, 24)
        # plug on the side of the injector, wire up to the loom
        p = c + INJ_DIR * 0.02 + Vector((-0.09, 0.03, 0))
        plug(tuple(p), (0.1, 0.07, 0.09), M, direction=(0, 0, 1))
        sweep("inj_wire", catmull_rom([tuple(p + Vector((-0.04, 0.02, 0))), (-1.3, DECK_Y + 0.55, z), (-1.4, DECK_Y + 0.66, z - 0.1)], 16), 0.018, "rubber", M=M)
    corrugated("inj_loom", [(-1.4, DECK_Y + 0.66, 2.2), (-1.42, DECK_Y + 0.66, 0.0), (-1.42, DECK_Y + 0.66, -2.3), (-1.2, DECK_Y + 0.9, -2.75)], 0.045, "rubber", M=M)
    # fuel feed line out the back of the rail
    sweep("fuel_line", catmull_rom([(RAIL[0], RAIL[1], -2.5), (RAIL[0], RAIL[1] + 0.05, -2.75), (RAIL[0] + 0.2, RAIL[1] + 0.3, -3.1)], 20), 0.035, "machined", M=M)
    lathe_along("fuel_line_cap", [(0, 0), (0.05, 0), (0.05, 0.06), (0, 0.06)], "anodized", (RAIL[0] + 0.2, RAIL[1] + 0.3, -3.1), (0.4, 0.5, -0.7), M)

    # --- Coil harness: corrugated loom along the valve cover with a branch to each coil plug
    layer("covers", bank)
    corrugated("coil_loom", [(0.47, HEAD_TOP + 0.97, 2.25), (0.47, HEAD_TOP + 0.97, 0.0), (0.47, HEAD_TOP + 0.97, -2.3), (0.3, HEAD_TOP + 1.1, -2.75)], 0.05, "rubber", M=M)
    for z in SLICE_Z:
        zc = z - 0.3
        sweep("coil_wire", catmull_rom([(0.47, HEAD_TOP + 0.99, zc + 0.12), (0.4, HEAD_TOP + 1.04, zc + 0.05), (0.36, HEAD_TOP + 1.02, zc)], 10), 0.02, "rubber", M=M)

# Both looms meet at the back and run to the main (ECU) connector
layer("intake")
ends = []
for bank in BANKS:
    ends.append(bank_matrix(bank) @ Vector((-1.2, DECK_Y + 0.9, -2.75)))
for e in ends:
    corrugated("main_loom", [tuple(e), (e.x * 0.5, 5.0, -2.95), (0.0, 5.15, -3.15)], 0.06, "rubber")
box("ecu_plug", (0.5, 0.22, 0.3), (0.0, 5.15, -3.3), "black", bevel=0.04)
box("ecu_plug_lock", (0.42, 0.05, 0.1), (0.0, 5.28, -3.3), "cast_alu", bevel=0.01)

# --- Coolant: thermostat housing with temperature sensor, upper hose to the radiator
TH = Vector((0.0, 3.75, 2.25))
box("thermostat", (0.42, 0.28, 0.32), tuple(TH), "cast_alu", bevel=0.06)
for dx in (-0.15, 0.15):
    cylinder("th_bolt", 0.035, 0.05, "machined", axis="y", at=(dx, 3.9, 2.25), segments=6)
lathe_along("th_neck", [(0, 0), (0.1, 0), (0.1, 0.2), (0.115, 0.22), (0.1, 0.26), (0, 0.26)], "cast_alu", (0, 3.75, 2.38), (0, 0, 1))
cylinder("ect_hex", 0.05, 0.05, "machined", axis="y", at=(0.12, 3.92, 2.15), segments=6)
plug((0.12, 4.0, 2.15), (0.1, 0.08, 0.12))
sweep("ect_wire", catmull_rom([(0.12, 4.04, 2.1), (0.3, 4.1, 1.8), (0.62, 4.15, 1.6)], 12), 0.018, "rubber")
upper = catmull_rom([(0, 3.75, 2.5), (0, 3.72, 2.9), (0.18, 3.5, 3.3), (0.3, 3.3, 3.5)], 40)
sweep("upper_hose", upper, 0.12, "rubber")
clamp(upper[2], upper[3] - upper[2], 0.12)
clamp(upper[-3], upper[-1] - upper[-3], 0.12)

# Lower hose from the water pump inlet
layer("front")
lower = catmull_rom([(-0.3, 2.72, 2.8), (-0.62, 2.45, 3.2), (-0.75, 2.05, 3.45)], 36)
sweep("lower_hose", lower, 0.11, "rubber")
clamp(lower[2], lower[3] - lower[2], 0.11)
clamp(lower[-3], lower[-1] - lower[-3], 0.11)
# Crank position sensor on the timing cover
lathe_along("ckp_sensor", [(0, 0), (0.07, 0), (0.07, 0.12), (0.09, 0.14), (0.09, 0.18), (0, 0.18)], "black", (0.62, 0.95, FRONT_Z + 0.06), (0, 0, 1), None, 20)
plug((0.62, 1.12, FRONT_Z + 0.2), (0.09, 0.08, 0.1))

# --- PCV breather: right valve cover to the intake tube, clamped both ends
layer("intake")
Mr = bank_matrix("right")
pcv_start = Mr @ Vector((-0.55, HEAD_TOP + 0.86, 1.8))
lathe_along("pcv_valve", [(0, 0), (0.06, 0), (0.06, 0.1), (0.045, 0.12), (0.045, 0.2), (0, 0.2)], "black", tuple(pcv_start), (0, 1, 0), None, 20)
pcv = catmull_rom([tuple(pcv_start + Vector((0, 0.2, 0))), tuple(pcv_start + Vector((-0.1, 0.45, 0.4))), (0.55, 4.85, 3.1), (0.42, 4.62, 3.45)], 30)
sweep("pcv_hose", pcv, 0.055, "rubber")
clamp(pcv[1], pcv[2] - pcv[1], 0.055)
clamp(pcv[-2], pcv[-1] - pcv[-2], 0.055)

# --- Vacuum lines and brake-booster hose off the back of the plenum (capped)
for x0, r, mat in ((0.35, 0.03, "rubber"), (-0.4, 0.07, "rubber")):
    v = catmull_rom([(x0, 4.25, -2.3), (x0 * 1.3, 4.95, -2.65), (x0 * 1.6, 5.05, -3.15), (x0 * 1.9, 4.85, -3.5)], 30)
    sweep("vac_line", v, r, mat)
    lathe_along("vac_cap", [(0, 0), (r + 0.015, 0), (r + 0.015, 0.06), (0, 0.06)], "anodized", tuple(v[-1]), v[-1] - v[-2])
lathe_along("check_valve", [(0, -0.08), (0.09, -0.05), (0.09, 0.05), (0, 0.08)], "black", tuple(catmull_rom([(-0.4, 4.25, -2.3), (-0.52, 4.95, -2.65), (-0.64, 5.05, -3.15), (-0.76, 4.85, -3.5)], 30)[15]), (0, 0, -1))
# MAP sensor on the back of the plenum
box("map_sensor", (0.32, 0.2, 0.12), (0.45, 4.15, -2.32), "black", bevel=0.03)
plug((0.45, 4.3, -2.38), (0.1, 0.08, 0.1))

# --- Dipstick: tube clipped up the front-left of the block, yellow pull ring
layer("block")
dip = catmull_rom([(-1.42, 0.9, 2.3), (-1.7, 1.7, 2.55), (-2.45, 2.5, 2.74), (-2.85, 3.5, 2.78), (-2.95, 4.2, 2.78)], 50)
sweep("dipstick_tube", dip, 0.03, "machined")
for k in (14, 30):
    clamp(dip[k], dip[k + 1] - dip[k], 0.03)
top = dip[-1] + Vector((0, 0.06, 0))
ring = [top + Vector((0.1 * math.sin(a), 0.1 + 0.1 * math.cos(a), 0)) for a in (k / 24 * math.tau for k in range(25))]
sweep("dipstick_ring", ring, 0.024, "yellow")
lathe_along("dipstick_cap", [(0, 0), (0.05, 0), (0.05, 0.06), (0, 0.06)], "yellow", tuple(dip[-1]), (0, 1, 0))

# --- Oil filter on its mounting boss, plus the oil pressure sender
FILTER_AT = Vector((1.42, 0.95, 1.6))
F_DIR = Vector((math.sin(1.22), math.cos(1.22), 0))  # out from the block, slightly up
lathe_along("filter_boss", [(0, 0), (0.22, 0), (0.22, 0.12), (0, 0.12)], "cast_alu", tuple(FILTER_AT), F_DIR)
lathe_along("oil_filter", [(0, 0.1), (0.24, 0.1), (0.25, 0.14), (0.25, 0.6), (0.22, 0.66), (0, 0.66)], "filter", tuple(FILTER_AT), F_DIR, None, 40)
for k in range(28):  # grip flutes on the end of the can
    a = k / 28 * math.tau
    bm = bmesh.new()
    bmesh.ops.create_cube(bm, size=1.0)
    bm.transform(Matrix.Translation(FILTER_AT) @ aim(F_DIR) @ Matrix.Translation((0.25 * math.cos(a), 0.25 * math.sin(a), 0.55)) @ Matrix.Rotation(a, 4, "Z") @ Matrix.Diagonal((0.025, 0.03, 0.12, 1)))
    finish("filter_flute", bm, "filter", None, 0.008, 1)
lathe_along("ops_hex", [(0, 0), (0.06, 0), (0.06, 0.06), (0.05, 0.08), (0.05, 0.2), (0.07, 0.22), (0.07, 0.3), (0, 0.32)], "machined", (1.36, 1.45, 2.0), (1, 0.25, 0), None, 6)
plug((1.68, 1.55, 2.0), (0.08, 0.08, 0.1), None, direction=(1, 0.25, 0))

# ---------------------------------------------------------------------------
# Engine stand: a powder-coated run stand holding the block by its mounts,
# on four swivel casters. The floor is at FLOOR_Y (src/constants.js).
# ---------------------------------------------------------------------------
layer("stand")
FLOOR_Y = -1.9
RAIL_Y = FLOOR_Y + 0.42
RAIL_X = 2.05
T = 0.16  # tube size
for sx in (-1, 1):
    box("stand_rail", (T, T, 6.3), (sx * RAIL_X, RAIL_Y, -0.1), "stand", bevel=0.025)
    for z in (-0.3, 0.9):  # uprights under each engine mount
        box("stand_post", (T, 1.0 + 1.45 - 0.05, T), (sx * RAIL_X, (RAIL_Y + 0.95) / 2, z), "stand", bevel=0.025)
        # gusset where the post meets the rail
        prism("stand_gusset", [(0, 0), (0.35, 0), (0, 0.35)], -0.03, 0.03, "stand", M=Matrix.Translation((sx * RAIL_X, RAIL_Y + T / 2, z + 0.11)) @ Matrix.Rotation(math.radians(-90), 4, "Y"), bevel=0.0)
        # arm in to the mount, bracket plate, rubber isolator, bolts
        box("stand_arm", (RAIL_X - 1.68, 0.13, 0.13), (sx * (RAIL_X + 1.68) / 2, 0.98, z), "stand", bevel=0.02)
        box("stand_plate", (0.06, 0.5, 0.5), (sx * 1.66, 1.18, z), "stand", bevel=0.015)
        cylinder("mount_rubber", 0.17, 0.11, "rubber", axis="x", at=(sx * 1.565, 1.2, z), segments=24, bevel=0.02)
        for dy, dz in ((0.15, 0.15), (0.15, -0.15), (-0.15, 0.15), (-0.15, -0.15)):
            cylinder("stand_bolt", 0.035, 0.05, "machined", axis="x", at=(sx * 1.705, 1.18 + dy, z + dz), segments=6)
    box("stand_saddle", (T, T, 1.36), (sx * RAIL_X, 0.95, 0.3), "stand", bevel=0.025)
    for z in (-3.25, 3.05):
        lathe_along("rail_cap", [(0, 0), (0.09, 0), (0.09, 0.03), (0, 0.03)], "black", (sx * RAIL_X, RAIL_Y, z), (0, 0, 1 if z > 0 else -1))
for z in (-3.0, 2.8):
    box("stand_cross", (2 * RAIL_X, T, T), (0, RAIL_Y, z), "stand", bevel=0.025)
# Swivel casters at the four corners
for sx in (-1, 1):
    for z in (-3.0, 2.8):
        x = sx * RAIL_X
        box("caster_plate", (0.26, 0.03, 0.26), (x, RAIL_Y - T / 2 - 0.015, z), "machined", bevel=0.01)
        cylinder("caster_swivel", 0.07, 0.06, "machined", axis="y", at=(x, RAIL_Y - T / 2 - 0.06, z), segments=20)
        for dx in (-0.07, 0.07):
            box("caster_fork", (0.025, 0.2, 0.1), (x + dx, FLOOR_Y + 0.2, z + 0.06), "machined", bevel=0.01)
        cylinder("caster_wheel", 0.13, 0.08, "rubber", axis="x", at=(x, FLOOR_Y + 0.13, z + 0.06), segments=28, bevel=0.02)
        cylinder("caster_hub", 0.05, 0.1, "machined", axis="x", at=(x, FLOOR_Y + 0.13, z + 0.06), segments=16)


# ---------------------------------------------------------------------------
# Bake: apply modifiers, merge by material, smooth shading, export.
# ---------------------------------------------------------------------------
bpy.ops.object.select_all(action="SELECT")
bpy.context.view_layer.objects.active = scene.objects[0]
bpy.ops.object.convert(target="MESH")

# Spinning pulleys: smooth-shade them and parent each hex nut to its pulley
for ob, nut in spinning:
    children = [nut] if nut else fly_bolts + [fly_mark]
    for o in [ob] + children:
        o.data.shade_smooth()
        o.data.set_sharp_from_angle(angle=math.radians(32))
    for c in children:
        m = c.matrix_world.copy()
        c.parent = ob
        c.matrix_world = m

groups = {}
for o in list(scene.objects):
    if o.type == "MESH" and o.data.materials and not o.name.startswith("pulley_") and o.parent is None:
        groups.setdefault((o.get("layer", "block"), o.get("bank", ""), o.data.materials[0].name), []).append(o)
for (lay, bank, mat), objs in groups.items():
    bpy.ops.object.select_all(action="DESELECT")
    for o in objs:
        o.select_set(True)
    bpy.context.view_layer.objects.active = objs[0]
    if len(objs) > 1:
        bpy.ops.object.join()
    ob = bpy.context.view_layer.objects.active
    name = "_".join(x for x in ("ext", lay, bank, mat) if x)
    ob.name = name
    ob.data.name = name
    ob["layer"], ob["bank"] = lay, bank
    ob.data.shade_smooth()
    ob.data.set_sharp_from_angle(angle=math.radians(32))

# ---------------------------------------------------------------------------
# Weathering, baked into vertex colours: ambient occlusion (soft shadow in
# every crevice) from Cycles, then dust settling low down and in blotches.
# Meshes are split finer first so the shading has vertices to live on.
# ---------------------------------------------------------------------------
MAX_EDGE = 0.3
meshes = [o for o in scene.objects if o.type == "MESH"]
for ob in meshes:
    bm = bmesh.new()
    bm.from_mesh(ob.data)
    bmesh.ops.triangulate(bm, faces=bm.faces[:])
    for _ in range(6):
        long_edges = [e for e in bm.edges if e.calc_length() > MAX_EDGE]
        if not long_edges:
            break
        bmesh.ops.subdivide_edges(bm, edges=long_edges, cuts=1, use_grid_fill=True)
        bmesh.ops.triangulate(bm, faces=bm.faces[:])
    # Splitting leaves some faces doubled up; doubled faces shadow each other
    # in the bake (blotchy dark patches), so weld and drop the copies.
    bmesh.ops.remove_doubles(bm, verts=bm.verts[:], dist=1e-5)
    seen = set()
    dupes = []
    for f in bm.faces:
        key = tuple(round(c, 5) for c in f.calc_center_median())
        if key in seen:
            dupes.append(f)
        else:
            seen.add(key)
    bmesh.ops.delete(bm, geom=dupes, context="FACES")
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces[:])
    bm.to_mesh(ob.data)
    bm.free()
    ob.data.shade_smooth()
    ob.data.set_sharp_from_angle(angle=math.radians(32))
    ob.data.color_attributes.new("ao", "BYTE_COLOR", "POINT")
    ob.data.color_attributes.active_color_name = "ao"

world = bpy.data.worlds.new("world")
world.light_settings.distance = 0.7
scene.world = world
scene.render.engine = "CYCLES"
scene.cycles.device = "CPU"
scene.cycles.samples = 128
# Bake with the engine taken apart (same directions as src/engine/explode.js,
# but further), so faces that are hidden when assembled don't come out black
# and blotchy in the exploded view. Contact shadows between assembled parts
# come from the website's screen-space AO instead.
EXPLODE = {
    "intake": ("world", (0, 3.6, 0)),
    "covers": ("frame", (0, 3.2)),
    "heads": ("frame", (0, 1.6)),
    "exhaust": ("frame", (1.9, 1.6)),
    "pan": ("world", (0, -1.7, 0)),
    "front": ("world", (0, 0, 2.6)),
    "rear": ("world", (0, 0, -2.0)),
    "flywheel": ("world", (0, 0, -3.6)),
}


def explode_offset(lay, bank):
    space, v = EXPLODE.get(lay, ("world", (0, 0, 0)))
    if space == "world":
        return Vector(v)
    rot = bank_matrix(bank or "right").to_3x3()
    return rot @ Vector((v[0], v[1], 0))


moved = []
for ob in scene.objects:
    if ob.parent is None and ob.type == "MESH" and ob.get("layer"):
        off = TO_BLENDER.to_3x3() @ (explode_offset(ob["layer"], ob.get("bank", "")) * 1.6)
        moved.append((ob, ob.matrix_world.copy()))
        ob.matrix_world = Matrix.Translation(off) @ ob.matrix_world
bpy.context.view_layer.update()

scene.cycles.samples = 256
bpy.ops.object.select_all(action="DESELECT")
for ob in meshes:
    ob.select_set(True)
bpy.context.view_layer.objects.active = meshes[0]
bpy.ops.object.bake(type="AO", target="VERTEX_COLORS")

for ob, m in moved:
    ob.matrix_world = m
bpy.context.view_layer.update()

from mathutils import noise  # noqa: E402

DUST = Vector((0.62, 0.56, 0.5))
for ob in meshes:
    attr = ob.data.color_attributes["ao"]
    mw = ob.matrix_world
    # Smooth out sampling noise: average each vertex with its neighbours a few times
    ao_vals = [c.color[0] for c in attr.data]
    nbrs = [[] for _ in ob.data.vertices]
    for e in ob.data.edges:
        a, b = e.vertices
        nbrs[a].append(b)
        nbrs[b].append(a)
    for _ in range(5):
        ao_vals = [(ao_vals[i] * 2 + sum(ao_vals[j] for j in nb)) / (2 + len(nb)) if nb else ao_vals[i] for i, nb in enumerate(nbrs)]
    for v, c, ao in zip(ob.data.vertices, attr.data, ao_vals):
        w = TO_BLENDER.inverted() @ (mw @ v.co)  # back to engine (three.js) coordinates
        dirt = 0.5 + 0.5 * noise.noise(w * 1.3)
        low = max(0.0, min(1.0, (2.0 - w.y) / 2.5))  # grime collects low down
        k = 0.42 + 0.58 * ao ** 1.4  # crevice darkening
        grime = 0.18 * dirt + 0.22 * low * dirt
        col = Vector((k, k, k)).lerp(DUST * k, grime * 2.2)
        c.color = (col.x, col.y, col.z, 1.0)

bpy.ops.export_scene.gltf(
    filepath=OUT,
    export_format="GLB",
    export_apply=True,
    export_yup=True,
    export_normals=True,
    export_materials="EXPORT",
    export_extras=True,
    export_vertex_color="ACTIVE",
    # Draco compression: the website decodes it with three's bundled decoder (public/draco)
    export_draco_mesh_compression_enable=True,
    export_draco_mesh_compression_level=7,
    export_draco_position_quantization=14,
    export_draco_normal_quantization=14,
    export_draco_color_quantization=10,
)
print("EXPORTED", OUT, "objects:", len(scene.objects))

# ---------------------------------------------------------------------------
# Optional preview render (to check the shapes)
# ---------------------------------------------------------------------------
if PREVIEW:
    target = bpy.data.objects.new("target", None)
    target.location = TO_BLENDER @ Vector((0, 2.6, 0))
    scene.collection.objects.link(target)
    cam_data = bpy.data.cameras.new("cam")
    cam_data.lens = 50
    cam = bpy.data.objects.new("cam", cam_data)
    cam.location = TO_BLENDER @ Vector((9.5, 6.5, 12.5))
    scene.collection.objects.link(cam)
    track = cam.constraints.new("TRACK_TO")
    track.target = target
    scene.camera = cam

    scene.render.engine = "BLENDER_WORKBENCH"
    shading = scene.display.shading
    shading.light = "STUDIO"
    shading.color_type = "MATERIAL"
    shading.show_cavity = True
    shading.cavity_type = "BOTH"
    shading.show_shadows = True
    scene.render.resolution_x = 1280
    scene.render.resolution_y = 860
    for tag, pos in (("", (9.5, 6.5, 12.5)), ("-rear", (-9.0, 6.0, -12.5))):
        cam.location = TO_BLENDER @ Vector(pos)
        scene.render.filepath = PREVIEW.replace(".png", f"{tag}.png")
        bpy.ops.render.render(write_still=True)
        print("PREVIEW", scene.render.filepath)
