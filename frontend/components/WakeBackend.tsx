"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { usePathname } from "next/navigation";
import {
    type BackendWakeState,
    createBackendWakeController,
    shouldShowWakeModal,
} from "@/lib/backend-health";
import WakeLoomiModal from "@/components/WakeLoomiModal";

const INITIAL_STATE: BackendWakeState = {
    status: "idle",
    dismissed: false,
};

export default function WakeBackend() {
    const pathname = usePathname();

    const controllerRef = useRef<ReturnType<
        typeof createBackendWakeController
    > | null>(null);
    const [state, setState] = useState<BackendWakeState>(INITIAL_STATE);

    useEffect(() => {
        const controller = createBackendWakeController();
        controllerRef.current = controller;

        const unsubscribe = controller.subscribe((nextState) => {
            setState(nextState);
        });

        return () => {
            unsubscribe();
            controller.dispose();
            if (controllerRef.current === controller) {
                controllerRef.current = null;
            }
        };
    }, []);

    useEffect(() => {
        void controllerRef.current?.ensureChecked(pathname);
    }, [pathname]);

    const handleWakeUp = useCallback(() => {
        void controllerRef.current?.startWakeUp();
    }, []);

    const handleDismiss = useCallback(() => {
        controllerRef.current?.dismiss();
    }, []);

    const open = shouldShowWakeModal(state, pathname);

    return (
        <WakeLoomiModal
            open={open}
            status={state.status}
            onWakeUp={handleWakeUp}
            onDismiss={handleDismiss}
        />
    );
}
