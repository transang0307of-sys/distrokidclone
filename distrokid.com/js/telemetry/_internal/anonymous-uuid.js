"use strict";

import { makeUuidv7 } from "./uuidv7.js";

const STORAGE_KEY_ANON = "anonymousUuid";
const UUIDV7_REGEX = /^[0-9a-f]{8}-[0-9a-f]{4}-7[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;

/**
 * Generate a fresh anonymous-visitor UUID. Always UUIDv7.
 *
 * @returns {string}
 */
function createAnonymousUuid() {
    return makeUuidv7();
}

/**
 * Return the visitor's anonymous UUID, persisting a fresh v7 value if
 * none has been stored.
 *
 * Cutover behaviour: any stored value that is not a UUIDv7 (e.g. a v4
 * written by the prior `crypto.randomUUID()` implementation) is treated
 * as absent -- a fresh v7 is generated and overwrites it. UUIDs are
 * many-to-one for a single visitor over time, so a single one-shot
 * rewrite when this lands is preferred over carrying mixed-version
 * persistence forward indefinitely.
 *
 * @param {object} [options]
 * @param {Window | { localStorage?: Storage } | null} [options.window]
 *        Pluggable host window. Defaults to globalThis.window.
 * @returns {string}
 */
function getAnonymousUuid(options = {}) {
    const _window = options.window === undefined ? (typeof window !== "undefined" ? window : null) : options.window;
    const storage = _window && _window.localStorage ? _window.localStorage : null;

    let anonymousUuid = null;

    if (storage) {
        try {
            anonymousUuid = storage.getItem(STORAGE_KEY_ANON);
        } catch (_err) {
            anonymousUuid = null;
        }
    }

    if (anonymousUuid && UUIDV7_REGEX.test(anonymousUuid)) {
        return anonymousUuid;
    }

    anonymousUuid = createAnonymousUuid();

    if (storage) {
        try {
            storage.setItem(STORAGE_KEY_ANON, anonymousUuid);
        } catch (_err) {
            // localStorage unavailable (Safari private mode, quota, etc.) -- proceed.
        }
    }

    return anonymousUuid;
}

export { STORAGE_KEY_ANON, UUIDV7_REGEX, createAnonymousUuid, getAnonymousUuid };
