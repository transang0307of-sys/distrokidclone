"use strict";

/**
 * Build the root telemetry envelope per the deployed RootEnvelope.json
 * Pure -- no I/O -- so it can be exercised directly under Jest.
 *
 * The envelope's `event_type` is populated client-side from the inner
 * `eventName` (registry method). The gateway forwards the envelope as-is.
 */

/**
 * Guard for non-empty string inputs. Throws with a labelled message so the
 * callsite is obvious in browser stack traces and Sentry events.
 *
 * Example: requireString("", "id")        -> throws Error("buildEnvelope: id is required")
 *          requireString("evt-1", "id")   -> returns undefined (no-op)
 */
function requireString(value, label) {
    if (typeof value !== "string" || value.length === 0) {
        throw new Error("buildEnvelope: " + label + " is required");
    }
}

/**
 * UTC date partition derived from the envelope's ISO-8601 timestamp.
 * Used as `event_date` for downstream Iceberg date partitioning.
 *
 * Example: partitionDate("2026-05-14T17:23:09.000Z")  -> "2026-05-14"
 */
function partitionDate(iso) {
    return iso.slice(0, 10);
}

/**
 * UTC hour partition (zero-padded) derived from the envelope's ISO-8601
 * timestamp. Used as `event_hour` for hour-grain partitioning alongside
 * `event_date`.
 *
 * Example: partitionHour("2026-05-14T17:23:09.000Z")  -> "17"
 *          partitionHour("2026-05-14T03:00:00.000Z")  -> "03"
 */
function partitionHour(iso) {
    const utc = new Date(iso);

    return String(utc.getUTCHours()).padStart(2, "0");
}

/**
 * @typedef {object} EnvelopeOptions
 * @property {string} id              Envelope id (UUIDv7 recommended).
 * @property {string} eventAt         ISO-8601 timestamp.
 * @property {string} eventName       kebab-case method (envelope `event_type`).
 * @property {string} metadataString  Already JSON-encoded metadata payload.
 * @property {object} segmentData     Inner-data payload (gets JSON.stringified).
 * @property {string} [source]        Defaults to "client".
 * @property {string} [version]       Defaults to "1.0.0".
 */

/**
 * @param {EnvelopeOptions} params
 * @returns {object} envelope ready for POST /event/.
 */
function buildEnvelope(params = {}) {
    requireString(params.id, "id");
    requireString(params.eventAt, "eventAt");
    requireString(params.eventName, "eventName");

    const segmentData = params.segmentData === undefined ? {} : params.segmentData;
    const metadataString = typeof params.metadataString === "string" ? params.metadataString : "{}";

    return {
        id: params.id,
        event_at: params.eventAt,
        event_type: params.eventName,
        source: params.source || "client",
        version: params.version || "1.0.0",
        event_date: partitionDate(params.eventAt),
        event_hour: partitionHour(params.eventAt),
        metadata: metadataString,
        data: JSON.stringify(segmentData)
    };
}

export { buildEnvelope };
