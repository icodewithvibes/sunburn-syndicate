# Sunburn Syndicate: original 3D assets, built from code in Blender (no imported art).
#   blender -b --factory-startup -P tools/blender/make_assets.py -- <game folder> [props|people|all]
# props  -> assets/models/*.glb   vehicles, palms, street furniture. 100% original: safe for the public repo.
# people -> assets/people/sb_*.glb stylized original people, rigged to the Mixamo skeleton taken from
#           ~/.kestrel/mixamo/raw/char_remy.fbx so they play the shared Mixamo clips. Because the skeleton comes from
#           Mixamo, these go to the PRIVATE assets repo with the other characters (assets/people is git-ignored).
# Look: flat, saturated colours with soft bevels; the game's toon/painter's light (Small Magic style) does the shading.
import bpy, bmesh, sys, os, math, random, json
from mathutils import Vector, Matrix, Euler

args = sys.argv[sys.argv.index('--') + 1:] if '--' in sys.argv else []
GAME = args[0] if args else os.getcwd()
WHAT = args[1] if len(args) > 1 else 'all'
RAW = os.path.join(os.path.expanduser('~'), '.kestrel', 'mixamo', 'raw')
def log(*a): print('ASSETS', *a, flush=True)

# ---------------------------------------------------------------- helpers
def reset():
    bpy.ops.wm.read_factory_settings(use_empty=True)
    bpy.context.scene.unit_settings.scale_length = 1.0

MATS = {}
def mat(name, rgb, emit=0.0, rough=0.85, metal=0.0):
    key = (name, rgb, emit)
    if key in MATS: return MATS[key]
    m = bpy.data.materials.new(name)
    m.use_nodes = True
    b = m.node_tree.nodes.get('Principled BSDF')
    col = tuple(c / 255 for c in rgb) + (1,)
    b.inputs['Base Color'].default_value = col
    b.inputs['Roughness'].default_value = rough
    b.inputs['Metallic'].default_value = metal
    if emit:
        b.inputs['Emission Color'].default_value = col
        b.inputs['Emission Strength'].default_value = emit
    MATS[key] = m
    return m

def assign(o, m):
    o.data.materials.clear(); o.data.materials.append(m)
    return o

def box(name, size, loc, m, bevel=0.0, taper_top=None):
    bpy.ops.mesh.primitive_cube_add(size=1, location=loc)
    o = bpy.context.object; o.name = name
    o.scale = size; bpy.ops.object.transform_apply(scale=True)
    if taper_top:  # shrink the top face (cabins, roofs)
        bm = bmesh.new(); bm.from_mesh(o.data)
        top = max(v.co.z for v in bm.verts)
        for v in bm.verts:
            if abs(v.co.z - top) < 1e-4:
                v.co.x *= taper_top[0]; v.co.y *= taper_top[1]
                v.co.x += taper_top[2] if len(taper_top) > 2 else 0
        bm.to_mesh(o.data); bm.free()
    if bevel:
        md = o.modifiers.new('bev', 'BEVEL'); md.width = bevel; md.segments = 2; md.limit_method = 'ANGLE'
        bpy.ops.object.modifier_apply(modifier=md.name)
    bpy.ops.object.shade_smooth_by_angle() if hasattr(bpy.ops.object, 'shade_smooth_by_angle') else None
    return assign(o, m)

def cyl(name, r, depth, loc, m, rot=(0, 0, 0), verts=16, r2=None):
    if r2 is None:
        bpy.ops.mesh.primitive_cylinder_add(vertices=verts, radius=r, depth=depth, location=loc, rotation=rot)
    else:
        bpy.ops.mesh.primitive_cone_add(vertices=verts, radius1=r, radius2=r2, depth=depth, location=loc, rotation=rot)
    o = bpy.context.object; o.name = name
    return assign(o, m)

