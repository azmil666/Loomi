import { FrameRenderer, FrameType } from "../types";
import { noneFrame } from "./none";

const FRAME_REGISTRY: Record<FrameType, FrameRenderer> = {
    none: noneFrame,
    browser: noneFrame,
    macos: noneFrame,
    iphone: noneFrame,
};

export function getFrameRenderer(frame: FrameType): FrameRenderer {
    return FRAME_REGISTRY[frame] ?? noneFrame;
}
