#!/usr/bin/env python3
"""Gera assets/print.png e assets/demo.gif (820x460) do ARA 441 Teia.

Os números e as posições vêm da saída real de `bin/ara441 demo --json`;
o desenho imita a interface: canto de porão de tijolos, teia com fios
radiais/concêntricos, módulos como gotas de orvalho, ciclo âmbar
tremendo e a aranha pendurada. Requer Pillow (só para gerar assets;
a ferramenta em si é TypeScript com zero dependências).
"""

import json
import math
import subprocess
import sys
from pathlib import Path

from PIL import Image, ImageDraw, ImageFont

RAIZ = Path(__file__).resolve().parent.parent
L, A = 820, 460
SERIF = "/usr/share/fonts/truetype/dejavu/DejaVuSerif.ttf"
SERIF_B = "/usr/share/fonts/truetype/dejavu/DejaVuSerif-Bold.ttf"
MONO = "/usr/share/fonts/truetype/dejavu/DejaVuSansMono.ttf"

FUNDO = (23, 18, 16)
TIJOLO = (33, 26, 21)
FIO_FUNDO = (74, 63, 51)
FIO = (185, 168, 136)
AMBAR = (224, 164, 88)
GOTA = (207, 227, 224)
ORFAO = (110, 98, 85)
CREME = (232, 220, 196)
PAPEL = (233, 220, 188)
TINTA = (58, 45, 28)

# Centro/raio da teia no quadro (título/etiqueta à esquerda).
CX, CY, RAIO = 548, 232, 188


def fonte(caminho, tamanho):
    return ImageFont.truetype(caminho, tamanho)


def dados_reais():
    saida = subprocess.run(
        [str(RAIZ / "bin" / "ara441"), "demo", "--json"],
        capture_output=True, text=True, check=True,
    )
    return json.loads(saida.stdout)


def px(x):
    return CX + (x - 0.5) * 2 * RAIO


def py(y):
    return CY + (y - 0.5) * 2 * RAIO


def desenhar_parede(d):
    d.rectangle([0, 0, L, A], fill=FUNDO)
    for linha in range(9):
        y = linha * 58
        d.line([0, y, L, y], fill=TIJOLO, width=3)
        desloc = 0 if linha % 2 == 0 else 70
        for x in range(desloc, L, 140):
            d.line([x, y, x, y + 58], fill=TIJOLO, width=3)
    # Sombra suave nas bordas (vinheta).
    for i in range(30):
        alfa = int(70 * (1 - i / 30))
        d.rectangle([i, i, L - 1 - i, A - 1 - i], outline=(0, 0, 0, alfa))


def desenhar_fundo_teia(d):
    for i in range(14):
        ang = i / 14 * math.pi * 2 + 0.22
        d.line([CX, CY, CX + math.cos(ang) * (RAIO + 30),
                CY + math.sin(ang) * (RAIO + 30)], fill=FIO_FUNDO, width=1)
    for fracao in (0.28, 0.5, 0.72, 0.94, 1.1):
        pontos = []
        for j in range(15):
            ang = j / 14 * math.pi * 2 + 0.22
            barriga = 1 if j % 2 == 0 else 0.92
            pontos.append((CX + math.cos(ang) * RAIO * fracao * barriga,
                           CY + math.sin(ang) * RAIO * fracao * barriga))
        d.line(pontos, fill=FIO_FUNDO, width=1)


def linha_tracejada(d, p1, p2, cor, largura, fase):
    dist = math.hypot(p2[0] - p1[0], p2[1] - p1[1])
    if dist == 0:
        return
    ux, uy = (p2[0] - p1[0]) / dist, (p2[1] - p1[1]) / dist
    t = -(fase % 10)
    while t < dist:
        ini = max(t, 0)
        fim = min(t + 6, dist)
        if fim > ini:
            d.line([p1[0] + ux * ini, p1[1] + uy * ini,
                    p1[0] + ux * fim, p1[1] + uy * fim], fill=cor, width=largura)
        t += 10


def desenhar_aranha(d, cx, cy, s=13):
    d.line([cx, 0, cx, cy - s * 1.1], fill=(138, 122, 99), width=1)
    patas = [(-1.5, -1.1, -2.6, -0.4), (-1.7, -0.4, -2.9, 0.5),
             (-1.6, 0.4, -2.7, 1.4), (-1.2, 1.0, -2.0, 2.2),
             (1.5, -1.2, 2.7, -0.5), (1.8, -0.4, 3.0, 0.4),
             (1.6, 0.4, 2.8, 1.3), (1.2, 1.0, 2.1, 2.1)]
    for jx, jy, fx, fy in patas:
        d.line([cx, cy, cx + jx * s, cy + jy * s, cx + fx * s, cy + fy * s],
               fill=(138, 122, 99), width=3, joint="curve")
    d.ellipse([cx - s * 0.85, cy - s * 0.3, cx + s * 0.85, cy + s * 1.8],
              fill=(36, 27, 20), outline=(138, 122, 99), width=2)
    d.arc([cx - s * 0.5, cy + s * 0.2, cx + s * 0.5, cy + s * 1.0],
          start=15, end=165, fill=(201, 138, 61), width=2)
    d.ellipse([cx - s * 0.52, cy - s * 0.97, cx + s * 0.52, cy + s * 0.07],
              fill=(46, 33, 24), outline=(138, 122, 99), width=2)
    d.ellipse([cx - s * 0.26, cy - s * 0.66, cx - s * 0.1, cy - s * 0.5], fill=CREME)
    d.ellipse([cx + s * 0.1, cy - s * 0.66, cx + s * 0.26, cy - s * 0.5], fill=CREME)


