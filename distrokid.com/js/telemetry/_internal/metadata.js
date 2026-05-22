"use strict";

/**
 * Namespaced telemetry metadata builder.
 *
 * Replaces the historical `metadata: JSON.stringify({})` placeholder in
 * Telemetry with the namespaced API the envelope expects:
 *
 *     {
 *       "ingestion":   { "producer": "...", "producerVersion": "..." },
 *       "integrations": { "segment": { "schemaName": "..." } }
 *     }
 *
 * Setters return the builder so calls can be chained.
 * Empty strings are rejected.
 */

function requireNonEmptyString(value, label) {
    if (typeof value !== "string") {
        throw new TypeError(label + " must be a string");
    }
    if (value.length === 0) {
        throw new Error(label + " must not be empty (ADR Decision 7: empty != absent)");
    }
}

function pruneEmpty(obj) {
    const out = {};

    for (const key of Object.keys(obj)) {
        const v = obj[key];

        if (v && typeof v === "object" && !Array.isArray(v)) {
            const inner = pruneEmpty(v);

            if (Object.keys(inner).length > 0) {
                out[key] = inner;
            }
        } else if (v !== undefined && v !== null) {
            out[key] = v;
        }
    }

    return out;
}

/**
 * Create a fresh, mutable metadata builder.
 *
 * @returns {{
 *   ingestion: {
 *     producer: (value: string) => any,
 *     producerVersion: (value: string) => any
 *   },
 *   integrations: {
 *     segment: { schemaName: (value: string) => any }
 *   },
 *   toJSONString: () => string
 * }}
 */
function createMetadataBuilder() {
    const state = {
        ingestion: {},
        integrations: {
            segment: {}
        }
    };

    const builder = {
        ingestion: {
            producer(value) {
                requireNonEmptyString(value, "ingestion.producer");
                state.ingestion.producer = value;

                return builder;
            },
            producerVersion(value) {
                requireNonEmptyString(value, "ingestion.producerVersion");
                state.ingestion.producerVersion = value;

                return builder;
            }
        },
        integrations: {
            segment: {
                schemaName(value) {
                    requireNonEmptyString(value, "integrations.segment.schemaName");
                    state.integrations.segment.schemaName = value;

                    return builder;
                }
            }
        },
        toJSONString() {
            return JSON.stringify(pruneEmpty(state));
        }
    };

    return builder;
}

export { createMetadataBuilder };
