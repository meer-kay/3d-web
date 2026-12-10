"""
Builds the engine's moving parts (piston, connecting rod, crank web) in
Blender and exports them as plain meshes for the website to animate.

    blender --background --factory-startup --python blender/build_internals.py -- \
        public/models/engine-internals.glb [preview.png]

Each part is modelled in its own local frame, in three.js coordinates (Y up,
Z = along the crankshaft), matching the code that moves it:
  piston_*   origin at the wrist pin, crown up +Y        (src/engine/Piston.jsx)
  rod_*      origin at the crank pin, wrist pin at +Y    (src/engine/ConnectingRod.jsx)
  crank_web  origin on the crank axis, crank pin at +Y,
             plate from z = 0 to 0.08                    (src/engine/Crankshaft.jsx)
Materials are applied on the website, so only geometry is exported.
"""

import math
import sys

import bmesh
import bpy
from mathutils import Matrix, Vector

# Keep in sync with src/engine/kinematics.js and belt.js
CRANK_R = 0.45
ROD_L = 1.5
PIN_TO_CROWN = 0.35
PISTON_R = 0.53
VALVE_X = 0.25

args = sys.argv[sys.argv.index("--") + 1 :] if "--" in sys.argv else []
OUT = args[0] if args else "engine-internals.glb"
PREVIEW = args[1] if len(args) > 1 else None

bpy.ops.wm.read_factory_settings(use_empty=True)
scene = bpy.context.scene
TO_BLENDER = Matrix.Rotation(math.radians(90), 4, "X")  # three.js Y-up -> Blender Z-up

PARTS = {}  # output mesh name -> list of objects to merge


def add(part, bm, bevel=0.0, segments=2, angle=35):
    """Turn a bmesh (three.js coords) into an object belonging to `part`."""
    bm.transform(TO_BLENDER)
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces[:])
    me = bpy.data.meshes.new(part)
    bm.to_mesh(me)
    bm.free()
    ob = bpy.data.objects.new(part, me)
    scene.collection.objects.link(ob)
    if bevel > 0:
        mod = ob.modifiers.new("bevel", "BEVEL")
        mod.width = bevel
        mod.segments = segments
        mod.limit_method = "ANGLE"
        mod.angle_limit = math.radians(angle)
        mod.use_clamp_overlap = True
        mod.harden_normals = True
    PARTS.setdefault(part, []).append(ob)
    return ob


def lathe(profile, segments=48, axis="y", at=(0, 0, 0)):
    """Revolve (radius, height) points about the y axis (or z), closed loop."""
    bm = bmesh.new()
    rings = []
    for k in range(segments):
        a = k / segments * math.tau
        rings.append([bm.verts.new((r * math.cos(a), h, r * math.sin(a))) for r, h in profile])
    for k in range(segments):
        A, B = rings[k], rings[(k + 1) % segments]
        for i in range(len(profile) - 1):
            if profile[i][0] < 1e-6 and profile[i + 1][0] < 1e-6:
                continue
            bm.faces.new((A[i], A[i + 1], B[i + 1], B[i]))
    bmesh.ops.remove_doubles(bm, verts=bm.verts[:], dist=1e-6)
    if axis == "z":
        bm.transform(Matrix.Rotation(math.radians(90), 4, "X"))
    bm.transform(Matrix.Translation(at))
    return bm


def ring(r_in, r_out, half_w, at=(0, 0, 0), segments=48, a0=0.0, a1=math.tau):
    """Thick ring (or arc of one) around the z axis, centred at `at`."""
    bm = bmesh.new()
    full = abs(a1 - a0 - math.tau) < 1e-6
    n = segments if full else segments + 1
    loops = []
    for k in range(n):
        a = a0 + (a1 - a0) * k / segments
        c, s = math.cos(a), math.sin(a)
        loops.append([bm.verts.new((r * c, r * s, z)) for r, z in ((r_in, -half_w), (r_out, -half_w), (r_out, half_w), (r_in, half_w))])
    for k in range(n if full else n - 1):
        A, B = loops[k], loops[(k + 1) % n]
        for i in range(4):
            j = (i + 1) % 4
            bm.faces.new((A[i], A[j], B[j], B[i]))
    if not full:
        bm.faces.new(list(reversed(loops[0])))
        bm.faces.new(loops[-1])
    bm.transform(Matrix.Translation(at))
    return bm


def box(size, at):
    bm = bmesh.new()
    bmesh.ops.create_cube(bm, size=1.0)
    bm.transform(Matrix.Translation(at) @ Matrix.Diagonal((*size, 1)))
    return bm


