import assert from "node:assert/strict";
import { describe, it } from "node:test";
import React from "react";
import { renderToStaticMarkup } from "react-dom/server";
import {
    checkBackendHealth,
    createBackendWakeController,
    isBackendRelevantPath,
    shouldShowWakeModal,
} from "../lib/backend-health";
import WakeLoomiModal from "../components/WakeLoomiModal";

function createMockFetch(
    handler: (input: string | URL | Request, init?: RequestInit) => Promise<Response> | Response
): typeof fetch {
    return (async (input: string | URL | Request, init?: RequestInit) => {
        return await handler(input, init);
    }) as typeof fetch;
}

describe("Backend wake-up controller and modal", () => {
    it("1. Backend already available -> no modal", async () => {
        const controller = createBackendWakeController({
            baseUrl: "https://api.example.com",
            fetchImpl: createMockFetch((url, init) => {
                assert.equal(url, "https://api.example.com/");
                assert.equal(init?.method, "GET");
                assert.equal(init?.cache, "no-store");
                return new Response("Server is working 🚀", { status: 200 });
            }),
        });

        await controller.ensureChecked("/tools");
        assert.equal(controller.getState().status, "ready");
        assert.equal(shouldShowWakeModal(controller.getState(), "/tools"), false);
        controller.dispose();
    });

    it("2. Backend unavailable on entering /tools -> modal appears (and not while checking)", async () => {
        let resolveFetch!: (res: Response) => void;
        const controller = createBackendWakeController({
            baseUrl: "https://api.example.com",
            fetchImpl: createMockFetch(
                () =>
                    new Promise<Response>((resolve) => {
                        resolveFetch = resolve;
                    })
            ),
        });

        const checkPromise = controller.ensureChecked("/tools");
        assert.equal(controller.getState().status, "checking");
        assert.equal(shouldShowWakeModal(controller.getState(), "/tools"), false);

        resolveFetch(new Response("Service Unavailable", { status: 503 }));
        await checkPromise;

        assert.equal(controller.getState().status, "unavailable");
        assert.equal(shouldShowWakeModal(controller.getState(), "/tools"), true);
        controller.dispose();
    });

    it("3. Direct navigation to a backend-dependent tool -> availability check runs", async () => {
        let calls = 0;
        const controller = createBackendWakeController({
            baseUrl: "https://api.example.com",
            fetchImpl: createMockFetch(() => {
                calls += 1;
                return Promise.reject(new Error("Network error"));
            }),
        });

        await controller.ensureChecked("/tools/compressor");
        assert.equal(calls, 1);
        assert.equal(controller.getState().status, "unavailable");
        assert.equal(
            shouldShowWakeModal(controller.getState(), "/tools/compressor"),
            true
        );
        controller.dispose();
    });

    it("4 & 5. Clicking Wake Loomi up triggers health polling and closes modal once available", async () => {
        let attempt = 0;
        const observedStatuses: string[] = [];

        const controller = createBackendWakeController({
            baseUrl: "https://api.example.com",
            pollIntervalMs: 10,
            maxWaitMs: 5000,
            fetchImpl: createMockFetch(() => {
                attempt += 1;
                if (attempt <= 2) {
                    return new Response("Starting", { status: 503 });
                }
                return new Response("Server is working 🚀", { status: 200 });
            }),
        });

        const unsubscribe = controller.subscribe((s) => {
            observedStatuses.push(s.status);
        });

        await controller.ensureChecked("/tools/compressor");
        assert.equal(controller.getState().status, "unavailable");

        await controller.startWakeUp();
        assert.equal(attempt, 3);
        assert.equal(controller.getState().status, "ready");
        assert.equal(
            shouldShowWakeModal(controller.getState(), "/tools/compressor"),
            false
        );
        assert.ok(observedStatuses.includes("waking"));
        assert.equal(observedStatuses[observedStatuses.length - 1], "ready");

        unsubscribe();
        controller.dispose();
    });

    it("6 & 7. Timeout failure state appears after max wait, and retry starts another wake-up attempt", async () => {
        let fakeNow = 0;
        let attempt = 0;

        const controller = createBackendWakeController({
            baseUrl: "https://api.example.com",
            pollIntervalMs: 5,
            wakeRequestTimeoutMs: 50,
            maxWaitMs: 20,
            now: () => fakeNow,
            fetchImpl: createMockFetch(() => {
                attempt += 1;
                fakeNow += 15;
                if (attempt <= 3) {
                    return new Response("Down", { status: 502 });
                }
                return new Response("OK", { status: 200 });
            }),
        });

        await controller.ensureChecked("/tools");
        assert.equal(controller.getState().status, "unavailable");

        await controller.startWakeUp();
        assert.equal(controller.getState().status, "timed_out");
        assert.equal(shouldShowWakeModal(controller.getState(), "/tools"), true);

        // Retry after timeout
        fakeNow = 0;
        await controller.startWakeUp();
        assert.equal(controller.getState().status, "ready");
        assert.equal(shouldShowWakeModal(controller.getState(), "/tools"), false);
        controller.dispose();
    });

    it("8. Dismissing the modal does not mark backend as ready and avoids reopening on navigation", async () => {
        let calls = 0;
        const controller = createBackendWakeController({
            baseUrl: "https://api.example.com",
            fetchImpl: createMockFetch(() => {
                calls += 1;
                return new Response("Down", { status: 503 });
            }),
        });

        await controller.ensureChecked("/tools");
        assert.equal(controller.getState().status, "unavailable");
        assert.equal(shouldShowWakeModal(controller.getState(), "/tools"), true);

        controller.dismiss();
        assert.notEqual(controller.getState().status, "ready");
        assert.equal(controller.getState().dismissed, true);
        assert.equal(shouldShowWakeModal(controller.getState(), "/tools"), false);

        // Navigating to another tool does not reopen or re-check
        await controller.ensureChecked("/tools/converter");
        assert.equal(calls, 1);
        assert.equal(
            shouldShowWakeModal(controller.getState(), "/tools/converter"),
            false
        );
        controller.dispose();
    });

    it("9. Navigating between tools does not create duplicate polling loops", async () => {
        let wakeCalls = 0;
        let resolveFirstWake!: (res: Response) => void;

        const controller = createBackendWakeController({
            baseUrl: "https://api.example.com",
            pollIntervalMs: 10,
            fetchImpl: createMockFetch(() => {
                wakeCalls += 1;
                if (wakeCalls === 1) {
                    return new Response("Down", { status: 503 });
                }
                return new Promise<Response>((resolve) => {
                    resolveFirstWake = resolve;
                });
            }),
        });

        await controller.ensureChecked("/tools");
        const wake1 = controller.startWakeUp();

        // Simulate navigating while wake-up is already in progress and triggering startWakeUp again
        await controller.ensureChecked("/tools/resizer");
        const wake2 = controller.startWakeUp();

        assert.equal(wakeCalls, 2); // 1 initial check + 1 active wake attempt

        resolveFirstWake(new Response("OK", { status: 200 }));
        await Promise.all([wake1, wake2]);

        assert.equal(controller.getState().status, "ready");
        controller.dispose();
    });

    it("10 & 11. Mockup Framer and Homepage do not trigger or display the modal", async () => {
        let calls = 0;
        const controller = createBackendWakeController({
            baseUrl: "https://api.example.com",
            fetchImpl: createMockFetch(() => {
                calls += 1;
                return new Response("Down", { status: 503 });
            }),
        });

        assert.equal(isBackendRelevantPath("/"), false);
        assert.equal(isBackendRelevantPath("/tools/mockup"), false);
        assert.equal(isBackendRelevantPath("/tools"), true);
        assert.equal(isBackendRelevantPath("/tools/compressor"), true);

        await controller.ensureChecked("/");
        await controller.ensureChecked("/tools/mockup");
        assert.equal(calls, 0);
        assert.equal(shouldShowWakeModal(controller.getState(), "/"), false);
        assert.equal(
            shouldShowWakeModal(controller.getState(), "/tools/mockup"),
            false
        );

        // Even if backend is known unavailable, modal never shows on / or /tools/mockup
        await controller.ensureChecked("/tools");
        assert.equal(shouldShowWakeModal(controller.getState(), "/tools"), true);
        assert.equal(shouldShowWakeModal(controller.getState(), "/"), false);
        assert.equal(
            shouldShowWakeModal(controller.getState(), "/tools/mockup"),
            false
        );
        controller.dispose();
    });

    it("12. Health check aborts on timeout and modal renders expected copy, mascot, and dialog semantics", async () => {
        const ok = await checkBackendHealth({
            baseUrl: "https://api.example.com",
            timeoutMs: 10,
            fetchImpl: createMockFetch((_url, init) => {
                return new Promise<Response>((_resolve, reject) => {
                    init?.signal?.addEventListener("abort", () => {
                        reject(new DOMException("Aborted", "AbortError"));
                    });
                });
            }),
        });
        assert.equal(ok, false);

        const defaultHtml = renderToStaticMarkup(
            React.createElement(WakeLoomiModal, {
                open: true,
                status: "unavailable",
                onWakeUp: () => {},
                onDismiss: () => {},
            })
        );
        assert.match(defaultHtml, /role="dialog"/);
        assert.match(defaultHtml, /aria-modal="true"/);
        assert.match(defaultHtml, /src="\/mascot\.webp"/);
        assert.match(defaultHtml, /object-contain/);
        assert.match(defaultHtml, /Loomi is taking a little nap!/);
        assert.match(defaultHtml, /Wake Loomi up/);
        assert.match(defaultHtml, /This usually takes a little while\./);

        const wakingHtml = renderToStaticMarkup(
            React.createElement(WakeLoomiModal, {
                open: true,
                status: "waking",
                onWakeUp: () => {},
                onDismiss: () => {},
            })
        );
        assert.match(wakingHtml, /Waking Loomi up\.\.\./);
        assert.match(wakingHtml, /disabled=""/);

        const timeoutHtml = renderToStaticMarkup(
            React.createElement(WakeLoomiModal, {
                open: true,
                status: "timed_out",
                onWakeUp: () => {},
                onDismiss: () => {},
            })
        );
        assert.match(timeoutHtml, /Loomi is taking a little longer\.\.\./);
        assert.match(timeoutHtml, /Try again/);
    });
});
