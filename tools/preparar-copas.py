"""Transforma árvores 3D (glTF do Poly Haven, CC0) nas copas da vista das janelas.

Uso: <python com bpy> tools/preparar-copas.py <pasta com os modelos> <saida.pgm> [lado]
Depois: node tools/preparar-copas.mjs <saida.pgm>, que grava assets/texturas/copas.webp

Cada copa junta cópias giradas da mesma árvore, porque uma só é rala demais para a cidade.
A imagem é cinza, com quatro copas por linha. De cima para baixo, três mapas, cada um com duas linhas
(vista de 34 graus acima e quase de lado): cobertura, luz do céu e luz do sol. As luzes vêm
multiplicadas pela cobertura. O sol vem de trás e da esquerda de quem olha; espelhar a copa o passa para a direita.
"""
import math
import random
import sys
import tempfile
from pathlib import Path

import bpy
import numpy as np
from mathutils import Euler, Matrix, Vector

PASTA, SAIDA = Path(sys.argv[1]), Path(sys.argv[2])
LADO = int(sys.argv[3]) if len(sys.argv) > 3 else 384
ALTURAS = (34, 7)
# modelo, altura do centro da folhagem, raio dela, cópias, semente
COPAS = (
    (("island_tree_01",), 3.2, 2.1, 7, 1),
    (("tree_small_02",), 3.3, 1.5, 8, 2),
    (("island_tree_02", "island_tree_01"), 2.5, 1.9, 7, 5),
    (("tree_small_02", "island_tree_01"), 3.2, 1.7, 6, 9),
)


def importar(nome):
    antes = set(bpy.data.objects)
    bpy.ops.import_scene.gltf(filepath=str(PASTA / nome / f"{nome}.gltf"))
    novos = [o for o in bpy.data.objects if o not in antes and o.type == "MESH"]
    obj = novos[0]
    obj.hide_render = True
    return obj


def render(cena, lado):
    with tempfile.TemporaryDirectory() as tmp:
        cena.render.filepath = f"{tmp}/r.exr"
        bpy.ops.render.render(write_still=True)
        im = bpy.data.images.load(f"{tmp}/r.exr")
        px = np.empty(lado * lado * 4, np.float32)
        im.pixels.foreach_get(px)
        bpy.data.images.remove(im)
    return px.reshape(lado, lado, 4)[::-1]


bpy.ops.wm.read_factory_settings(use_empty=True)
cena = bpy.context.scene
fontes = {n: importar(n) for n in {n for c in COPAS for n in c[0]}}
camera = bpy.data.objects.new("camera", bpy.data.cameras.new("camera"))
cena.collection.objects.link(camera)
cena.camera = camera
camera.data.type = "ORTHO"
camera.data.clip_end = 1000
mundo = cena.world = bpy.data.worlds.new("mundo")
mundo.use_nodes = True
fundo = mundo.node_tree.nodes["Background"]
fundo.inputs[0].default_value = (1, 1, 1, 1)
sol = bpy.data.objects.new("sol", bpy.data.lights.new("sol", "SUN"))
cena.collection.objects.link(sol)
sol.data.angle = 0.01
s = Vector((-0.55, -0.5, 0.67)).normalized()  # a câmera olha para +Y
sol.rotation_euler = (-s).to_track_quat("-Z", "Y").to_euler()
r = cena.render
r.engine = "CYCLES"
cena.cycles.samples = 96
cena.cycles.use_denoising = False  # a folha é o detalhe que interessa
cena.cycles.device = "CPU"
r.film_transparent = True
r.resolution_x = r.resolution_y = LADO
r.image_settings.file_format = "OPEN_EXR"
r.image_settings.color_mode = "RGBA"

atlas = np.zeros((LADO * 6, LADO * 4), np.float32)
for coluna, (nomes, centro, raio, copias, semente) in enumerate(COPAS):
    sorteio = random.Random(semente)
    grupo = []
    for i in range(copias):
        base = fontes[nomes[i % len(nomes)]]
        o = base.copy()
        o.hide_render = False
        cena.collection.objects.link(o)
        a = i * 2.4 + sorteio.random()
        d = raio * (0 if i == 0 else 0.45 + 0.4 * sorteio.random())
        lugar = Vector((d * math.cos(a), d * math.sin(a), raio * (0.28 if i == 0 else 0.35 * (sorteio.random() - 0.65))))
        giro = Euler((0.35 * (sorteio.random() - 0.5), 0.35 * (sorteio.random() - 0.5), sorteio.random() * 6.28)).to_matrix().to_4x4()
        escala = 0.8 + 0.4 * sorteio.random()
        o.matrix_world = Matrix.Translation(lugar) @ giro @ Matrix.Scale(escala, 4) @ Matrix.Translation((0, 0, -centro)) @ base.matrix_world
        grupo.append(o)
    camera.data.ortho_scale = raio * 4.3
    for linha, graus in enumerate(ALTURAS):
        e = math.radians(graus)
        d = Vector((0, -math.cos(e), math.sin(e)))
        camera.location = d * 60
        camera.rotation_euler = (-d).to_track_quat("-Z", "Y").to_euler()
        fundo.inputs[1].default_value, sol.data.energy = 1, 0
        ceu = render(cena, LADO)
        fundo.inputs[1].default_value, sol.data.energy = 0, math.pi
        luz = render(cena, LADO)
        alfa = ceu[..., 3]
        # tronco e raízes somem para baixo: na cidade, outra copa ou a sombra os cobre
        y = np.linspace(1, -1, LADO)[:, None]
        corte = np.clip((y + 0.72) / 0.2, 0, 1)
        mapas = [alfa * corte]
        for m in (ceu, luz):
            claro = m[..., :3] @ np.array([0.2126, 0.7152, 0.0722], np.float32)
            alto = np.percentile(claro[alfa > 0.9] if (alfa > 0.9).any() else claro, 97)
            mapas.append(np.clip(claro / alto, 0, 1) * corte)
        for k, m in enumerate(mapas):
            y0 = (k * 2 + linha) * LADO
            atlas[y0:y0 + LADO, coluna * LADO:(coluna + 1) * LADO] = m
    for o in grupo:
        bpy.data.objects.remove(o)
    print("copa", coluna + 1, flush=True)

oito = np.round(255 * np.sqrt(atlas)).astype(np.uint8)  # raiz: mais degraus no escuro
SAIDA.write_bytes(f"P5\n{oito.shape[1]} {oito.shape[0]}\n255\n".encode() + oito.tobytes())
