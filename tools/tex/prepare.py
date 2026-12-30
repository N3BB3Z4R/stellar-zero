"""Prepare the CC0 / NASA textures and skies used by the game.

Usage (downloads are untrusted data, keep -I):
  uv run --with pillow --with numpy --with opencv-python-headless --with OpenEXR python -I tools/tex/prepare.py <download_dir>

<download_dir> layout:
  <ambientCGId>/<ambientCGId>.zip          from https://ambientcg.com/get?file=<ID>_2K-JPG.zip
  <polyhavenTexId>/<id>_<map>_2k.jpg       maps diff, nor_gl, ao, rough, disp
  hdr_<polyhavenHdriId>/<id>_2k.hdr
  nasa_stars/starmap_2020_4k.exr           https://svs.gsfc.nasa.gov/4851/
"""
import io
import json
import sys
import zipfile
from pathlib import Path

import cv2
import numpy as np
import OpenEXR
from PIL import Image

ROOT = Path(__file__).resolve().parents[2]
TEX = ROOT / "arte" / "tex"  # originales; luego, node tools/empaqueta.mjs
HDRI = ROOT / "arte" / "hdri"
SIZE = 1024

# slot, source ("acg" or "ph"), asset id
SLOTS = [
    ("metal_plate", "acg", "MetalPlates013"),
    ("metal_painted", "acg", "PaintedMetal012"),
    ("rust", "acg", "Rust007"),
    ("steel", "acg", "Metal009"),
    ("brass", "acg", "Metal007"),
    ("concrete", "acg", "Concrete031"),
    ("sandstone", "ph", "sandstone_blocks_05"),
    ("rock", "acg", "Rock030"),
    ("basalt", "acg", "Rock035"),
    ("ice", "acg", "Ice004"),
    ("snow", "acg", "Snow006"),
    ("coral", "ph", "coral_fort_wall_01"),
    ("moss", "acg", "Ground037"),
    ("asphalt", "acg", "Asphalt015"),
    ("fabric", "acg", "Fabric030"),
    ("grate", "acg", "DiamondPlate008C"),
    ("lava", "acg", "Lava001"),
    ("sand", "acg", "Ground054"),
]
PH_AUTHORS = {
    "sandstone_blocks_05": "Rob Tuytel",
    "coral_fort_wall_01": "Dimitrios Savva, Rico Cilliers",
    "kloofendal_48d_partly_cloudy_puresky": "Greg Zaal, Jarod Guest",
    "overcast_soil_puresky": "Jarod Guest, Sergej Majboroda",
    "kloppenheim_06_puresky": "Greg Zaal, Jarod Guest",
    "the_sky_is_on_fire": "Greg Zaal, Rico Cilliers",
    "rooftop_night": "Greg Zaal",
    "belfast_sunset_puresky": "Dimitrios Savva, Greg Zaal, Jarod Guest",
}
SKIES = [
    ("w1", "kloofendal_48d_partly_cloudy_puresky"),
    ("w2", "overcast_soil_puresky"),
    ("w3", "kloppenheim_06_puresky"),
    ("w4", "starmap_2020"),
    ("w5", "the_sky_is_on_fire"),
    ("w6", "rooftop_night"),
    ("w7", "belfast_sunset_puresky"),
]


def to_linear(c):
    return np.where(c <= 0.04045, c / 12.92, ((c + 0.055) / 1.055) ** 2.4)


def to_srgb(c):
    c = np.clip(c, 0, 1)
    return np.where(c <= 0.0031308, c * 12.92, 1.055 * c ** (1 / 2.4) - 0.055)


def resize(im):
    return im.resize((SIZE, SIZE), Image.LANCZOS)


def gray(im):
    """8 or 16 bit grey map to 8 bit at SIZE."""
    a = np.asarray(im)
    if a.ndim == 3:
        a = a[..., 0]
    if a.dtype != np.uint8:
        a = (a.astype(np.float32) / 257).round().astype(np.uint8)
    return resize(Image.fromarray(a, "L"))


