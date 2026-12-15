import { cborIntMapGet, cborMapGet, decodeCbor } from './cbor';

describe('cbor decoder', () => {
  it('decodes unsigned and negative integers across 1/2/4/8-byte arguments', () => {
    expect(decodeCbor(Buffer.from([0x05]))).toBe(5n);
    expect(decodeCbor(Buffer.from([0x18, 0x20]))).toBe(32n);
    expect(decodeCbor(Buffer.from([0x19, 0x01, 0x00]))).toBe(256n);
    expect(decodeCbor(Buffer.from([0x1a, 0x00, 0x01, 0x00, 0x00]))).toBe(65536n);
    expect(decodeCbor(Buffer.from([0x1b, 0, 0, 0, 0, 0, 0, 0x01, 0x00]))).toBe(256n);
    expect(decodeCbor(Buffer.from([0x20]))).toBe(-1n);
    expect(decodeCbor(Buffer.from([0x38, 0x63]))).toBe(-100n);
  });

  it('decodes byte strings, text strings, booleans, null, arrays, and maps', () => {
    expect(decodeCbor(Buffer.from([0x42, 0xaa, 0xbb]))).toEqual(Buffer.from([0xaa, 0xbb]));
    expect(decodeCbor(Buffer.from([0x62, 0x68, 0x69]))).toBe('hi');
    expect(decodeCbor(Buffer.from([0xf4]))).toBe(false);
    expect(decodeCbor(Buffer.from([0xf5]))).toBe(true);
    expect(decodeCbor(Buffer.from([0xf6]))).toBeNull();
    expect(decodeCbor(Buffer.from([0x82, 0x01, 0x02]))).toEqual([1n, 2n]);

    // Map { "a": 1, -2: "ok" }
    const map = decodeCbor(Buffer.from([0xa2, 0x61, 0x61, 0x01, 0x21, 0x62, 0x6f, 0x6b]));
    expect(cborMapGet(map, 'a')).toBe(1n);
    expect(cborMapGet(map, 'missing')).toBeUndefined();
    expect(cborMapGet('not-a-map', 'a')).toBeUndefined();
    expect(cborIntMapGet(map, -2)).toBe('ok');
    expect(cborIntMapGet(map, 99)).toBeUndefined();
    expect(cborIntMapGet('not-a-map', -2)).toBeUndefined();

    const numKeyMap = new Map<any, any>([[3, 'three']]);
    expect(cborIntMapGet(numKeyMap, 3)).toBe('three');
  });

  it('throws on truncated input, unsupported additional info, simple values, major types, or trailing bytes', () => {
    expect(() => decodeCbor(Buffer.alloc(0))).toThrow('unexpected end of input');
    expect(() => decodeCbor(Buffer.from([0x45, 0x01]))).toThrow('unexpected end of input');
    expect(() => decodeCbor(Buffer.from([0x1f]))).toThrow('unsupported additional info');
    expect(() => decodeCbor(Buffer.from([0xf9, 0x00, 0x00]))).toThrow('unsupported simple value');
    expect(() => decodeCbor(Buffer.from([0xc0, 0x00]))).toThrow('unsupported major type');
    expect(() => decodeCbor(Buffer.from([0x01, 0x02]))).toThrow('trailing bytes');
  });
});