def desenhar_etiqueta(d, rel, legenda):
    # Fio e etiqueta de papel à esquerda.
    for y in range(0, 44, 8):
        d.line([128, y, 128, y + 5], fill=FIO, width=1)
    d.rounded_rectangle([26, 44, 252, 342], radius=8, fill=PAPEL)
    d.ellipse([121, 52, 135, 66], fill=FUNDO, outline=(138, 122, 99), width=2)
    d.text((44, 76), "ARA 441", font=fonte(SERIF_B, 30), fill=TINTA)
    d.text((44, 112), "Teia", font=fonte(SERIF_B, 30), fill=(138, 77, 29))
    d.text((44, 150), "Quem puxa um fio,", font=fonte(SERIF, 15), fill=(107, 84, 58))
    d.text((44, 170), "sente a teia inteira.", font=fonte(SERIF, 15), fill=(107, 84, 58))
    r = rel["resumo"]
    linhas = [
        f"{r['modulos']} módulos · {r['fios']} fios",
        f"{r['chamadas']} chamadas · {r['ciclos']} ciclo",
        f"centro: config (4 dep.)",
        f"{r['orfaos']} órfão · {r['folhas']} folhas",
        f"profundidade {r['profundidadeMaxima']}",
    ]
    for i, linha in enumerate(linhas):
        d.text((44, 204 + i * 24), linha, font=fonte(MONO, 14), fill=TINTA)
    d.text((26, 420), legenda, font=fonte(SERIF, 15), fill=(203, 191, 165))


def quadro(rel, fios_visiveis, fase, aranha_y, legenda):
    img = Image.new("RGB", (L, A), FUNDO)
    d = ImageDraw.Draw(img, "RGBA")
    desenhar_parede(d)
    desenhar_fundo_teia(d)
    por_caminho = {m["caminho"]: m for m in rel["modulos"]}
    for i, fio in enumerate(rel["fios"]):
        if i >= fios_visiveis:
            break
        de, para = por_caminho[fio["de"]], por_caminho[fio["para"]]
        p1, p2 = (px(de["x"]), py(de["y"])), (px(para["x"]), py(para["y"]))
        if fio["noCiclo"]:
            tremor = math.sin(fase * 1.7) * 2.2
            meio = ((p1[0] + p2[0]) / 2, (p1[1] + p2[1]) / 2 + tremor)
            linha_tracejada(d, p1, meio, AMBAR, 3, fase * 3)
            linha_tracejada(d, meio, p2, AMBAR, 3, fase * 3)
        else:
            d.line([p1, p2], fill=FIO + (215,), width=2)
    for m in rel["modulos"]:
        x, y = px(m["x"]), py(m["y"])
        r = 6 + m["acoplamento"] * 1.5
        cor = AMBAR if m["noCiclo"] else ORFAO if m["orfao"] else GOTA
        d.ellipse([x - r, y - r, x + r, y + r], fill=cor + (70,), outline=cor, width=2)
        d.ellipse([x - r * 0.45, y - r * 0.55, x - r * 0.12, y - r * 0.22],
                  fill=(244, 239, 226))
        nome = m["nome"]
        largura = d.textlength(nome, font=fonte(SERIF, 14))
        dist = math.hypot(x - CX, y - CY)
        ux, uy = (0, -1) if dist == 0 else ((x - CX) / dist, (y - CY) / dist)
        tx = x + ux * (r + 6)
        if ux < -0.3:
            tx -= largura
        elif abs(ux) <= 0.3:
            tx -= largura / 2
        ty = y + uy * (r + 6) - 8
        d.text((tx + 1, ty + 1), nome, font=fonte(SERIF, 14), fill=(0, 0, 0))
        d.text((tx, ty), nome, font=fonte(SERIF, 14), fill=CREME)
    desenhar_aranha(d, 322 + math.sin(fase * 0.35) * 5, aranha_y)
    desenhar_etiqueta(d, rel, legenda)
    return img


def main():
    rel = dados_reais()
    total_fios = len(rel["fios"])

    print_img = quadro(rel, total_fios, fase=3, aranha_y=74,
                       legenda="fio âmbar tremendo = ciclo token ⇄ usuario")
    print_img.save(RAIZ / "assets" / "print.png")

    quadros = []
    # 1) A teia é tecida fio a fio; 2) o ciclo treme e a aranha desce;
    # 3) repouso com a legenda do centro.
    for i in range(total_fios + 1):
        quadros.append(quadro(rel, i, fase=i, aranha_y=58,
                              legenda="tecendo os fios de import…"))
    for i in range(18):
        quadros.append(quadro(
            rel, total_fios, fase=i, aranha_y=58 + min(i, 10) * 2.2,
            legenda="o fio âmbar treme: ciclo token ⇄ usuario"))
    for i in range(14):
        quadros.append(quadro(
            rel, total_fios, fase=i, aranha_y=80 - min(i, 8) * 1.4,
            legenda="centro da teia: config, com 4 dependentes"))
    quadros[0].save(
        RAIZ / "assets" / "demo.gif", save_all=True,
        append_images=quadros[1:], duration=220, loop=0, optimize=True,
    )
    print(f"print.png e demo.gif gerados ({len(quadros)} quadros, "
          f"{total_fios} fios da saída real)")
    return 0


if __name__ == "__main__":
    sys.exit(main())
