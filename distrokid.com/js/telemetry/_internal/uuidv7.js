"use strict";

/**
 * UUIDv7 generator (RFC 9562, May 2024).
 *
 * Layout (128 bits, big-endian, hex grouped 8-4-4-4-12):
 *
 *     unix_ts_ms (48)  | ver (4)=0111 | rand_a (12) | var (2)=10 | rand_b (62)
 *
 * Producing UUIDs in this layout means lexicographic sort order matches
 * emission time — for downstream Iceberg partition pruning and idempotency joins.
 *
 * Browsers expose `crypto.randomUUID()` only as v4, so the telemetry
 * library hand-rolls v7 here. Pure function with all dependencies (clock
 * + randomness) injectable for deterministic testing.
 */

function defaultRandomBytes(crypto, n) {
    const buf = new Uint8Array(n);

    crypto.getRandomValues(buf);

    return buf;
}

function toHex(byte) {
    return byte.toString(16).padStart(2, "0");
}

/**
 * Generate a UUIDv7 string.
 *
 * @param {object} [options]
 * @param {() => number} [options.now] Override the millisecond clock.
 * @param {{ getRandomValues: (buf: Uint8Array) => Uint8Array } | null} [options.crypto]
 *        Override the random source. Defaults to globalThis.crypto.
 * @param {((n: number) => Uint8Array) | null} [options.randomBytes]
 *        Direct random-bytes function; takes precedence over `crypto`.
 * @returns {string} canonical 36-char UUIDv7
 */
function makeUuidv7(options = {}) {
    const now = typeof options.now === "function" ? options.now : Date.now;
    const cryptoSource = options.crypto === undefined ? globalThis.crypto : options.crypto;
    const explicitRandom = typeof options.randomBytes === "function" ? options.randomBytes : null;

    let randomBytes;

    if (explicitRandom) {
        randomBytes = explicitRandom;
    } else if (cryptoSource && typeof cryptoSource.getRandomValues === "function") {
        randomBytes = (n) => defaultRandomBytes(cryptoSource, n);
    } else {
        throw new Error("makeUuidv7: no source of randomness available");
    }

    const milliseconds = Math.floor(now());
    const bytes = new Uint8Array(16);

    bytes[0] = (milliseconds / 0x10000000000) & 0xff;
    bytes[1] = (milliseconds / 0x100000000) & 0xff;
    bytes[2] = (milliseconds >>> 24) & 0xff;
    bytes[3] = (milliseconds >>> 16) & 0xff;
    bytes[4] = (milliseconds >>> 8) & 0xff;
    bytes[5] = milliseconds & 0xff;

    const rand = randomBytes(10);

    for (let i = 0; i < 10; i++) {
        bytes[6 + i] = rand[i];
    }

    bytes[6] = (bytes[6] & 0x0f) | 0x70;
    bytes[8] = (bytes[8] & 0x3f) | 0x80;

    const hex = Array.from(bytes, toHex).join("");

    return (
        hex.slice(0, 8) + "-" +
        hex.slice(8, 12) + "-" +
        hex.slice(12, 16) + "-" +
        hex.slice(16, 20) + "-" +
        hex.slice(20, 32)
    );
}

export { makeUuidv7 };