def sphere(name, r, loc, m, scale=(1, 1, 1), seg=16):
    bpy.ops.mesh.primitive_uv_sphere_add(segments=seg, ring_count=seg // 2, radius=r, location=loc)
    o = bpy.context.object; o.name = name; o.scale = scale
    bpy.ops.object.transform_apply(scale=True); bpy.ops.object.shade_smooth()
    return assign(o, m)

def join(objs, name):
    bpy.ops.object.select_all(action='DESELECT')
    for o in objs: o.select_set(True)
    bpy.context.view_layer.objects.active = objs[0]
    bpy.ops.object.join()
    o = bpy.context.object; o.name = name
    return o

def export(path, objs=None):
    os.makedirs(os.path.dirname(path), exist_ok=True)
    bpy.ops.object.select_all(action='DESELECT')
    for o in (objs or bpy.context.scene.objects): o.select_set(True)
    bpy.ops.export_scene.gltf(filepath=path, export_format='GLB', use_selection=True, export_yup=True,
                              export_apply=True, export_animations=False, export_cameras=False, export_lights=False)
    log('wrote', os.path.relpath(path, GAME), round(os.path.getsize(path) / 1024), 'KB')

# ---------------------------------------------------------------- vehicles (x = forward, z = up, metres)
def vehicle(name, L, W, H, color, cabin=(0.55, 0.85, -0.05), cabin_h=0.42, kind='car', extra=None):
    reset(); MATS.clear()
    TIRE, RIM = mat('tire', (28, 28, 30)), mat('rim', (190, 190, 196), metal=0.6, rough=0.4)
    GLASS, CHROME = mat('glass', (40, 70, 95), rough=0.15), mat('chrome', (215, 215, 220), metal=0.8, rough=0.3)
    HEAD, TAIL = mat('headlight', (255, 244, 200), emit=3), mat('taillight', (230, 30, 30), emit=2.5)
    paint = mat('paint_' + name, color, rough=0.35, metal=0.2)
    clear = 0.18 + 0.32 * (kind != 'sports') * 0.3        # ground clearance
    body_h = H * (0.42 if kind != 'van' else 0.75)
    parts = [box('body', (L, W, body_h), (0, 0, clear + body_h / 2 + 0.12), paint, bevel=0.08)]
    if kind == 'pickup':
        parts.append(box('cab', (L * 0.38, W * 0.92, cabin_h), (L * 0.12, 0, clear + body_h + 0.12 + cabin_h / 2), paint,
                         bevel=0.05, taper_top=(0.8, 0.9)))
        parts.append(box('cabglass', (L * 0.39, W * 0.86, cabin_h * 0.55), (L * 0.12, 0, clear + body_h + 0.12 + cabin_h * 0.6), GLASS))
        parts.append(box('bedfloor', (L * 0.42, W * 0.9, 0.04), (-L * 0.27, 0, clear + body_h + 0.13), mat('bed', (60, 60, 62))))
    elif kind != 'van':
        cz = clear + body_h + 0.12 + cabin_h / 2
        parts.append(box('cabin', (L * cabin[0], W * cabin[1], cabin_h), (L * cabin[2], 0, cz), paint, bevel=0.06,
                         taper_top=(0.78, 0.86)))
        parts.append(box('glass', (L * cabin[0] * 1.02, W * cabin[1] * 0.96, cabin_h * 0.62), (L * cabin[2], 0, cz + 0.02), GLASS,
                         taper_top=(0.8, 0.9)))
    else:
        parts.append(box('vglass', (L * 0.16, W * 0.94, body_h * 0.32), (L * 0.42, 0, clear + body_h * 0.78 + 0.12), GLASS))
    z = clear + body_h * 0.62 + 0.12
    for s in (-1, 1):
        parts.append(box('head', (0.05, 0.22, 0.09), (L / 2 + 0.01, s * W * 0.33, z), HEAD))
        parts.append(box('tail', (0.05, 0.22, 0.08), (-L / 2 - 0.01, s * W * 0.33, z), TAIL))
    parts.append(box('bumperF', (0.1, W * 0.96, 0.12), (L / 2, 0, clear + 0.18), CHROME if kind == 'muscle' else mat('trim', (40, 40, 44)), bevel=0.03))
    parts.append(box('bumperR', (0.1, W * 0.96, 0.12), (-L / 2, 0, clear + 0.18), mat('trim', (40, 40, 44)), bevel=0.03))
    if extra: parts += extra(L, W, clear + body_h + 0.12 + cabin_h)
    body = join(parts, name)
    wheels = []
    r = 0.34 if kind not in ('pickup', 'van') else 0.4
    for tag, x, y in (('FL', L * 0.33, W / 2 - 0.08), ('FR', L * 0.33, -W / 2 + 0.08), ('RL', -L * 0.32, W / 2 - 0.08), ('RR', -L * 0.32, -W / 2 + 0.08)):
        t = cyl('tire', r, 0.24, (x, y, r), TIRE, rot=(math.pi / 2, 0, 0), verts=20)
        h = cyl('hub', r * 0.55, 0.26, (x, y, r), RIM, rot=(math.pi / 2, 0, 0), verts=12)
        w = join([t, h], 'wheel_' + tag); wheels.append(w)
    export(os.path.join(GAME, 'assets', 'models', 'veh_' + name + '.glb'), [body] + wheels)

def police_bar(L, W, top):
    return [box('lightbarR', (0.2, W * 0.3, 0.1), (0, W * 0.16, top + 0.05), mat('pol_r', (240, 30, 40), emit=3)),
            box('lightbarB', (0.2, W * 0.3, 0.1), (0, -W * 0.16, top + 0.05), mat('pol_b', (30, 80, 255), emit=3)),
            box('doorstripe', (L * 0.5, W * 1.005, 0.12), (0, 0, top - 0.75), mat('white', (240, 240, 240)))]

def taxi_sign(L, W, top):
    return [box('taxisign', (0.32, 0.16, 0.14), (0, 0, top + 0.07), mat('taxisign', (255, 230, 120), emit=1.5), bevel=0.02),
            box('checker', (L * 0.6, W * 1.005, 0.08), (0, 0, top - 0.7), mat('black', (20, 20, 20)))]

def props_and_vehicles():
    vehicle('sedan', 4.6, 1.85, 1.45, (230, 120, 70))
    vehicle('sports', 4.4, 1.95, 1.2, (250, 40, 90), cabin=(0.45, 0.8, -0.08), cabin_h=0.33, kind='sports')
    vehicle('muscle', 4.9, 1.95, 1.35, (40, 170, 210), cabin=(0.42, 0.82, -0.12), cabin_h=0.36, kind='muscle')
    vehicle('police', 4.8, 1.9, 1.5, (25, 30, 45), extra=police_bar)
    vehicle('taxi', 4.7, 1.85, 1.5, (255, 196, 40), extra=taxi_sign)
    vehicle('pickup', 5.3, 2.0, 1.8, (180, 60, 50), kind='pickup')
    vehicle('van', 5.0, 2.0, 2.2, (235, 235, 225), kind='van')

    # palm tree: a leaning ringed trunk and drooping fronds
    def palm(name, height, lean, fronds=9, seed=1):
        reset(); MATS.clear(); rnd = random.Random(seed)
        bark, ring, leaf, nut = mat('bark', (150, 112, 78)), mat('ring', (118, 86, 58)), mat('leaf', (60, 170, 80)), mat('nut', (110, 80, 40))
        parts, segs = [], 9
        for i in range(segs):
            t = i / segs
            x = lean * t * t * height
            z = t * height + height / segs / 2
            r = 0.2 - 0.08 * t
            parts.append(cyl('seg', r, height / segs * 0.96, (x, 0, z), bark, rot=(0, math.atan2(lean * 2 * t, 1) * 0.9, 0), verts=10, r2=r * 0.9))
            parts.append(cyl('ring', r * 1.06, 0.06, (x, 0, z - height / segs / 2), ring, verts=10))
        top = Vector((lean * height, 0, height + 0.05))
        for k in range(fronds):
            a = k / fronds * math.tau + rnd.uniform(-0.2, 0.2)
            bpy.ops.mesh.primitive_plane_add(size=1, location=(0, 0, 0))
            f = bpy.context.object; f.name = 'frond'
            bm = bmesh.new(); bm.from_mesh(f.data)
            bmesh.ops.subdivide_edges(bm, edges=[e for e in bm.edges if abs((e.verts[0].co - e.verts[1].co).x) > 0.5], cuts=6)
            for v in bm.verts:  # a long leaf along +x, narrowing, drooping with its length
                u = v.co.x + 0.5
                v.co.x = u * 2.6
                v.co.y *= 0.9 * (1 - u * 0.75) + 0.08
                v.co.z = 0.5 * u - 1.6 * u * u
            bm.to_mesh(f.data); bm.free()
            f.rotation_euler = (0, 0, a); f.location = top
            md = f.modifiers.new('solid', 'SOLIDIFY'); md.thickness = 0.02
            bpy.context.view_layer.objects.active = f; bpy.ops.object.modifier_apply(modifier=md.name)
            parts.append(assign(f, leaf))
        for k in range(3):
            a = k / 3 * math.tau
            parts.append(sphere('nut', 0.11, top + Vector((math.cos(a) * 0.16, math.sin(a) * 0.16, -0.12)), nut))
        o = join(parts, name)
        export(os.path.join(GAME, 'assets', 'models', 'prop_' + name + '.glb'), [o])

    palm('palm', 6.5, 0.18, seed=1)
    palm('palm_tall', 9.5, 0.1, fronds=10, seed=2)
    palm('palm_bent', 5.5, 0.38, fronds=8, seed=3)

    def single(name, build):
        reset(); MATS.clear()
        o = join(build(), name)
        export(os.path.join(GAME, 'assets', 'models', 'prop_' + name + '.glb'), [o])

    single('bush', lambda: [sphere('b%d' % i, r, (x, y, r * 0.8), mat('bush', (70, 150, 70)), scale=(1, 1, 0.85))
                            for i, (r, x, y) in enumerate([(0.6, 0, 0), (0.45, 0.45, 0.2), (0.4, -0.4, 0.15), (0.38, 0.1, -0.42)])])
    single('lamp', lambda: [cyl('pole', 0.07, 5.0, (0, 0, 2.5), mat('pole', (60, 65, 70))),
                            box('arm', (1.2, 0.08, 0.08), (0.55, 0, 4.95), mat('pole', (60, 65, 70))),
                            box('head', (0.5, 0.25, 0.14), (1.1, 0, 4.88), mat('pole', (60, 65, 70)), bevel=0.03),
                            box('bulb', (0.4, 0.18, 0.03), (1.1, 0, 4.8), mat('lamp', (255, 225, 160), emit=4))])
    single('traffic_light', lambda: [cyl('pole', 0.08, 4.2, (0, 0, 2.1), mat('pole', (50, 55, 60))),
                                     box('arm', (3.0, 0.1, 0.1), (1.5, 0, 4.1), mat('pole', (50, 55, 60))),
                                     box('housing', (0.3, 0.32, 0.95), (2.8, 0, 3.55), mat('housing', (35, 35, 38)), bevel=0.04),
                                     sphere('red', 0.1, (2.8, -0.17, 3.85), mat('red', (255, 40, 40), emit=3)),
                                     sphere('amber', 0.1, (2.8, -0.17, 3.55), mat('amber', (255, 180, 40), emit=0.4)),
                                     sphere('green', 0.1, (2.8, -0.17, 3.25), mat('green', (40, 230, 90), emit=0.4))])
    single('hydrant', lambda: [cyl('base', 0.16, 0.6, (0, 0, 0.3), mat('hyd', (220, 40, 40)), verts=12),
                               sphere('cap', 0.17, (0, 0, 0.62), mat('hyd', (220, 40, 40)), scale=(1, 1, 0.6)),
                               cyl('nozz', 0.06, 0.4, (0, 0, 0.42), mat('hyd', (220, 40, 40)), rot=(0, math.pi / 2, 0), verts=8)])
    single('bin', lambda: [cyl('can', 0.3, 0.95, (0, 0, 0.475), mat('bin', (40, 110, 70)), verts=14, r2=0.27),
                           cyl('lid', 0.32, 0.08, (0, 0, 0.98), mat('lid', (30, 80, 50)), verts=14)])
    single('bench', lambda: [box('seat', (1.8, 0.5, 0.06), (0, 0, 0.45), mat('wood', (170, 110, 60)), bevel=0.01),
                             box('back', (1.8, 0.06, 0.4), (0, -0.25, 0.75), mat('wood', (170, 110, 60)), bevel=0.01)] +
                            [box('leg', (0.06, 0.5, 0.45), (x, 0, 0.22), mat('metal', (40, 40, 45))) for x in (-0.8, 0.8)])
    single('umbrella', lambda: [cyl('pole', 0.03, 2.3, (0, 0, 1.15), mat('pole', (230, 230, 230))),
                                cyl('canopy', 1.3, 0.5, (0, 0, 2.25), mat('canopy', (255, 110, 140)), verts=12, r2=0.05)])
    single('cone', lambda: [cyl('cone', 0.17, 0.7, (0, 0, 0.35), mat('cone', (255, 120, 30)), verts=14, r2=0.03),
                            box('foot', (0.42, 0.42, 0.04), (0, 0, 0.02), mat('cone', (255, 120, 30)))])

# ---------------------------------------------------------------- people: original bodies on the Mixamo skeleton
SKIN = [(255, 214, 180), (234, 182, 140), (198, 140, 100), (150, 100, 70), (110, 72, 50), (76, 52, 40)]
PEOPLE = [  # name, skin, shirt, pants, shoes, hair, hair style, build (girth), height scale
    ('sb_tourist', 0, (255, 120, 160), (240, 230, 200), (250, 250, 250), (230, 200, 130), 'short', 1.15, 0.98),
    ('sb_beachgirl', 2, (90, 210, 220), (250, 200, 120), (255, 255, 255), (40, 25, 20), 'long', 0.9, 0.96),
    ('sb_hustler', 4, (30, 30, 34), (30, 30, 34), (240, 240, 240), (20, 15, 12), 'buzz', 1.0, 1.02),
    ('sb_retiree', 1, (250, 240, 180), (150, 190, 230), (160, 120, 90), (220, 220, 220), 'bald', 1.2, 0.95),
    ('sb_skater', 3, (255, 170, 40), (70, 90, 140), (40, 40, 40), (120, 60, 30), 'cap', 0.85, 1.0),
    ('sb_clubber', 5, (180, 60, 220), (20, 20, 20), (240, 40, 90), (240, 60, 140), 'long', 0.9, 1.0),
]

def people():
    for spec in PEOPLE:
        person(*spec)

def person(name, skin_i, shirt, pants, shoes, hair, style, girth, hscale):
    reset(); MATS.clear()
    bpy.ops.import_scene.fbx(filepath=os.path.join(RAW, 'char_remy.fbx'), automatic_bone_orientation=False)
    rig = next(o for o in bpy.context.scene.objects if o.type == 'ARMATURE')
    for o in [o for o in bpy.context.scene.objects if o.type != 'ARMATURE']:
        bpy.data.objects.remove(o, do_unlink=True)  # keep only the skeleton: the body below is ours
    for a in list(bpy.data.actions): bpy.data.actions.remove(a)
    for m in list(bpy.data.materials): bpy.data.materials.remove(m)
    bpy.context.view_layer.update()
    M = rig.matrix_world
    B = {b.name.split(':')[-1]: b for b in rig.data.bones}
    def head(n): return M @ B[n].head_local
    def tail(n): return M @ B[n].tail_local
    tall = head('HeadTop_End').z if 'HeadTop_End' in B else tail('Head').z
    S = tall / 1.75                                   # metres → this skeleton's units
    skin = mat('skin', SKIN[skin_i]); top = mat('shirt', shirt); bot = mat('pants', pants)
    feet = mat('shoes', shoes); hm = mat('hair', hair, rough=0.6)
    parts = []
    def limb(a, b, r, m, r2=None):  # a tapered capsule between two bone points
        pa, pb = head(a) if isinstance(a, str) else a, head(b) if isinstance(b, str) else b
        d = pb - pa
        o = cyl('limb', r * S, d.length + r * S * 0.6, (pa + pb) / 2, m, verts=12, r2=(r2 or r) * S)
        o.rotation_mode = 'QUATERNION'; o.rotation_quaternion = d.to_track_quat('Z', 'Y')
        bpy.ops.object.transform_apply(rotation=True)
        md = o.modifiers.new('bev', 'BEVEL'); md.width = r * S * 0.45; md.segments = 3
        bpy.context.view_layer.objects.active = o; bpy.ops.object.modifier_apply(modifier=md.name); bpy.ops.object.shade_smooth()
        parts.append(o)
    g = girth
    # torso and hips (shirt / pants), neck and head (skin), hair
    limb('Hips', 'Spine2', 0.15 * g, top, 0.17 * g)
    limb('Spine2', 'Neck', 0.17 * g, top, 0.13 * g)
    limb('Hips', 'Spine', 0.165 * g, bot)
    limb('Neck', 'Head', 0.055, skin)
    hc = head('Head') + Vector((0, 0, 0.11 * S))
    parts.append(sphere('head', 0.115 * S, hc, skin, scale=(0.92, 1.0, 1.08)))
    for s in (-1, 1):  # eyes: tiny dark dots, front is -y in Mixamo's rest pose
        parts.append(sphere('eye', 0.014 * S, hc + Vector((s * 0.04 * S, -0.1 * S, 0.02 * S)), mat('eye', (25, 25, 30))))
    if style != 'bald':
        if style == 'cap':
            parts.append(sphere('cap', 0.122 * S, hc + Vector((0, 0, 0.03 * S)), hm, scale=(1, 1, 0.6)))
            parts.append(box('brim', (0.16 * S, 0.12 * S, 0.012 * S), hc + Vector((0, -0.13 * S, 0.02 * S)), hm))
        else:
            sz = {'short': (1.02, 1.04, 0.62), 'buzz': (1.0, 1.02, 0.55), 'long': (1.06, 1.1, 1.05)}[style]
            off = Vector((0, 0.015 * S, 0.035 * S if style != 'long' else -0.02 * S))
            parts.append(sphere('hair', 0.12 * S, hc + off, hm, scale=sz))
    for side in ('Left', 'Right'):
        limb(side + 'Arm', side + 'ForeArm', 0.055 * g, top)              # sleeves
        limb(side + 'ForeArm', side + 'Hand', 0.042 * g, skin, 0.036 * g)
        hp = head(side + 'Hand'); hd = (head(side + 'HandMiddle1') - hp) if side + 'HandMiddle1' in B else Vector((0.08 * S, 0, 0))
        parts.append(sphere('hand', 0.045 * S, hp + hd * 0.6, skin, scale=(1.2, 0.7, 1.0)))
        limb(side + 'UpLeg', side + 'Leg', 0.085 * g, bot, 0.07 * g)
        limb(side + 'Leg', side + 'Foot', 0.065 * g, bot, 0.05 * g)
        fp = head(side + 'Foot'); toe = head(side + 'ToeBase') if side + 'ToeBase' in B else fp + Vector((0, -0.12 * S, -0.05 * S))
        mid = (fp + toe) / 2
        parts.append(box('shoe', (0.11 * S, 0.27 * S, 0.09 * S), Vector((mid.x, mid.y - 0.03 * S, 0.045 * S)), feet, bevel=0.02 * S))
    body = join(parts, name + '_body')
    # bind to the skeleton with automatic weights
    bpy.ops.object.select_all(action='DESELECT')
    body.select_set(True); rig.select_set(True); bpy.context.view_layer.objects.active = rig
    bpy.ops.object.parent_set(type='ARMATURE_AUTO')
    # Automatic weights can leave small separate parts (cap brims, shoes, eyes) unweighted, and those vertices then
    # fly off when animated. Give every unweighted vertex fully to its nearest bone.
    groups = {g.index: g for g in body.vertex_groups}
    bones = [(b.name, (M @ b.head_local + M @ b.tail_local) / 2) for b in rig.data.bones if b.name in body.vertex_groups]
    mw = body.matrix_world
    fixed = 0
    for v in body.data.vertices:
        if sum(g.weight for g in v.groups if g.group in groups) > 1e-4:
            continue
        p = mw @ v.co
        nearest = min(bones, key=lambda nb: (nb[1] - p).length)[0]
        body.vertex_groups[nearest].add([v.index], 1.0, 'REPLACE'); fixed += 1
    log(name, 'unweighted vertices fixed:', fixed)
    rig.scale = rig.scale * hscale
    rig.name = name
    # Same path as the Mixamo characters (FBX -> FBX2glTF), so the skeleton's rest pose matches the shared clips
    # exactly. (Blender's own glTF export orients bones differently, and the clips then twist the body.)
    import subprocess
    fbx = os.path.join(os.environ.get('TEMP', '/tmp'), name + '.fbx')
    bpy.ops.object.select_all(action='DESELECT'); rig.select_set(True); body.select_set(True)
    bpy.ops.export_scene.fbx(filepath=fbx, use_selection=True, add_leaf_bones=False, bake_anim=False,
                             primary_bone_axis='Y', secondary_bone_axis='X', axis_forward='-Z', axis_up='Y',
                             mesh_smooth_type='FACE', path_mode='COPY')
    out = os.path.join(GAME, 'assets', 'people', name)
    tool = os.path.join(os.path.expanduser('~'), '.kestrel', 'tools', 'fbx', 'node_modules', 'fbx2gltf', 'bin', 'Windows_NT', 'FBX2glTF.exe')
    subprocess.run([tool, '--binary', '--input', fbx, '--output', out], capture_output=True)
    os.remove(fbx)
    log('wrote', os.path.relpath(out + '.glb', GAME), round(os.path.getsize(out + '.glb') / 1024), 'KB')

if WHAT in ('props', 'all'):
    props_and_vehicles()
if WHAT in ('people', 'all'):
    people()
log('done')
