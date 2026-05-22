"use strict";

import { hasEventType } from "./event-registry.js";

/**
 * Build the inner-data identity field-set for a telemetry event.
 *
 * Old-convention entries (no eventType): { event }.
 * New-convention entries: { event, eventName, eventType }
 *
 * @param {object} params
 * @param {string} params.displayLabel    Title Case label (the page-side `event.type` value).
 * @param {object} params.registryEntry   Registry entry: { method, eventType? }.
 * @returns {{ event: string, eventName?: string, eventType?: string }}
 */
function buildIdentityFields(params) {
    const opts = params || {};
    const displayLabel = opts.displayLabel;
    const registryEntry = opts.registryEntry;

    if (typeof displayLabel !== "string" || displayLabel.length === 0) {
        throw new Error("buildIdentityFields: displayLabel must be a non-empty string");
    }
    if (!registryEntry) {
        throw new Error("buildIdentityFields: registryEntry is required");
    }
    if (typeof registryEntry.method !== "string" || registryEntry.method.length === 0) {
        throw new Error("buildIdentityFields: registryEntry.method must be a non-empty string");
    }

    if (hasEventType(registryEntry)) {
        return {
            event: displayLabel,
            eventName: registryEntry.method,
            eventType: registryEntry.eventType
        };
    }

    return { event: displayLabel };
}

export { buildIdentityFields };
