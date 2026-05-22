"use strict";

/**
 * Client-side telemetry event registry.
 *
 * Maps the human-readable display label (Title Case, the value the page
 * dispatches as `event.type` on a CustomEvent) to its registry entry:
 *
 *     { method: "<kebab-case>", eventType?: "<family>" }
 *
 *   - method:    kebab-case identifier sent as the envelope's
 *                `event_type` and (for new-convention events) as the
 *                inner-data `eventName`.
 *   - eventType: optional. Presence opts the event into the
 *                ADR-TelEvent0001 conventions (three-field identity,
 *                restructured context.device, context.attribution).
 *                Absence keeps the historical flat shape.
 *                ADR-TelEvent0001:
 *                https://distrokid.atlassian.net/wiki/spaces/DEV/pages/4180836356
 *
 * Existing 14 entries below stay old-convention. Add `eventType` only
 * when the event is being introduced under the new conventions.
 *
 * Display labels are duplicated as magic strings at every call site
 * today (`dkDataLayer.push({ name: "Plans Viewed", ... })`). Replacing
 * those with shared constants -- so callers reference
 * `CHECKOUT_STARTED.name` instead of the literal -- is tracked in
 * [DC-39347].
 */

const events = {
    "Checkout Started":                          { method: "checkout-started" },
    "Order Completed":                           { method: "order-completed" },
    "Plans Viewed":                              { method: "plans-viewed" },
    "Signed In":                                 { method: "signed-in" },
    "Page Viewed":                               { method: "page-viewed" },
    "Downloaded Mastered Track":                 { method: "downloaded-mastered-track" },
    "Mastered a Track":                          { method: "mastered-a-track" },
    "Compared Audio (Original vs. Master)":      { method: "compared-audio" },
    "Interacted with the Player":                { method: "interacted-with-the-player" },
    "Adjusted Intensity":                        { method: "adjusted-intensity" },
    "Adjusted EQ":                               { method: "adjusted-eq" },
    "Initiated File Selection":                  { method: "initiated-file-selection" },
    "Uploaded a Track":                          { method: "uploaded-a-track" },
    "Compared MALC Audio (Original vs. Master)": { method: "compared-malc-audio" }
};

function getEventNames() {
    return Object.keys(events);
}

function getRegistryEntry(displayLabel) {
    return Object.prototype.hasOwnProperty.call(events, displayLabel)
        ? events[displayLabel]
        : undefined;
}

/**
 * An entry has a typed event identifier (`eventType`) iff that field is
 * a non-empty string. Presence opts the event into the ADR-TelEvent0001
 * conventions; absence keeps the historical flat shape.
 */
function hasEventType(entry) {
    return Boolean(entry) && typeof entry.eventType === "string" && entry.eventType.length > 0;
}

export {
    events,
    getEventNames,
    getRegistryEntry,
    hasEventType
};
