import { FrameRenderer, FrameType } from "../types";
import { browserFrame } from "./browser";
import { iphoneFrame } from "./iphone";
import { macosFrame } from "./macos";
import { noneFrame } from "./none";

const FRAME_REGISTRY: Record<FrameType, FrameRenderer> = {
    none: noneFrame,
    browser: browserFrame,
    macos: macosFrame,
    iphone: iphoneFrame,
};

export function getFrameRenderer(frame: FrameType): FrameRenderer {
    return FRAME_REGISTRY[frame] ?? noneFrame;
}
