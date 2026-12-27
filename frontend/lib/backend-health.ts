export const API_URL =
    process.env.NEXT_PUBLIC_API_URL || "http://localhost:5000";

export const HEALTH_CHECK_TIMEOUT_MS = 5000;
export const WAKE_REQUEST_TIMEOUT_MS = 8000;
export const WAKE_POLL_INTERVAL_MS = 4000;
export const WAKE_MAX_WAIT_MS = 120_000;

export type BackendStatus =
    | "idle"
    | "checking"
    | "ready"
    | "unavailable"
    | "waking"
    | "timed_out";

export interface BackendWakeState {
    status: BackendStatus;
    dismissed: boolean;
}

export function isBackendRelevantPath(pathname: string | null | undefined): boolean {
    if (!pathname) return false;
    if (!pathname.startsWith("/tools")) return false;
    if (pathname === "/tools/mockup" || pathname.startsWith("/tools/mockup/")) {
        return false;
    }
    return true;
}

export function getHealthEndpointUrl(baseUrl: string = API_URL): string {
    const normalized = baseUrl.replace(/\/+$/, "");
    return `${normalized}/`;
}

export function shouldShowWakeModal(
    state: BackendWakeState,
    pathname: string | null | undefined
): boolean {
    if (!isBackendRelevantPath(pathname)) return false;
    if (state.dismissed) return false;
    return (
        state.status === "unavailable" ||
        state.status === "waking" ||
        state.status === "timed_out"
    );
}

export interface HealthCheckOptions {
    baseUrl?: string;
    timeoutMs?: number;
    fetchImpl?: typeof fetch;
    signal?: AbortSignal;
}

export async function checkBackendHealth(
    options: HealthCheckOptions = {}
): Promise<boolean> {
    const {
        baseUrl = API_URL,
        timeoutMs = HEALTH_CHECK_TIMEOUT_MS,
        fetchImpl = fetch,
        signal: externalSignal,
    } = options;

    if (externalSignal?.aborted) {
        return false;
    }

    const controller = new AbortController();
    const onExternalAbort = () => controller.abort();
    externalSignal?.addEventListener("abort", onExternalAbort, { once: true });

    const timeoutId = setTimeout(() => {
        controller.abort();
    }, timeoutMs);

    try {
        const response = await fetchImpl(getHealthEndpointUrl(baseUrl), {
            method: "GET",
            cache: "no-store",
            signal: controller.signal,
        });
        return response.ok;
    } catch {
        return false;
    } finally {
        clearTimeout(timeoutId);
        externalSignal?.removeEventListener("abort", onExternalAbort);
    }
}

export interface WakeControllerOptions {
    baseUrl?: string;
    initialTimeoutMs?: number;
    wakeRequestTimeoutMs?: number;
    pollIntervalMs?: number;
    maxWaitMs?: number;
    fetchImpl?: typeof fetch;
    now?: () => number;
}

export type StateListener = (state: BackendWakeState) => void;

export function createBackendWakeController(options: WakeControllerOptions = {}) {
    const {
        baseUrl = API_URL,
        initialTimeoutMs = HEALTH_CHECK_TIMEOUT_MS,
        wakeRequestTimeoutMs = WAKE_REQUEST_TIMEOUT_MS,
        pollIntervalMs = WAKE_POLL_INTERVAL_MS,
        maxWaitMs = WAKE_MAX_WAIT_MS,
        fetchImpl = fetch,
        now = () => Date.now(),
    } = options;

    let state: BackendWakeState = {
        status: "idle",
        dismissed: false,
    };

    const listeners = new Set<StateListener>();
    let activeAbortController: AbortController | null = null;
    let activePollTimer: ReturnType<typeof setTimeout> | null = null;
    let wakeLoopToken = 0;

    const notify = () => {
        for (const listener of listeners) {
            listener(state);
        }
    };

    const setState = (next: Partial<BackendWakeState>) => {
        state = { ...state, ...next };
        notify();
    };

    const clearPendingTimersAndRequests = () => {
        wakeLoopToken += 1;
        if (activePollTimer !== null) {
            clearTimeout(activePollTimer);
            activePollTimer = null;
        }
        if (activeAbortController) {
            activeAbortController.abort();
            activeAbortController = null;
        }
    };

    const ensureChecked = async (pathname: string | null | undefined): Promise<void> => {
        if (!isBackendRelevantPath(pathname)) return;
        if (state.status !== "idle") return;

        setState({ status: "checking" });
        const controller = new AbortController();
        activeAbortController = controller;

        const ok = await checkBackendHealth({
            baseUrl,
            timeoutMs: initialTimeoutMs,
            fetchImpl,
            signal: controller.signal,
        });

        if (activeAbortController === controller) {
            activeAbortController = null;
        }

        // If cancelled/disposed or status changed externally while checking, do not overwrite.
        if (controller.signal.aborted || getState().status !== "checking") {
            return;
        }

        setState({ status: ok ? "ready" : "unavailable" });
    };

    const startWakeUp = async (): Promise<void> => {
        if (state.status === "ready" || state.status === "waking") {
            return;
        }

        clearPendingTimersAndRequests();
        const myToken = wakeLoopToken;
        const deadline = now() + maxWaitMs;

        setState({ status: "waking", dismissed: false });

        while (wakeLoopToken === myToken) {
            const remainingMs = deadline - now();
            if (remainingMs <= 0) {
                setState({ status: "timed_out" });
                return;
            }

            const controller = new AbortController();
            activeAbortController = controller;

            const requestTimeoutMs = Math.min(wakeRequestTimeoutMs, remainingMs);
            const ok = await checkBackendHealth({
                baseUrl,
                timeoutMs: requestTimeoutMs,
                fetchImpl,
                signal: controller.signal,
            });

            if (activeAbortController === controller) {
                activeAbortController = null;
            }

            if (wakeLoopToken !== myToken) {
                return;
            }

            if (ok) {
                setState({ status: "ready", dismissed: false });
                return;
            }

            const remainingAfterAttempt = deadline - now();
            if (remainingAfterAttempt <= 0) {
                setState({ status: "timed_out" });
                return;
            }

            const waitMs = Math.min(pollIntervalMs, remainingAfterAttempt);
            await new Promise<void>((resolve) => {
                activePollTimer = setTimeout(() => {
                    activePollTimer = null;
                    resolve();
                }, waitMs);
            });
        }
    };

    const dismiss = () => {
        if (state.status === "ready") return;

        const wasWaking = state.status === "waking";
        const wasChecking = state.status === "checking";

        if (wasWaking || wasChecking) {
            clearPendingTimersAndRequests();
            setState({ status: "unavailable", dismissed: true });
            return;
        }

        setState({ dismissed: true });
    };

    const dispose = () => {
        clearPendingTimersAndRequests();
        listeners.clear();
    };

    const subscribe = (listener: StateListener) => {
        listeners.add(listener);
        return () => {
            listeners.delete(listener);
        };
    };

    const getState = () => state;

    return {
        getState,
        subscribe,
        ensureChecked,
        startWakeUp,
        dismiss,
        dispose,
    };
}
