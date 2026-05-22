"use strict";

/**
 * Existing-convention `context` builder.
 *
 * Preserves the exact shape Telemetry's `trackTelemetry` emitted for
 * the 14 client-side events that pre-date ADR-TelEvent0001
 * (https://distrokid.atlassian.net/wiki/spaces/DEV/pages/4180836356).
 * Existing producers must continue to
 * emit the historical payload byte-for-byte.
 *
 * Locale caveats (apply to both this builder and context.js):
 *
 *   1. Sitetran reliability. The `locale` value comes from
 *      `<meta http-equiv="content-language">`, which is unreliable for
 *      Sitetran-translated pages -- cached translations served from
 *      production keep `lang="en"` even on `/fr/`, and the meta does
 *      not update when the user changes language via the Sitetran
 *      widget.
 *   2. Locale-vs-language-code semantics. The emitted value may be
 *      either an ISO 639-1 language code (e.g. "en") or an
 *      ISO 639-1 + ISO 3166-2 locale (e.g. "en-US"), depending on what
 *      the upstream source provided. The codebase is currently
 *      entrenched in mixed usage across Sitetran, hard-coded values,
 *      and user preference; aligning on locale-by-definition is a
 *      separate cleanup.
 *
 * Both tracked in [DC-39335]. Behaviour preserved here byte-for-byte to
 * keep DC-39202 additive only.
 */

function defaultGetLocale(documentLike) {
    const meta = documentLike.querySelector("meta[http-equiv='content-language']");
    const value = meta ? meta.getAttribute("content") : null;

    return value || "en-US";
}

function defaultGetCampaign(windowLike) {
    const params = new URLSearchParams(windowLike.location.search || "");

    return {
        name: params.get("utm_campaign"),
        source: params.get("utm_source"),
        medium: params.get("utm_medium"),
        term: params.get("utm_term"),
        content: params.get("utm_content")
    };
}

function defaultGetTimeZone() {
    return Intl.DateTimeFormat().resolvedOptions().timeZone;
}

/**
 * @typedef {object} ExistingContextOptions
 * @property {Window | object} window         Pluggable host window.
 * @property {Document | object} document     Pluggable host document.
 * @property {Navigator | object} navigator   Pluggable host navigator.
 * @property {() => object} getConsent        Returns the consent block to embed.
 * @property {() => string} [getTimeZone]     Override the Intl-derived timezone.
 */

/**
 * @param {ExistingContextOptions} params
 * @returns {object} flat existing-convention context.
 */
function buildExistingContext(params = {}) {
    const _window = params.window;
    const _document = params.document;
    const _navigator = params.navigator;
    const getConsent = params.getConsent;
    const getTimeZone = typeof params.getTimeZone === "function" ? params.getTimeZone : defaultGetTimeZone;

    return {
        page: {
            path: _window.location.pathname,
            referrer: _document.referrer || "",
            search: _window.location.search,
            title: _document.title,
            url: _window.location.href
        },
        userAgent: (_navigator && _navigator.userAgent) || "",
        userAgentData: (_navigator && _navigator.userAgentData) || "",
        locale: defaultGetLocale(_document),
        campaign: defaultGetCampaign(_window),
        timezone: getTimeZone(),
        consent: getConsent()
    };
}

export { buildExistingContext };
