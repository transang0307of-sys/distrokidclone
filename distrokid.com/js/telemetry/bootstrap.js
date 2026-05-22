"use strict";

import { getEventNames, getRegistryEntry } from "./_internal/event-registry.js";
import { buildEventPayload } from "./_internal/build-event.js";
import { getAnonymousUuid } from "./_internal/anonymous-uuid.js";
import { mirrorTelemetryResponse } from "./_internal/localdev-mirror.js";

function readConfig() {
    const cfg = (typeof window !== "undefined" && window.__telemetryConfig) || {};

    return {
        apiUrl: cfg.apiUrl || "",
        apiKey: cfg.apiKey || "",
        verboseDebugEnabled: Boolean(cfg.verboseDebugEnabled),
        localdevLog: Boolean(cfg.localdevLog),
        localdevAuthUserId: cfg.localdevAuthUserId || 0
    };
}

function getConsentPreferences() {
    if (typeof window.getSegmentPreparedConsent === "function") {
        return window.getSegmentPreparedConsent();
    }

    return {
        categoryPreferences: {
            ANALYTICS: true,
            ESSENTIAL: true,
            MARKETING: true,
            OPT_OUT: false,
            PERSONALIZATION: true,
            STORAGE: true
        }
    };
}

function captureSentry(message, captureContext) {
    if (typeof window.Sentry === "undefined") return;
    window.Sentry.captureMessage(message, captureContext);
}

function captureSentryException(error) {
    if (typeof window.Sentry === "undefined") return;
    window.Sentry.captureException(error);
}

function postEnvelope(method, envelope, cfg) {
    const endpoint = cfg.apiUrl + "/event/";
    const bodyJSON = JSON.stringify(envelope);

    return fetch(endpoint, {
        method: "POST",
        body: bodyJSON,
        headers: {
            "Content-type": "application/json",
            "X-Api-Key": cfg.apiKey
        }
    })
        .then(async (response) => {
            const responseText = await response.text();

            if (cfg.localdevLog) {
                mirrorTelemetryResponse({
                    method,
                    status: response.status,
                    responseText,
                    cfg
                });
            }

            const responseSummary = {
                ok: (response && response.ok) || null,
                status: (response && response.status) || null,
                statusText: (response && response.statusText) || null,
                type: (response && response.type) || "unknown",
                url: (response && response.url) || null,
                body: responseText
            };

            if (cfg.verboseDebugEnabled) {
                captureSentry("[Telemetry-SingleEntry] Debug: [" + method + "]", {
                    extra: {
                        endpoint: "single-entry",
                        response: responseSummary,
                        body: bodyJSON
                    }
                });
            }

            if (response.status !== 200) {
                captureSentry(
                    "[Telemetry-SingleEntry] Non-200 Status Code (" + response.status + " - JS): " + method,
                    {
                        extra: {
                            endpoint: "single-entry",
                            response: responseSummary,
                            body: bodyJSON
                        }
                    }
                );
            }

            return response;
        })
        .catch((error) => captureSentryException(error));
}

function trackTelemetry(displayLabel, cfg) {
    const registryEntry = getRegistryEntry(displayLabel);

    if (!registryEntry) return;

    const payload = buildEventPayload({
        displayLabel,
        registryEntry,
        window,
        document,
        navigator,
        screen: window.screen,
        getConsent: getConsentPreferences
    });

    postEnvelope(registryEntry.method, payload.envelope, cfg);
}

/**
 * Wire each registered display label to a document-level CustomEvent
 * listener. Producers fire the event by name; the library handles the
 * rest. Idempotent so the bootstrap can be invoked safely more than
 * once during page lifecycle.
 */
function start() {
    const cfg = readConfig();

    if (!cfg.apiUrl || !cfg.apiKey) return;

    // Anonymous UUID is generated on first page-load so the first event
    // can carry it without a synchronous `localStorage` round-trip.
    getAnonymousUuid();

    for (const displayLabel of getEventNames()) {
        document.addEventListener(displayLabel, () => trackTelemetry(displayLabel, cfg));
    }
}

if (typeof document !== "undefined") {
    if (document.readyState === "loading") {
        document.addEventListener("DOMContentLoaded", start, { once: true });
    } else {
        start();
    }
}

export {
    start,
    trackTelemetry,
    getConsentPreferences,
    getAnonymousUuid
};
