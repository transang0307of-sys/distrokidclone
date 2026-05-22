"use strict";

/**
 * Lightweight User-Agent and User-Agent Client-Hints parsing for the
 * new-convention `context.device` block.
 *
 * Heuristic by design. The schema accepts whatever string we emit -- a
 * best-effort label every time is more useful for analytics than a
 * strict parser that ships "Unknown" for the next browser release. If
 * a stronger parser is wanted later, swap the implementation; the
 * surface stays.
 *
 * UA Client Hints (`navigator.userAgentData`) take precedence when
 * available because UA strings are increasingly redacted by browsers.
 *
 * Producer contract: callers (`context.js` `buildDevice`) emit BOTH the
 * parsed fields produced here AND the raw inputs (`userAgent`,
 * `userAgentData`) so consumers can re-derive when this heuristic
 * drifts. Formalizing that as the schema contract -- and deciding
 * whether to capture UA-CH high-entropy values via async
 * `getHighEntropyValues()`.
 */

const BROWSER_PATTERNS = [
    { name: "Edge",    rx: /(?:Edg|EdgA|EdgiOS)\/([\d.]+)/ },
    { name: "Opera",   rx: /(?:OPR|Opera)\/([\d.]+)/ },
    { name: "Firefox", rx: /Firefox\/([\d.]+)/ },
    { name: "Chrome",  rx: /Chrome\/([\d.]+)/ },
    { name: "Safari",  rx: /Version\/([\d.]+).*Safari\// }
];

function parseBrowser(ua) {
    if (typeof ua !== "string" || ua.length === 0) {
        return { name: "Unknown", version: "" };
    }

    for (const candidate of BROWSER_PATTERNS) {
        const m = ua.match(candidate.rx);

        if (m) {
            return { name: candidate.name, version: m[1] };
        }
    }

    return { name: "Unknown", version: "" };
}

function parseOs(ua) {
    if (typeof ua !== "string" || ua.length === 0) {
        return "Unknown";
    }

    if (/iPad/.test(ua)) return "iPadOS";
    if (/iPhone|iPod/.test(ua)) return "iOS";
    if (/Android/.test(ua)) return "Android";

    const winMatch = ua.match(/Windows NT (\d+\.\d+)/);

    if (winMatch) {
        const ntToVersion = {
            "10.0": "Windows 10",
            "6.3":  "Windows 8.1",
            "6.2":  "Windows 8",
            "6.1":  "Windows 7"
        };

        return ntToVersion[winMatch[1]] || "Windows";
    }

    if (/Mac OS X/.test(ua)) return "macOS";
    if (/Linux/.test(ua)) return "Linux";

    return "Unknown";
}

/**
 * Coarse device category. Trust UA Client Hints' `mobile` boolean when
 * present (some browsers redact the UA string itself but keep the
 * client-hints object honest). Otherwise infer from the UA string.
 */
function deriveDeviceCategory(params) {
    const opts = params || {};
    const ua = typeof opts.ua === "string" ? opts.ua : "";
    const uaData = opts.userAgentData;

    if (uaData && typeof uaData === "object") {
        if (uaData.mobile === true) return "Mobile";
        if (uaData.mobile === false && ua.length === 0) return "Desktop";
    }

    if (ua.length === 0) return "Unknown";

    if (/iPad/.test(ua)) return "Tablet";
    if (/Android/.test(ua) && !/Mobile/.test(ua)) return "Tablet";
    if (/Mobile|iPhone|iPod|Android/.test(ua)) return "Mobile";

    return "Desktop";
}

/**
 * Schema sample (ADR worked example) carries both `deviceCategory` and
 * `deviceType` with the same value. We mirror that today; if a later
 * event needs the granularity (e.g. "Console", "SmartTV") this is the
 * one place to extend.
 */
function deriveDeviceType(params) {
    return deriveDeviceCategory(params);
}

export {
    parseBrowser,
    parseOs,
    deriveDeviceCategory,
    deriveDeviceType
};
