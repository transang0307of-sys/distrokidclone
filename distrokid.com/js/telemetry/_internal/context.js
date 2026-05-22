"use strict";

import {
    parseBrowser,
    parseOs,
    deriveDeviceCategory,
    deriveDeviceType
} from "./ua-parsing.js";

/**
 * Telemetry `context` builder. Emits the ADR-TelEvent0001 schema
 * (https://distrokid.atlassian.net/wiki/spaces/DEV/pages/4180836356).
 *
 * Selected at runtime by `build-event.js` via `hasEventType(registryEntry)`:
 * the orchestrator routes a registry entry through this module when the
 * entry carries a non-empty `eventType`, and through `context-existing.js`
 * otherwise. The legacy module is still here for the 14 events that
 * pre-date the ADR; once those migrate, `context-existing.js` can be
 * deleted and this becomes the only context builder.
 *
 * Differences from the legacy flat shape (see context-existing.js):
 *
 *   - `userAgent`, `userAgentData`, `locale`, `timezone` move from
 *     flat `context` keys into `context.device` (alongside parsed
 *     browser / OS / device-category and screen-derived dimensions).
 *   - `context.campaign` is renamed and restructured to
 *     `context.attribution`, with the UTM key names
 *     (utmCampaign / utmSource / utmMedium / utmTerm / utmContent /
 *     refParam). Empty values are omitted.
 *   - UTM extraction reads `window.location.search`.
 *   - `context.page` is unchanged.
 *   - `context.consent` stays at the top of context as a permitted
 *     optional field.
 *   - `context.geo` is intentionally NOT derived client-side. If geo
 *     is wanted, it's the server's job at ingestion (ticket scope).
 *
 * Locale caveats (also documented in context-existing.js):
 *
 *   1. Sitetran reliability. `device.locale` comes from
 *      `<meta http-equiv="content-language">`, which is unreliable for
 *      Sitetran-translated pages -- cached translations served from
 *      production keep `lang="en"` even on `/fr/`, and the meta does
 *      not update when the user changes language via the Sitetran
 *      widget.
 *   2. Locale-vs-language-code semantics. The emitted value may be
 *      either an ISO 639-1 language code (e.g. "en") or an
 *      ISO 639-1 + ISO 3166-2 locale (e.g. "en-US"), depending on what
 *      the upstream source provided.
 *
 * Both tracked in [DC-39335].
 */

const UTM_KEY_MAP = {
    utm_campaign: "utmCampaign",
    utm_source: "utmSource",
    utm_medium: "utmMedium",
    utm_term: "utmTerm",
    utm_content: "utmContent",
    ref: "refParam"
};

function getLocale(documentLike) {
    const meta = documentLike.querySelector("meta[http-equiv='content-language']");
    const value = meta ? meta.getAttribute("content") : null;

    return value || "en-US";
}

function defaultGetTimeZone() {
    return Intl.DateTimeFormat().resolvedOptions().timeZone;
}

function buildAttribution(searchString) {
    const params = new URLSearchParams(searchString || "");
    const out = {};

    for (const [paramName, mappedKey] of Object.entries(UTM_KEY_MAP)) {
        const value = params.get(paramName);

        if (typeof value === "string" && value.length > 0) {
            out[mappedKey] = value;
        }
    }

    return Object.keys(out).length > 0 ? out : undefined;
}

/**
 * @typedef {object} DeviceContextOptions
 * @property {Navigator | object} navigator   Pluggable host navigator.
 * @property {Screen | object} screen         Pluggable host screen.
 * @property {Document | object} document     Pluggable host document.
 * @property {() => string} getTimeZone       Resolves the current timezone string.
 */

/**
 * Build the `context.device` block. Private; only called by `buildContext`,
 * which forwards the contract from `build-event.js`'s `EventPayloadBuilderOptions`.
 *
 * @param {DeviceContextOptions} params
 * @returns {object}
 */
function buildDevice(params = {}) {
    const ua = params.navigator.userAgent || "";
    const browser = parseBrowser(ua);
    const uaData = params.navigator.userAgentData;

    return {
        browser: browser.name,
        browserVersion: browser.version,
        os: parseOs(ua),
        deviceCategory: deriveDeviceCategory({ ua, userAgentData: uaData }),
        deviceType: deriveDeviceType({ ua, userAgentData: uaData }),
        deviceScreenWidth: typeof params.screen.width === "number" ? params.screen.width : 0,
        deviceScreenHeight: typeof params.screen.height === "number" ? params.screen.height : 0,
        userAgent: ua,
        userAgentData: uaData === undefined ? "" : uaData,
        locale: getLocale(params.document),
        timezone: params.getTimeZone()
    };
}

/**
 * @typedef {object} ContextOptions
 * @property {Window | object} window         Pluggable host window.
 * @property {Document | object} document     Pluggable host document.
 * @property {Navigator | object} navigator   Pluggable host navigator.
 * @property {Screen | object} screen         Pluggable host screen.
 * @property {() => object} getConsent        Returns the consent block to embed.
 * @property {() => string} [getTimeZone]     Override the Intl-derived timezone.
 */

/**
 * @param {ContextOptions} params
 * @returns {object} ADR-TelEvent0001 context.
 */
function buildContext(params = {}) {
    const _window = params.window;
    const _document = params.document;
    const getConsent = params.getConsent;
    const getTimeZone = typeof params.getTimeZone === "function" ? params.getTimeZone : defaultGetTimeZone;

    const ctx = {
        page: {
            path: _window.location.pathname,
            referrer: _document.referrer || "",
            search: _window.location.search,
            title: _document.title,
            url: _window.location.href
        },
        device: buildDevice({
            navigator: params.navigator,
            screen: params.screen,
            document: _document,
            getTimeZone
        }),
        consent: getConsent()
    };

    const attribution = buildAttribution(_window.location.search);

    if (attribution) {
        ctx.attribution = attribution;
    }

    return ctx;
}

export { buildContext };
