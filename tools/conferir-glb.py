"""Blender em segundo plano. Confere escala, orientação, peças e luzes após importar."""
import json
import struct
import sys
from pathlib import Path

import bpy
from mathutils import Vector


def conferir(arquivo):
    with arquivo.open('rb') as f:
        f.seek(12)
        tamanho = struct.unpack('<I', f.read(4))[0]
        assert f.read(4) == b'JSON'
        doc = json.loads(f.read(tamanho))

    bpy.ops.wm.read_factory_settings(use_empty=True)
    resultado = bpy.ops.import_scene.gltf(filepath=str(arquivo.resolve()))
    assert resultado == {'FINISHED'}
    bpy.context.view_layer.update()
    cena = bpy.context.scene
    assert cena.unit_settings.scale_length == 1
    pais = {filho: i for i, no in enumerate(doc['nodes']) for filho in no.get('children', [])}

    def posicao(i):
        p = Vector((0, 0, 0))
        while i in pais:
            p += Vector(doc['nodes'][i].get('translation', (0, 0, 0)))
            i = pais[i]
        return Vector((p.x, -p.z, p.y))

    pecas = 0
    for i, no in enumerate(doc['nodes']):
        if 'tipo' not in no.get('extras', {}):
            continue
        obj = cena.objects[no['name']]
        assert (obj.matrix_world.translation - posicao(i)).length < .0001, obj.name
        if 'mesh' not in no:
            continue
        assert obj.type == 'MESH' and len(obj.data.vertices), obj.name
        malha = doc['meshes'][no['mesh']]
        caixas = [doc['accessors'][p['attributes']['POSITION']] for p in malha['primitives']]
        dims = [max(c['max'][e] for c in caixas) - min(c['min'][e] for c in caixas) for e in range(3)]
        medidas = Vector((dims[0], dims[2], dims[1]))
        assert (obj.dimensions - medidas).length < .0001, obj.name
        pecas += 1
    luzes = [obj for obj in cena.objects if obj.type == 'LIGHT']
    assert len(luzes) == len(doc['extensions']['KHR_lights_punctual']['lights'])
    for imagem in doc['images']:
        im = bpy.data.images[imagem['name']]
        assert im.packed_file and min(im.size) > 0, im.name
    print(arquivo.name, pecas, 'móveis com malha,', len(luzes), 'luzes. Escala e eixos conferidos.')


for nome in sys.argv[sys.argv.index('--') + 1:]:
    conferir(Path(nome))
