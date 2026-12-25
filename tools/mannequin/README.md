# Maniquí 3D de la galería

`mannequin.py` convierte la malla humana de [MakeHuman](https://github.com/makehumancommunity/makehuman) (recursos
con licencia CC0, texto en `licenses/MakeHuman-assets-CC0.md`) en el cuerpo liso que usan las figuras 3D
(`src/gallery/three/mannequin/mannequin.bin`). La cabeza no sale de MakeHuman: es un óvalo con las medidas de `HEAD`
(`src/gallery/three/rig.ts`), rígido, sin cara. Los grosores de brazos, piernas, pies y tronco también se ajustan a
los de `rig.ts`, que son los que miden las pruebas.

Solo hace falta para rehacer el archivo (si cambian las medidas de `rig.ts` o la forma):

```bash
git clone --depth 1 https://github.com/makehumancommunity/makehuman /ruta/makehuman   # commit usado: a8bc2d54
pip install numpy scipy
MH=/ruta/makehuman python3 tools/mannequin/mannequin.py src/gallery/three/mannequin
```
