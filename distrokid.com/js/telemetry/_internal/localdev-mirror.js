"use strict";

/**
 * Localdev mirror of telemetry envelope POSTs into `tblDistroLog`.
 *
 * Why this module exists. Server-side telemetry events log into
 * `tblDistroLog` automatically as part of the CFML POST flow, so a
 * developer can `tail` the table to confirm a server-side event fired and
 * see its Kinesis shard / sequence assignment. Client-side events go
 * directly from the browser to API Gateway, bypassing CFML entirely, so
 * there is no equivalent local trace. This module restores parity by
 * POSTing a one-line summary of each successful client-side envelope to
 * `/api/log/` (which writes to `tblDistroLog`), so a single tail can show
 * both client and server events side-by-side during local development.
 *
 * Why it is safe in production. `mirrorTelemetryResponse` early-returns
 * unless `cfg.localdevAuthUserId` is set, and `distrocore/tags/Telemetry.cfm`
 * only emits `localdevAuthUserId` onto `window.__telemetryConfig` when
 * `application.telemetryLogging` is true (a localdev-only flag). The
 * module ships in the production bundle but is inert there: zero work
 * per dispatched event beyond a `if (!cfg.localdevAuthUserId) return;`
 * branch.
 *
 * Why it lives in `webroot/js/telemetry/` rather than as a separate
 * localdev-only entry. Co-locating it with `bootstrap.js` keeps the
 * import graph trivial -- one entry point, one module set, one cache
 * busting strategy. The alternative (separate localdev bundle, build-time
 * conditional, or runtime fetch of an extra script) costs more in
 * complexity than it saves in production bytes (this module is ~50 LOC).
 *
 * Why the `notes` field uses `:` separators. `/api/log/` runs every
 * incoming form parameter through `Strings.removeHTML()`, which
 * HTML-encodes `=` to `&#61;`. The format chosen here mirrors the
 * server-side `tblDistroLog.notes` shape (`event:page-viewed shardId:...`)
 * so a single query against the table produces consistent rows for both
 * client and server events.
 */

const ENDPOINT = "/api/log/";
const HEADERS = { "Content-Type": "application/x-www-form-urlencoded;charset=UTF-8" };

/**
 * @typedef {object} MirrorOptions
 * @property {string} method                                       kebab-case envelope event_type.
 * @property {number} status                                       envelope POST HTTP status.
 * @property {string} responseText                                 envelope POST response body (raw).
 * @property {{ localdevAuthUserId: number | string }} cfg         runtime config block.
 * @property {typeof fetch} [fetch]                                injectable fetch (defaults to global).
 */

/**
 * Mirror a telemetry envelope POST result into tblDistroLog via
 * /api/log/. No-op unless `cfg.localdevAuthUserId` is set, so this is
 * inert in production. Failures are swallowed -- this is best-effort
 * localdev visibility, not a critical path.
 *
 * @param {MirrorOptions} options
 * @returns {Promise<void> | void}
 */
function mirrorTelemetryResponse(options = {}) {
    const method = options.method;
    const status = options.status;
    const responseText = options.responseText;
    const cfg = options.cfg || {};
    const fetchImpl = typeof options.fetch === "function" ? options.fetch : globalThis.fetch;

    if (status !== 200) return;
    if (!cfg.localdevAuthUserId) return;

    let parsed;

    try {
        parsed = JSON.parse(responseText);
    } catch (_err) {
        return;
    }

    const shardId = Object.prototype.hasOwnProperty.call(parsed, "kinesisShardId")
        ? String(parsed.kinesisShardId)
        : "";
    const seq = Object.prototype.hasOwnProperty.call(parsed, "kinesisSequenceNumber")
        ? String(parsed.kinesisSequenceNumber)
        : "";
    const params = new URLSearchParams();

    params.set("action", "telemetry: client " + method);
    params.set(
        "notes",
        "telemetry ok (client) event:" + method + " shardId:" + shardId + " seq:" + seq
    );
    params.set("userId", String(cfg.localdevAuthUserId));
    params.set("longnotes", responseText);

    return fetchImpl(ENDPOINT, {
        method: "POST",
        credentials: "same-origin",
        headers: HEADERS,
        body: params.toString()
    }).catch(() => {
        // Best-effort localdev mirror; ignore /api/log failures so the
        // caller's promise chain stays healthy.
    });
}

export { mirrorTelemetryResponse };