def load_maps(dl, source, asset):
    """Return {color, normal, ao, rough, disp, emission} as PIL images (or None)."""
    out = {}
    if source == "acg":
        keys = {"color": "Color", "normal": "NormalGL", "ao": "AmbientOcclusion",
                "rough": "Roughness", "disp": "Displacement", "emission": "Emission"}
        with zipfile.ZipFile(dl / asset / f"{asset}.zip") as z:
            names = set(z.namelist())
            for k, suffix in keys.items():
                name = f"{asset}_2K-JPG_{suffix}.jpg"
                if name in names:  # read in memory, nothing is extracted
                    out[k] = Image.open(io.BytesIO(z.read(name)))
    else:
        keys = {"color": "diff", "normal": "nor_gl", "ao": "ao", "rough": "rough", "disp": "disp"}
        for k, suffix in keys.items():
            f = dl / asset / f"{asset}_{suffix}_2k.jpg"
            if f.exists():
                out[k] = Image.open(f)
    return out


def textures(dl):
    TEX.mkdir(parents=True, exist_ok=True)
    manifest = []
    for slot, source, asset in SLOTS:
        m = load_maps(dl, source, asset)
        color = np.asarray(resize(m["color"].convert("RGB")), np.float32) / 255
        note = None
        if slot == "ice":  # source is green-grey; shift to glacial blue
            color = to_srgb(to_linear(color) * np.array([0.60, 0.90, 1.30]))
            note = "color tinted blue"
        if slot == "basalt":  # source albedo is almost black, lift it
            color = to_srgb(to_linear(color) * 2.5)
            note = "color brightened 2.5x (linear)"
        if slot == "metal_painted":  # keep near neutral so the game can tint it
            lum = color @ np.array([0.2126, 0.7152, 0.0722])
            color = color * 0.4 + lum[..., None] * 0.6
            note = "color desaturated 60%"
        color8 = (np.clip(color, 0, 1) * 255).round().astype(np.uint8)
        Image.fromarray(color8).save(TEX / f"{slot}_c.jpg", quality=90)
        resize(m["normal"].convert("RGB")).save(TEX / f"{slot}_n.jpg", quality=92, subsampling=0)

        ao = gray(m["ao"]) if "ao" in m else Image.new("L", (SIZE, SIZE), 255)
        rough = gray(m["rough"]) if "rough" in m else Image.new("L", (SIZE, SIZE), 128)
        disp = gray(m["disp"]) if "disp" in m else Image.new("L", (SIZE, SIZE), 128)
        Image.merge("RGB", (ao, rough, disp)).save(TEX / f"{slot}_m.jpg", quality=92, subsampling=0)

        entry = {
            "slot": slot,
            "meanColorLinear": [round(float(v), 4) for v in to_linear(color8 / 255).mean((0, 1))],
            "meanRoughness": round(float(np.asarray(rough).mean() / 255), 4),
            "hasAO": "ao" in m,
            "hasHeight": "disp" in m,
            "source": asset,
            "author": "Lennart Demes (ambientCG)" if source == "acg" else PH_AUTHORS[asset],
            "url": f"https://ambientcg.com/view?id={asset}" if source == "acg"
                   else f"https://polyhaven.com/a/{asset}",
            "license": "CC0",
        }
        if "emission" in m:
            resize(m["emission"].convert("RGB")).save(TEX / f"{slot}_e.jpg", quality=90)
            entry["emissionMap"] = f"{slot}_e.jpg"
        if note:
            entry["note"] = note
        manifest.append(entry)
    (ROOT / "public" / "tex" / "manifest.json").write_text(json.dumps(manifest, indent=2), encoding="utf-8")


def sky_stats(rgb):
    """Solid-angle weighted mean luminance and brightest spot (three.js equirectUV)."""
    h, w = rgb.shape[:2]
    lum = rgb @ np.array([0.2126, 0.7152, 0.0722], np.float32)
    el = (0.5 - (np.arange(h) + 0.5) / h) * np.pi
    weight = np.cos(el)
    mean = float((lum * weight[:, None]).sum() / (weight.sum() * w))
    # blur so that the sun disc wins over single hot pixels
    blur = cv2.GaussianBlur(np.concatenate([lum[:, -32:], lum, lum[:, :32]], 1), (0, 0), 4)[:, 32:-32]
    y, x = np.unravel_index(int(np.argmax(blur)), blur.shape)
    az = ((x + 0.5) / w - 0.5) * 360
    elev = float(np.degrees(el[y]))
    a, e = np.radians(az), np.radians(elev)
    direction = [np.cos(e) * np.cos(a), np.sin(e), np.cos(e) * np.sin(a)]
    return mean, round(float(az), 1), round(elev, 1), [round(float(v), 4) for v in direction]


