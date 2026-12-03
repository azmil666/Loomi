from fastapi import FastAPI, UploadFile, File, Query
from fastapi.responses import Response
from rembg import remove
import torch
import cv2
import io
from PIL import Image
import numpy as np
from realesrgan import RealESRGANer
from basicsr.archs.rrdbnet_arch import RRDBNet

app = FastAPI()

_midas = None
_midas_transform = None
_upscale_model = None


def get_midas():
    global _midas, _midas_transform
    if _midas is None or _midas_transform is None:
        model_type = "MiDaS_small"
        _midas = torch.hub.load("intel-isl/MiDaS", model_type, trust_repo=True)
        _midas.to("cpu")
        _midas.eval()
        _midas_transform = torch.hub.load(
            "intel-isl/MiDaS", "transforms", trust_repo=True
        ).small_transform
    return _midas, _midas_transform


def get_upscale_model():
    global _upscale_model
    if _upscale_model is None:
        device = torch.device("cpu")
        model = RRDBNet(
            num_in_ch=3,
            num_out_ch=3,
            num_feat=64,
            num_block=23,
            num_grow_ch=32,
            scale=4,
        )
        _upscale_model = RealESRGANer(
            scale=4,
            model_path="https://github.com/xinntao/Real-ESRGAN/releases/download/v0.1.0/RealESRGAN_x4plus.pth",
            model=model,
            tile=0,
            tile_pad=10,
            pre_pad=0,
            half=False,
            device=device,
        )
    return _upscale_model


@app.post("/remove-bg")
async def remove_bg(file: UploadFile = File(...)):
    input_bytes = await file.read()
    output_bytes = remove(input_bytes)
    return Response(content=output_bytes, media_type="image/png")


@app.post("/depth")
async def generate_depth(
    file: UploadFile = File(...),
    mode: str = Query("color", description="grayscale | color | overlay"),
):
    midas, transform = get_midas()
    input_bytes = await file.read()

    image = Image.open(io.BytesIO(input_bytes)).convert("RGB")
    img = cv2.cvtColor(np.array(image), cv2.COLOR_RGB2BGR)

    max_width = 512
    if img.shape[1] > max_width:
        scale = max_width / img.shape[1]
        img = cv2.resize(img, None, fx=scale, fy=scale)

    input_batch = transform(img)

    with torch.no_grad():
        prediction = midas(input_batch)
        prediction = torch.nn.functional.interpolate(
            prediction.unsqueeze(1),
            size=img.shape[:2],
            mode="bicubic",
            align_corners=False,
        ).squeeze()

    depth = prediction.cpu().numpy()

    depth = cv2.normalize(depth, None, 0, 255, cv2.NORM_MINMAX)
    depth = depth.astype(np.uint8)

    depth = cv2.equalizeHist(depth)

    if mode == "grayscale":
        output = depth

    elif mode == "color":
        output = cv2.applyColorMap(depth, cv2.COLORMAP_INFERNO)

    elif mode == "overlay":
        depth_float = depth.astype(np.float32) / 255.0
        blurred = cv2.GaussianBlur(img, (21, 21), 0)
        mask = cv2.normalize(depth_float, None, 0, 1, cv2.NORM_MINMAX)
        mask = cv2.GaussianBlur(mask, (11, 11), 0)
        mask_3c = np.stack([mask] * 3, axis=-1)
        output = img * mask_3c + blurred * (1 - mask_3c)
        output = np.clip(output, 0, 255).astype(np.uint8)

    else:
        return Response(
            content=b"Invalid mode. Use grayscale | color | overlay",
            media_type="text/plain",
            status_code=400,
        )

    _, encoded_img = cv2.imencode(".png", output)

    return Response(content=encoded_img.tobytes(), media_type="image/png")


@app.post("/upscale")
async def upscale_image(file: UploadFile = File(...)):
    upscale_model = get_upscale_model()
    input_bytes = await file.read()

    image = Image.open(io.BytesIO(input_bytes)).convert("RGB")
    img_np = cv2.cvtColor(np.array(image), cv2.COLOR_RGB2BGR)

    output, _ = upscale_model.enhance(img_np, outscale=4)

    _, encoded_img = cv2.imencode(".png", output)

    return Response(content=encoded_img.tobytes(), media_type="image/png")