def cyl_z(r, z0, z1, at=(0, 0), segments=32):
    bm = bmesh.new()
    bmesh.ops.create_cone(bm, cap_ends=True, segments=segments, radius1=r, radius2=r, depth=z1 - z0)
    bm.transform(Matrix.Translation((at[0], at[1], (z0 + z1) / 2)))
    return bm


def cyl_y(r, y0, y1, at=(0, 0), segments=32):
    bm = cyl_z(r, y0, y1, segments=segments)
    bm.transform(Matrix.Rotation(math.radians(-90), 4, "X"))
    bm.transform(Matrix.Translation((at[0], 0, at[1])))
    return bm


def prism(pts, z0, z1):
    bm = bmesh.new()
    lo = [bm.verts.new((x, y, z0)) for x, y in pts]
    hi = [bm.verts.new((x, y, z1)) for x, y in pts]
    bm.faces.new(list(reversed(lo)))
    bm.faces.new(hi)
    n = len(pts)
    for i in range(n):
        j = (i + 1) % n
        bm.faces.new((lo[i], lo[j], hi[j], hi[i]))
    return bm


def rounded(pts, r=0.08, steps=5):
    out = []
    n = len(pts)
    for i in range(n):
        p, a, b = Vector(pts[i]), Vector(pts[i - 1]), Vector(pts[(i + 1) % n])
        d = min(r, (a - p).length * 0.45, (b - p).length * 0.45)
        p0 = p + (a - p).normalized() * d
        p2 = p + (b - p).normalized() * d
        for k in range(steps + 1):
            t = k / steps
            q = (1 - t) ** 2 * p0 + 2 * (1 - t) * t * p + t * t * p2
            out.append((q.x, q.y))
    return out


def arc(cx, cy, r, a0, a1, n):
    return [(cx + r * math.cos(a0 + (a1 - a0) * k / n), cy + r * math.sin(a0 + (a1 - a0) * k / n)) for k in range(n + 1)]


# ---------------------------------------------------------------------------
# Piston: crown with valve pockets and three ring grooves, slipper skirt on
# the thrust faces, pin bosses, floating wrist pin.
# ---------------------------------------------------------------------------
R = PISTON_R
CROWN = PIN_TO_CROWN
grooves = [(0.29, 0.016), (0.23, 0.016), (0.17, 0.02)]  # (centre y, half width): 2 compression, 1 oil ring
prof = [(0.0, 0.1), (R - 0.03, 0.1), (R - 0.03, 0.12)]
y = 0.12
for gy, hw in sorted(grooves):
    prof += [(R, y), (R, gy - hw), (R - 0.025, gy - hw), (R - 0.025, gy + hw)]
    y = gy + hw
prof += [(R, y), (R, CROWN - 0.015), (R - 0.015, CROWN), (0.0, CROWN)]
crown = add("piston_body", lathe(prof, 64), bevel=0.004, segments=1, angle=60)

# Valve pockets: shallow cuts in the crown where the valves open toward it
for x in (-VALVE_X, VALVE_X):
    cutter = bpy.data.objects.new("pocket", bpy.data.meshes.new("pocket"))
    bm = cyl_y(0.2, CROWN - 0.022, CROWN + 0.2, at=(x, 0), segments=40)
    bm.transform(TO_BLENDER)
    bm.to_mesh(cutter.data)
    bm.free()
    scene.collection.objects.link(cutter)
    mod = crown.modifiers.new("pocket", "BOOLEAN")
    mod.operation = "DIFFERENCE"
    mod.object = cutter
    mod.solver = "EXACT"
    crown.modifiers.move(len(crown.modifiers) - 1, 0)  # cut before the edge bevel
    cutter.hide_render = True
    cutter.hide_set(True)
    cutter["cutter"] = True

# Skirt: two curved thrust faces (±x), open at the pin sides
SK = math.radians(40)
for c in (0.0, math.pi):
    bm = ring(R - 0.035, R - 0.003, 1.0, a0=c - SK, a1=c + SK, segments=24)
    # ring() is built around z; stand it up so it wraps around y between y=-0.22 and 0.11
    bm.transform(Matrix.Rotation(math.radians(-90), 4, "X"))
    for v in bm.verts:
        v.co.y = 0.11 if v.co.y > 0 else -0.22
    add("piston_body", bm, bevel=0.012, segments=2)
