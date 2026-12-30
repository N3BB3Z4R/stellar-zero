"""Lo importado de otro GLB sale con el color de vértice en coma flotante y tres canales; el empaquetador lo quiere en enteros de 16 bits y cuatro, como lo escribe el kit. Suelto: python glb_color.py fichero.glb"""
import json, struct, sys

def a_16_bits(path):
    with open(path, 'rb') as f:
        d = f.read()
    n = struct.unpack_from('<I', d, 12)[0]
    j, b = json.loads(d[20:20 + n]), bytearray(d[28 + n:])
    for i in sorted({p['attributes']['COLOR_0'] for m in j['meshes'] for p in m['primitives']}):
        a = j['accessors'][i]
        if a['componentType'] == 5123 and a['type'] == 'VEC4':
            continue
        assert a['componentType'] == 5126, a
        v, c = j['bufferViews'][a['bufferView']], 4 if a['type'] == 'VEC4' else 3
        paso, ini, out = v.get('byteStride', c * 4), v.get('byteOffset', 0) + a.get('byteOffset', 0), bytearray()
        for e in range(a['count']):
            q = struct.unpack_from('<3f', b, ini + e * paso)
            out += struct.pack('<4H', *(round(min(1, max(0, x)) * 65535) for x in q), 65535)
        b += bytes(-len(b) % 4)
        j['bufferViews'].append({'buffer': 0, 'byteOffset': len(b), 'byteLength': len(out)})
        a.update(bufferView=len(j['bufferViews']) - 1, byteOffset=0, componentType=5123, type='VEC4', normalized=True)
        b += out
    b += bytes(-len(b) % 4)
    j['buffers'][0]['byteLength'] = len(b)
    s = json.dumps(j, separators=(',', ':')).encode()
    s += b' ' * (-len(s) % 4)
    with open(path, 'wb') as f:
        f.write(struct.pack('<4sII', b'glTF', 2, 28 + len(s) + len(b)) + struct.pack('<I4s', len(s), b'JSON') + s + struct.pack('<I4s', len(b), b'BIN\0') + b)

if __name__ == '__main__' and sys.argv[-1].endswith('.glb'):
    a_16_bits(sys.argv[-1])
