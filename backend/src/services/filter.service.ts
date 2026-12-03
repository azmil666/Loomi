import sharp from "sharp";

const allowedFilters = [
    "original",
    "bw",
    "warm",
    "cool",
    "sepia",
    "bright",
] as const;

export type ImageFilter = (typeof allowedFilters)[number];

export const applyImageFilter = async (
    buffer: Buffer,
    filter: string
): Promise<Buffer> => {
    if (!allowedFilters.includes(filter as ImageFilter)) {
        throw new Error("Invalid filter selected");
    }

    let image = sharp(buffer);

    switch (filter) {
        case "original":
            break;

        case "bw":
            image = image.grayscale();
            break;

        case "warm":
            image = image
                .modulate({
                    brightness: 1.05,
                    saturation: 1.2,
                })
                .tint("#ffb27a");
            break;

        case "cool":
            image = image
                .modulate({
                    brightness: 1,
                    saturation: 1.1,
                })
                .tint("#7ab6ff");
            break;

        case "sepia":
            image = image.tint("#704214");
            break;

        case "bright":
            image = image.modulate({
                brightness: 1.3,
            });
            break;

        default:
            throw new Error("Invalid filter selected");
    }

    return await image.png().toBuffer();
};