# Struts from the skirt edges in to the pin bosses
zs = (R - 0.02) * math.sin(SK)
xs = (R - 0.02) * math.cos(SK)
for sz in (-1, 1):
    pts = [(-xs, -0.2), (xs, -0.2), (xs, 0.11), (-xs, 0.11)]
    z_in = sz * (zs - 0.035)  # inner face of the strut
    bm = prism(rounded(pts, 0.03), min(z_in, sz * zs), max(z_in, sz * zs))
    add("piston_body", bm, bevel=0.008, segments=1)
    # pin boss, braced up into the crown
    z0, z1 = sorted((sz * 0.16, sz * (zs - 0.01)))
    add("piston_body", cyl_z(0.16, z0, z1), bevel=0.012)
    add("piston_body", box((0.2, 0.14, z1 - z0), (0, 0.06, (z0 + z1) / 2)), bevel=0.01)

# Wrist pin: polished hollow tube through the bosses, held by circlips
pin = lathe([(0.065, -0.33), (0.11, -0.33), (0.11, 0.33), (0.065, 0.33), (0.065, -0.33)], 40, axis="z")
add("piston_pin", pin, bevel=0.006, segments=1)

# Rings sitting in the grooves, each with its end gap
for i, (gy, hw) in enumerate(sorted(grooves, reverse=True)):
    gap = 0.06 + i * 0.6  # stagger the gaps around the piston
    bm = ring(R - 0.024, R + 0.002, hw * 0.8, a0=gap, a1=gap + math.tau - 0.05, segments=60)
    bm.transform(Matrix.Rotation(math.radians(-90), 4, "X"))
    bm.transform(Matrix.Translation((0, gy, 0)))
    add("piston_rings", bm)

# ---------------------------------------------------------------------------
# Connecting rod: I-beam shank, split big end with cap bolts, bronze bushes.
# ---------------------------------------------------------------------------
BIG_OUT, BIG_IN, BIG_W = 0.25, 0.15, 0.115
SMALL_OUT, SMALL_IN, SMALL_W = 0.16, 0.115, 0.1

# big end: rod half and cap half, with a thin parting line between them
add("rod_body", ring(BIG_IN, BIG_OUT, BIG_W, a0=0.0, a1=math.pi, segments=32), bevel=0.015)
add("rod_body", ring(BIG_IN, BIG_OUT, BIG_W, a0=math.pi + 0.0, a1=math.tau, segments=32), bevel=0.015)
for sx in (-1, 1):
    # bolt bosses either side of the split
    add("rod_body", box((0.11, 0.16, 2 * BIG_W), (sx * 0.27, 0.085, 0)), bevel=0.02)
    add("rod_body", box((0.11, 0.13, 2 * BIG_W), (sx * 0.27, -0.072, 0)), bevel=0.02)
    # cap bolt: head under the cap, threaded end showing above the boss
    add("rod_bolts", cyl_y(0.05, -0.2, -0.137, at=(sx * 0.27, 0), segments=6), bevel=0.008, segments=1)
    add("rod_bolts", cyl_y(0.028, 0.16, 0.2, at=(sx * 0.27, 0), segments=16), bevel=0.006, segments=1)

# I-beam shank: flanges along the edges, thin web in between, tapering toward the small end
Y0, Y1 = BIG_OUT - 0.04, ROD_L - SMALL_OUT + 0.03
W0, W1 = 0.32, 0.2  # width across the flanges at each end
FL, DZ, WEB = 0.045, 0.095, 0.03  # flange thickness, half-depth, web half-thickness
# (side, outer edge?, z): outer points sit at the full half-width, inner ones one flange in
shape = [(-1, 1, -DZ), (-1, 0, -DZ), (-1, 0, -WEB), (1, 0, -WEB), (1, 0, -DZ), (1, 1, -DZ),
         (1, 1, DZ), (1, 0, DZ), (1, 0, WEB), (-1, 0, WEB), (-1, 0, DZ), (-1, 1, DZ)]
bm = bmesh.new()
sections = 8
loops = []
for k in range(sections + 1):
    t = k / sections
    y = Y0 + (Y1 - Y0) * t
    half = (W0 + (W1 - W0) * t) / 2
    # flanges keep their thickness; only the width changes
    loops.append([bm.verts.new((side * (half if outer else half - FL), y, z)) for side, outer, z in shape])
for k in range(sections):
    A, B = loops[k], loops[k + 1]
    n = len(shape)
    for i in range(n):
        j = (i + 1) % n
        bm.faces.new((A[i], A[j], B[j], B[i]))
bm.faces.new(list(reversed(loops[0])))
bm.faces.new(loops[-1])
add("rod_body", bm, bevel=0.012, segments=2, angle=30)

