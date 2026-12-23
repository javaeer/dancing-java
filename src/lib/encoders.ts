/**
 * Pure encoding & queueing math helpers shared between interactive labs and Vitest unit tests.
 */

/** Unsigned base-128 Varint encoder matching Protobuf wire format (wire type 0). */
export function encodeVarint(value: number): number[] {
  if (!Number.isInteger(value) || value < 0) {
    throw new RangeError('Varint expects a non-negative safe integer');
  }
  const bytes: number[] = [];
  let v = BigInt(value);
  do {
    let byte = Number(v & 0x7fn);
    v >>= 7n;
    if (v > 0n) {
      byte |= 0x80;
    }
    bytes.push(byte);
  } while (v > 0n);
  return bytes;
}

/** Decode an unsigned Varint byte array back to a non-negative number. */
export function decodeVarint(bytes: number[]): number {
  let result = 0n;
  let shift = 0n;
  for (let i = 0; i < bytes.length; i++) {
    const b = bytes[i];
    if (b < 0 || b > 255) {
      throw new RangeError(`Invalid byte value: ${b}`);
    }
    result |= BigInt(b & 0x7f) << shift;
    if ((b & 0x80) === 0) {
      return Number(result);
    }
    shift += 7n;
    if (shift > 63n) {
      throw new RangeError('Varint overflow');
    }
  }
  throw new RangeError('Truncated Varint sequence');
}

/** ZigZag encode signed 32-bit integer into unsigned integer so small negatives stay compact. */
export function zigzagEncode(n: number): number {
  if (!Number.isInteger(n)) {
    throw new RangeError('ZigZag expects an integer');
  }
  return ((n << 1) ^ (n >> 31)) >>> 0;
}

/** ZigZag decode unsigned 32-bit integer back into signed integer. */
export function zigzagDecode(u: number): number {
  const v = u >>> 0;
  return (v >>> 1) ^ -(v & 1);
}

/** Format a byte array as uppercase hex tokens, e.g. ['08', '96', '01']. */
export function toHexBytes(bytes: number[]): string[] {
  return bytes.map((b) => b.toString(16).toUpperCase().padStart(2, '0'));
}

export interface ProtobufFieldEncoding {
  fieldNumber: number;
  wireType: 0;
  tag: number;
  tagBytes: number[];
  encodedPayloadValue: number;
  payloadBytes: number[];
  totalBytes: number[];
  hex: string[];
  binary: string[];
}

/** Encode a Protobuf varint field (`int32`/`uint32`/`sint32`). */
export function encodeProtobufField(
  fieldNumber: number,
  value: number,
  signedZigZag = false,
): ProtobufFieldEncoding {
  if (!Number.isInteger(fieldNumber) || fieldNumber < 1) {
    throw new RangeError('Protobuf fieldNumber must be >= 1');
  }
  const wireType = 0 as const;
  const tag = (fieldNumber << 3) | wireType;
  const tagBytes = encodeVarint(tag);
  const encodedPayloadValue = signedZigZag ? zigzagEncode(value) : value >>> 0;
  const payloadBytes = encodeVarint(encodedPayloadValue);
  const totalBytes = [...tagBytes, ...payloadBytes];
  return {
    fieldNumber,
    wireType,
    tag,
    tagBytes,
    encodedPayloadValue,
    payloadBytes,
    totalBytes,
    hex: toHexBytes(totalBytes),
    binary: totalBytes.map((b) => b.toString(2).padStart(8, '0')),
  };
}

/** Compute M/M/1 average response latency multiplier relative to base service time. */
export function estimateMm1Latency(
  arrivalRate: number,
  capacityRate: number,
  baseServiceMs = 10,
): { rho: number; avgLatencyMs: number; queueWaitMs: number; saturated: boolean } {
  if (capacityRate <= 0 || arrivalRate < 0) {
    throw new RangeError('Rates must be non-negative and capacity > 0');
  }
  const rho = arrivalRate / capacityRate;
  if (rho >= 0.995) {
    return { rho: Math.min(rho, 1.5), avgLatencyMs: Infinity, queueWaitMs: Infinity, saturated: true };
  }
  const avgLatencyMs = baseServiceMs / (1 - rho);
  return {
    rho,
    avgLatencyMs,
    queueWaitMs: avgLatencyMs - baseServiceMs,
    saturated: false,
  };
}
