/**
 * Minimal CBOR decoder (RFC 8949) covering exactly what Apple App Attest
 * objects use: maps, arrays, unsigned/negative integers, byte strings,
 * text strings, booleans and null. Indefinite-length items and floats
 * are rejected — App Attest never emits them, and a strict decoder is
 * safer than a permissive one for a security parser.
 */

export type CborValue =
  | number
  | bigint
  | string
  | boolean
  | null
  | Buffer
  | CborValue[]
  | Map<CborValue, CborValue>;

class Reader {
  offset = 0;

  constructor(private readonly buf: Buffer) {}

  byte(): number {
    if (this.offset >= this.buf.length) throw new Error('CBOR: unexpected end of input');
    return this.buf[this.offset++]!;
  }

  take(length: number): Buffer {
    if (this.offset + length > this.buf.length) throw new Error('CBOR: unexpected end of input');
    const out = this.buf.subarray(this.offset, this.offset + length);
    this.offset += length;
    return out;
  }

  argument(additionalInfo: number): bigint {
    if (additionalInfo < 24) return BigInt(additionalInfo);
    if (additionalInfo === 24) return BigInt(this.byte());
    if (additionalInfo === 25) return BigInt(this.take(2).readUInt16BE(0));
    if (additionalInfo === 26) return BigInt(this.take(4).readUInt32BE(0));
    if (additionalInfo === 27) return this.take(8).readBigUInt64BE(0);
    throw new Error(`CBOR: unsupported additional info ${additionalInfo}`);
  }

  value(): CborValue {
    const initial = this.byte();
    const majorType = initial >> 5;
    const additionalInfo = initial & 0x1f;

    switch (majorType) {
      case 0:
        return this.argument(additionalInfo);
      case 1:
        return -1n - this.argument(additionalInfo);
      case 2:
        return Buffer.from(this.take(Number(this.argument(additionalInfo))));
      case 3:
        return this.take(Number(this.argument(additionalInfo))).toString('utf8');
      case 4: {
        const length = Number(this.argument(additionalInfo));
        const items: CborValue[] = [];
        for (let i = 0; i < length; i++) items.push(this.value());
        return items;
      }
      case 5: {
        const length = Number(this.argument(additionalInfo));
        const map = new Map<CborValue, CborValue>();
        for (let i = 0; i < length; i++) {
          const key = this.value();
          map.set(key, this.value());
        }
        return map;
      }
      case 7: {
        if (additionalInfo === 20) return false;
        if (additionalInfo === 21) return true;
        if (additionalInfo === 22) return null;
        throw new Error(`CBOR: unsupported simple value ${additionalInfo}`);
      }
      default:
        throw new Error(`CBOR: unsupported major type ${majorType}`);
    }
  }
}

export function decodeCbor(input: Buffer): CborValue {
  const reader = new Reader(input);
  const value = reader.value();
  if (reader.offset !== input.length) {
    throw new Error('CBOR: trailing bytes after top-level value');
  }
  return value;
}

/** Reads a text-keyed field from a decoded CBOR map. */
export function cborMapGet(map: CborValue, key: string): CborValue | undefined {
  if (!(map instanceof Map)) return undefined;
  for (const [k, v] of map.entries()) {
    if (k === key) return v;
  }
  return undefined;
}

/** Reads an integer-keyed field (COSE keys use integer labels). */
export function cborIntMapGet(map: CborValue, key: number): CborValue | undefined {
  if (!(map instanceof Map)) return undefined;
  for (const [k, v] of map.entries()) {
    if (typeof k === 'bigint' && k === BigInt(key)) return v;
    if (typeof k === 'number' && k === key) return v;
  }
  return undefined;
}