def skies(dl):
    HDRI.mkdir(parents=True, exist_ok=True)
    manifest = []
    for world, asset in SKIES:
        if asset == "starmap_2020":
            with OpenEXR.File(str(dl / "nasa_stars" / "starmap_2020_4k.exr")) as f:
                ch = f.channels()
                if "RGB" in ch:
                    rgb = ch["RGB"].pixels
                elif "RGBA" in ch:
                    rgb = ch["RGBA"].pixels[..., :3]
                else:
                    rgb = np.stack([ch[c].pixels for c in "RGB"], -1)
                rgb = np.array(rgb, np.float32)
            rgb = cv2.resize(np.maximum(rgb, 0), (2048, 1024), interpolation=cv2.INTER_AREA)
            author = "NASA/Goddard Space Flight Center Scientific Visualization Studio; Gaia DR2: ESA/Gaia/DPAC"
            url = "https://svs.gsfc.nasa.gov/4851/"
            licence = "NASA media usage guidelines (credit required)"
        else:
            bgr = cv2.imread(str(dl / f"hdr_{asset}" / f"{asset}_2k.hdr"), cv2.IMREAD_UNCHANGED)
            rgb = np.ascontiguousarray(bgr[..., ::-1])
            author = PH_AUTHORS[asset]
            url = f"https://polyhaven.com/a/{asset}"
            licence = "CC0"
        cv2.imwrite(str(HDRI / f"{world}.hdr"), np.ascontiguousarray(rgb[..., ::-1]))
        mean, az, el, direction = sky_stats(rgb)
        manifest.append({
            "world": world, "file": f"{world}.hdr", "source": asset, "author": author,
            "url": url, "license": licence, "meanLuminance": round(mean, 5),
            "sun": {"azimuthDeg": az, "elevationDeg": el, "direction": direction},
        })
    doc = {
        "convention": "three.js equirectUV: azimuthDeg = atan2(z, x), elevationDeg = asin(y); "
                      "sun = brightest spot after a small blur (not meaningful for overcast or star skies)",
        "skies": manifest,
    }
    (ROOT / "public" / "hdri" / "manifest.json").write_text(json.dumps(doc, indent=2), encoding="utf-8")


def credits():
    path = ROOT / "CREDITS.md"
    if path.exists():  # other people may have added lines by hand
        print("CREDITS.md exists, not overwritten")
        return
    lines = ["# Créditos", "", "| Recurso | Uso | Autor | Licencia | Enlace |", "|---|---|---|---|---|"]
    for t in json.loads((ROOT / "public" / "tex" / "manifest.json").read_text(encoding="utf-8")):
        lines.append(f"| {t['source']} | textura `{t['slot']}` | {t['author']} | CC0 1.0 | {t['url']} |")
    for s in json.loads((ROOT / "public" / "hdri" / "manifest.json").read_text(encoding="utf-8"))["skies"]:
        lic = "CC0 1.0" if s["license"] == "CC0" else "Uso permitido por NASA citando la fuente"
        lines.append(f"| {s['source']} | cielo `{s['world']}` | {s['author']} | {lic} | {s['url']} |")
    lines += [
        "",
        "Licencias: https://docs.ambientcg.com/license , https://polyhaven.com/license , "
        "https://www.nasa.gov/nasa-brand-center/images-and-media/ . "
        "El uso de material de NASA no implica su respaldo.",
        "",
        "Las texturas están reducidas a 1024 px y reempaquetadas; `ice` está teñida de azul, "
        "`basalt` aclarada y `metal_painted` desaturada. El mapa estelar está reducido a 2K.",
        "",
        "## Código",
        "",
        "- firing-order, de Meenic, licencia MIT: https://github.com/Meenic/firing-order",
        "- three.js, licencia MIT: https://github.com/mrdoob/three.js",
        "",
    ]
    path.write_text("\n".join(lines), encoding="utf-8")


def main():
    dl = Path(sys.argv[1]).resolve()
    textures(dl)
    skies(dl)
    credits()
    total = sum(f.stat().st_size for d in (TEX, HDRI) for f in d.rglob("*") if f.is_file())
    print(f"public/tex + public/hdri: {total / 1e6:.1f} MB")


if __name__ == "__main__":
    main()
