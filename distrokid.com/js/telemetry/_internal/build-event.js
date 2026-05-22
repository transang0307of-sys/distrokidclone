"use strict";

/**
 * Telemetry event payload orchestration.
 *
 * Mode selection is by registry entry: an entry carrying a non-empty
 * `eventType` opts the event into the ADR-TelEvent0001 conventions
 * (https://distrokid.atlassian.net/wiki/spaces/DEV/pages/4180836356)
 * -- the typed events. Existing registry entries (no `eventType`) keep
 * emitting today's flat shape verbatim, so the existing 14 events are
 * unaffected.
 *
 * No DOM listeners and no fetch are performed here -- those are the
 * bootstrap script's job.
 */

import { hasEventType } from "./event-registry.js";
import { buildIdentityFields } from "./identity.js";
import { buildExistingContext } from "./context-existing.js";
import { buildContext } from "./context.js";
import { buildEnvelope } from "./envelope.js";
import { createMetadataBuilder } from "./metadata.js";
import { makeUuidv7 } from "./uuidv7.js";

/**
 * @typedef {object} EventPayloadBuilderOptions
 * @property {string} displayLabel               Title Case label dispatched as the CustomEvent type.
 * @property {object} registryEntry              `{ method, eventType? }` from event-registry.js.
 * @property {Window | object} window            Pluggable host window.
 * @property {Document | object} document        Pluggable host document.
 * @property {Navigator | object} navigator      Pluggable host navigator.
 * @property {Screen | object} screen            Pluggable host screen (typed events only).
 * @property {() => object} getConsent           Returns the consent block to embed.
 * @property {() => string} [getTimeZone]        Override the Intl-derived timezone.
 * @property {() => number} [now]                Override the millisecond clock.
 * @property {(n: number) => Uint8Array} [randomBytes]  Override UUIDv7 randomness directly.
 * @property {object} [crypto]                   Override UUIDv7 randomness source (Web Crypto-like).
 * @property {string} [version]                  Inner-data version string. Defaults to "1.0.0".
 */

/**
 * Assemble the inner-data `segmentData` and the root envelope for a
 * dispatched telemetry event.
 *
 * @param {EventPayloadBuilderOptions} params
 * @returns {{ segmentData: object, envelope: object }}
 */
function buildEventPayload(params = {}) {
    const isTypedEvent = hasEventType(params.registryEntry);
    const now = typeof params.now === "function" ? params.now : Date.now;
    const milliseconds = now();
    const eventAt = new Date(milliseconds).toISOString();
    const id = makeUuidv7({
        now: () => milliseconds,
        randomBytes: params.randomBytes,
        crypto: params.crypto
    });

    const identity = buildIdentityFields({
        displayLabel: params.displayLabel,
        registryEntry: params.registryEntry
    });

    const context = isTypedEvent
        ? buildContext({
            window: params.window,
            document: params.document,
            navigator: params.navigator,
            screen: params.screen,
            getConsent: params.getConsent,
            getTimeZone: params.getTimeZone
        })
        : buildExistingContext({
            window: params.window,
            document: params.document,
            navigator: params.navigator,
            getConsent: params.getConsent,
            getTimeZone: params.getTimeZone
        });

    const segmentData = Object.assign({}, identity, {
        timestamp: eventAt,
        messageId: id,
        context
    });

    const metadataString = isTypedEvent
        ? createMetadataBuilder()
            .integrations.segment.schemaName(params.displayLabel)
            .toJSONString()
        : "{}";

    const envelope = buildEnvelope({
        id,
        eventAt,
        eventName: params.registryEntry.method,
        metadataString,
        segmentData,
        version: params.version
    });

    return { segmentData, envelope };
}

export { buildEventPayload };