# small end, with a fillet block where the shank meets it
add("rod_body", ring(SMALL_IN, SMALL_OUT, SMALL_W, at=(0, ROD_L, 0), segments=40), bevel=0.012)
add("rod_body", box((0.2, 0.08, 2 * SMALL_W), (0, ROD_L - SMALL_OUT + 0.03, 0)), bevel=0.02)
# oil hole on top of the small end
add("rod_bolts", cyl_y(0.025, ROD_L + SMALL_OUT - 0.005, ROD_L + SMALL_OUT + 0.003, segments=12))

# bearing shells
add("rod_bearing", ring(0.12, BIG_IN + 0.002, BIG_W - 0.01, segments=48))
add("rod_bearing", ring(0.11, SMALL_IN + 0.002, SMALL_W - 0.008, at=(0, ROD_L, 0), segments=40))

# ---------------------------------------------------------------------------
# Crank web: round boss around the crank pin, tapering arm, broad counterweight
# on the far side of the main journal.
# ---------------------------------------------------------------------------
CW = 0.64  # counterweight radius
a_l, a_r = math.radians(-155), math.radians(-25)
outline = rounded(
    arc(0, CRANK_R, 0.2, 0.0, math.pi, 16)  # boss round the crank pin
    + [(-0.26, 0.05)]  # neck past the main journal
    + arc(0, 0, CW, a_l, a_r, 32)  # counterweight
    + [(0.26, 0.05)],
    0.1,
)
bm = prism(outline, 0.0, 0.08)
add("crank_web", bm, bevel=0.022, segments=3, angle=30)


# ---------------------------------------------------------------------------
# Merge each part into one mesh (modifiers applied), smooth by angle, export.
# ---------------------------------------------------------------------------
bpy.ops.object.select_all(action="DESELECT")
merged = []
for part, objs in PARTS.items():
    for ob in objs:
        ob.select_set(True)
    bpy.context.view_layer.objects.active = objs[0]
    bpy.ops.object.convert(target="MESH")
    bpy.ops.object.join()
    ob = bpy.context.view_layer.objects.active
    ob.name = ob.data.name = part
    bpy.ops.object.shade_auto_smooth(angle=math.radians(32))
    bpy.ops.object.convert(target="MESH")
    bpy.ops.object.select_all(action="DESELECT")
    merged.append(ob)
for ob in list(scene.objects):
    if ob.get("cutter"):
        bpy.data.objects.remove(ob)

bpy.ops.object.select_all(action="SELECT")
bpy.ops.export_scene.gltf(
    filepath=OUT,
    export_format="GLB",
    use_selection=True,
    export_apply=True,
    export_materials="NONE",
    export_normals=True,
    export_texcoords=False,
    export_draco_mesh_compression_enable=True,
    export_draco_position_quantization=14,
    export_draco_normal_quantization=12,
)
print("EXPORTED", OUT, [(o.name, len(o.data.polygons)) for o in merged])

# ---------------------------------------------------------------------------
# Optional preview: the three parts side by side.
# ---------------------------------------------------------------------------
if PREVIEW:
    mat = bpy.data.materials.new("steel")
    mat.use_nodes = True
    b = mat.node_tree.nodes["Principled BSDF"]
    b.inputs["Base Color"].default_value = (0.6, 0.62, 0.65, 1)
    b.inputs["Metallic"].default_value = 0.0
    b.inputs["Roughness"].default_value = 0.4
    offsets = {"piston_body": (-1.5, 0, 1.4), "piston_pin": (-1.5, 0, 1.4), "piston_rings": (-1.5, 0, 1.4),
               "rod_body": (0, 0, 0), "rod_bolts": (0, 0, 0), "rod_bearing": (0, 0, 0), "crank_web": (1.5, 0, 0.5)}
    for ob in merged:
        ob.data.materials.append(mat)
        ob.location = offsets[ob.name]
    cam = bpy.data.objects.new("cam", bpy.data.cameras.new("cam"))
    scene.collection.objects.link(cam)
    cam.location = (2.2, -5.2, 2.4)
    cam.rotation_euler = (math.radians(74), 0, math.radians(22))
    scene.camera = cam
    sun = bpy.data.objects.new("sun", bpy.data.lights.new("sun", "SUN"))
    sun.rotation_euler = (math.radians(50), math.radians(20), math.radians(30))
    sun.data.energy = 4
    scene.collection.objects.link(sun)
    scene.world = bpy.data.worlds.new("w")
    scene.world.color = (0.18, 0.18, 0.2)
    scene.render.engine = "BLENDER_WORKBENCH"
    scene.display.shading.light = "STUDIO"
    scene.display.shading.show_cavity = True
    scene.render.resolution_x, scene.render.resolution_y = 1200, 800
    scene.render.filepath = PREVIEW
    bpy.ops.render.render(write_still=True)
    print("PREVIEW", PREVIEW)
