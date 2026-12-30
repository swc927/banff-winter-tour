"""Blender background script. Pass carrot FBX, pumpkin FBX and apple glTF after --.
Only triangle indices and quantized position, normal and UV are retained.
The output origin sits at the hand's grip on the fruit.
"""
import struct
import sys
from pathlib import Path
import bpy
from mathutils import Vector

def pack(name, source):
    bpy.ops.wm.read_factory_settings(use_empty=True)
    if source.suffix.lower() == '.fbx':
        bpy.ops.wm.fbx_import(filepath=str(source))
    else:
        bpy.ops.import_scene.gltf(filepath=str(source))
    obj, = (o for o in bpy.context.scene.objects if o.type == 'MESH')
    mesh = obj.data
    mesh.transform(obj.matrix_world)
    mesh.calc_loop_triangles()
    uv = mesh.uv_layers.active.data
    vertices, indices = {}, []
    def orient(vec):
        x, y, z = vec
        return Vector((-z, x, -y) if name == 'carrot' else (x, z, -y))
    coords = [orient(v.co) for v in mesh.vertices]
    center = Vector([(min(a)+max(a))/2 for a in zip(*coords)])
    scale = {'squash':.59, 'apple':1.11, 'carrot':1.02}[name]
    center.y += {'squash':.136, 'apple':0, 'carrot':.075}[name]
    for triangle in mesh.loop_triangles:
        for j in triangle.loops:
            vertex = mesh.vertices[mesh.loops[j].vertex_index]
            pos = (coords[vertex.index]-center)*scale
            normal = orient(vertex.normal)
            values = (*pos, *normal, *uv[j].uv)
            key = struct.pack('<8h', *(round(x*32767) for x in values))
            indices.append(vertices.setdefault(key, len(vertices)))
    out = Path('models') / (name+'.mesh')
    out.parent.mkdir(exist_ok=True)
    out.write_bytes(struct.pack('<H', len(vertices)) + b''.join(vertices)
                    + struct.pack('<%dH' % len(indices), *indices))
    print(out, len(vertices), len(indices)//3)

for name, source in zip(('carrot','squash','apple'), sys.argv[sys.argv.index('--')+1:], strict=True):
    pack(name, Path(source).resolve())
