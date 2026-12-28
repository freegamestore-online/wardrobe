// Reads the packed meshes: gzip around a small JSON header and plain typed arrays.
export type Arrays = Record<string, Float32Array | Uint32Array | Uint16Array | Int16Array | Uint8Array | Int8Array | Int32Array>;
export interface Pack { meta: Record<string, unknown>; a: Arrays }

const KINDS = { Float32Array, Uint32Array, Uint16Array, Int16Array, Uint8Array, Int8Array, Int32Array } as const;

export function unpack(buf: ArrayBuffer): Pack {
  const n = new DataView(buf).getUint32(4, true);
  const head = JSON.parse(new TextDecoder().decode(new Uint8Array(buf, 8, n))) as {
    meta: Record<string, unknown>; arrays: { name: string; type: keyof typeof KINDS; offset: number; length: number }[];
  };
  const at = (8 + n + 3) & ~3, a: Arrays = {};
  for (const x of head.arrays) {
    const K = KINDS[x.type], size = K.BYTES_PER_ELEMENT, from = at + x.offset;
    // Some arrays start between two words, so those are copied to a fresh buffer.
    a[x.name] = from % size ? new K(buf.slice(from, from + x.length * size)) : new K(buf, from, x.length);
  }
  return { meta: head.meta, a };
}

export async function gunzip(data: ArrayBuffer): Promise<ArrayBuffer> {
  // A server or a cache may have unzipped the file already.
  const b = new Uint8Array(data);
  if (b[0] !== 0x1f || b[1] !== 0x8b) return data;
  return new Response(new Blob([data]).stream().pipeThrough(new DecompressionStream("gzip"))).arrayBuffer();
}
