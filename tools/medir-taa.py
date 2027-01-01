"""Mede os PNGs de comparar-taa.mjs com NumPy e Pillow, antes de comprimir o vídeo."""
from math import cos, sin, tan
from pathlib import Path

import numpy as np
from PIL import Image

PASTA = Path(__file__).resolve().parents[1] / 'fotos' / 'taa'


def base(giro, inclinacao):
    a, b = giro, inclinacao
    return np.array([[cos(a), 0, sin(a)],
                     [-sin(a)*sin(b), cos(b), cos(a)*sin(b)],
                     [-sin(a)*cos(b), -sin(b), cos(a)*cos(b)]])


def alinhar(arquivo, raios, inclinacao, giro):
    # Só a rotação muda. Segue cada raio da pose de parada e interpola os quatro pixels.
    rotacao = base(giro, inclinacao) @ base(0, inclinacao).T
    u, v, w = np.einsum('ij,jkl->ikl', rotacao, raios)
    x, y = 639.5 - focal*u/w, 359.5 + focal*v/w
    i, j = x.astype(int), y.astype(int)
    x, y = x-i, y-j
    with Image.open(arquivo) as imagem:
        assert imagem.size == (1280, 720)
        m = np.asarray(imagem.convert('L'), dtype=float)
    return ((m[j, i]*(1-x) + m[j, i+1]*x)*(1-y)
            + (m[j+1, i]*(1-x) + m[j+1, i+1]*x)*y)


focal = 360 / tan(1.15/2)
for cena, inclinacao, recorte in [('sala', -.18, (380, 365, 630, 465)),
                                  ('varanda', -.05, (200, 260, 1080, 400))]:
    x0, y0, x1, y1 = recorte
    y, x = np.mgrid[y0:y1, x0:x1]
    raios = np.array([x-639.5, 359.5-y, np.full(x.shape, -focal)])
    for lado in ['antes', 'depois']:
        for etapa, intervalo in [('giro', range(30)), ('parada', range(41, 60)), ('retomada', range(60, 90))]:
            quadros = []
            for t in intervalo:
                giro = .004 * (t-29 if t < 30 else max(0, t-59))
                arquivo = PASTA / lado / f'{cena}-{t}.png'
                quadros.append(alinhar(arquivo, raios, inclinacao, giro))
            # Menos contraste também reduz a oscilação. Registra ambos para identificar borrões.
            oscilacao = np.std(quadros, axis=0).mean()
            contraste = np.abs(np.diff(quadros, axis=2)).mean()
            print(cena, lado, etapa, f'oscilação {oscilacao:.3f}, contraste {contraste:.3f}', flush=True)
