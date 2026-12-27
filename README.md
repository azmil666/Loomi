<p align="center">
  <img src="docs/assets/loomi-git.webp" alt="Loomi Logo" width="360" />
</p>

<p align="center">
  Full-stack image processing toolkit for format conversion, compression, editing, grid splitting, watermarking, and ML-powered background removal.
</p>

<p align="center">
  <img src="https://img.shields.io/badge/Next.js-16-black?style=flat-square&logo=nextdotjs" alt="Next.js 16" />
  <img src="https://img.shields.io/badge/TypeScript-5-3178C6?style=flat-square&logo=typescript&logoColor=white" alt="TypeScript" />
  <img src="https://img.shields.io/badge/Express-5-111111?style=flat-square&logo=express" alt="Express 5" />
  <img src="https://img.shields.io/badge/Sharp-0.34-99CC00?style=flat-square" alt="Sharp" />
  <img src="https://img.shields.io/badge/FastAPI-0.135-009688?style=flat-square&logo=fastapi&logoColor=white" alt="FastAPI" />
  <img src="https://img.shields.io/badge/License-MIT-green?style=flat-square" alt="MIT License" />
</p>

---

## Landing Page Preview

![Loomi Landing Page](docs/assets/loomi-landing-page.png)

*Loomi web interface running locally at `http://localhost:3000`.*

---

## About Loomi

Loomi is a modular, multi-service image utility suite designed around fast in-memory image processing and a clean web workspace. Instead of relying on separate single-purpose websites, Loomi consolidates 15 everyday image workflows—covering conversion, compression, cropping, resizing, metadata stripping, watermarking, grid splitting, mockup framing, and AI background removal—into a unified Next.js interface backed by an Express + Sharp API and a Python FastAPI ML microservice.

---

## Features

All 16 tools have working frontend pages under `/tools/*`. Tools that depend on the Python ML microservice or external cloud credentials are labeled below.

### Conversion & Optimization
- **Image Converter** (`/tools/converter`) — Convert between PNG, JPEG, WebP, AVIF, GIF, and TIFF with before/after size comparison.
- **Image Compressor** (`/tools/compressor`) — Quality-controlled compression (`10–100`) across WebP, PNG, JPEG, AVIF, TIFF, and GIF with savings percentage readout.
- **Metadata Stripper** (`/tools/strip-metadata`) — Re-encodes images in memory via Sharp to strip EXIF, GPS, and camera metadata.

### Editing
- **Image Cropper** (`/tools/crop`) — Interactive crop selection (`react-image-crop`) with server-side extraction.
- **Image Resizer** (`/tools/resizer`) — Resize images by target width and/or height while preserving aspect ratio (`fit: "inside"`, `withoutEnlargement: true`).
- **Blur Brush** (`/tools/blur`) — Paint a brush mask on a canvas overlay to selectively apply a Gaussian blur (`blur(20)`) to sensitive regions.
- **Image Filters** (`/tools/filters`) — Live CSS preview and Sharp-rendered `Original`, `B/W`, `Warm`, `Cool`, `Sepia`, and `Bright` filters.
- **Image Splitter** (`/tools/splitter`) — Slice images into `1–10 × 1–10` pixel-exact grids (presets `3×1`, `3×2`, `3×3`, `2×2` or custom), with EXIF orientation support, `png`/`jpeg`/`webp` output, optional reverse numbering for Instagram grids, and ZIP export (`loomi-split.zip`).
- **Watermark & Stamp Studio** (`/tools/watermark`) — Apply text or `PNG`/`JPEG`/`WebP` logo watermarks with opacity (`0–100%`), rotation (`-180°` to `180°`), single 9-point placement or tiled/staggered grids, and live approximate preview.

### Utilities
- **Image → ASCII** (`/tools/ascii`) — Sharp-powered luminance pipeline with calibrated cell metrics, presets, auto-levels, tone controls, Sobel edge boost, Floyd-Steinberg / Bayer 4×4 dithering, optional color output, and `.txt` / `.html` / `.png` export.
- **Palette Generator** (`/tools/palette`) — Extracts up to 6 dominant hex color swatches (`get-image-colors` + Sharp) with one-click clipboard copy.
- **Mockup Framer** (`/tools/mockup`) — 100% client-side HTML5 Canvas tool for framing screenshots in browser, macOS, or iPhone frames with custom gradients, grain, shadows, and `1×`/`2×`/`3×` PNG/JPEG/WebP export.
- **Favicon & App Icon Generator** (`/tools/favicon-generator`) — Generate a complete favicon and app icon pack (`favicon.ico` 16×16 & 32×32, 16×16–512×512 PNGs, `apple-touch-icon.png`, `site.webmanifest`, HTML snippet, and `README.txt`) as a ZIP from a single square logo.

### Batch Processing
- **Bulk Processor** (`/tools/bulk`) — Upload up to 20 images (`10 MB` max per file) to compress, resize, convert, or strip metadata in one request, returned as `loomi-bulk-output.zip`.

### External / Microservice-Dependent Tools
- **Background Removal** (`/tools/background-removal`) — Extracts subjects as transparent PNGs. *Requires the Python `ml-service` (`rembg`) to be running.*
- **Image → QR** (`/tools/image-to-qr`) — Uploads an image to Cloudinary and generates a scannable QR code (`qrcode`) linking to the hosted URL. *Requires `CLOUDINARY_*` credentials in `backend/.env`.*

---

## Tech Stack

| Layer | Technologies |
| :--- | :--- |
| **Frontend** | Next.js `16.1.6` (App Router), React `19.2.3`, TypeScript `5`, Tailwind CSS `4`, Framer Motion (`framer-motion` / `motion`), `lucide-react`, `react-dropzone`, `react-image-crop`, `sonner` |
| **Backend API** | Express `5.2.1`, TypeScript `5.9.3`, Multer `2.1.0` (memory storage), `archiver`, `axios`, `qrcode`, `streamifier`, `cors`, `dotenv` |
| **Image Processing** | `sharp` `0.34.5`, `get-image-colors` `4.0.1` |
| **ML Service** | Python, FastAPI `0.135.1`, Uvicorn `0.41.0`, `rembg` `2.0.72`, `onnxruntime`, PyTorch / `torchvision`, OpenCV (`opencv-python-headless`), `realesrgan`, `basicsr` |
| **Storage & Hosting** | Cloudinary `2.9.0` (used only by `/api/qr/image`) |
| **Dev Tooling** | `ts-node-dev`, ESLint (`eslint-config-next`), TypeScript (`tsc`) |

---

## Architecture

Loomi uses a three-service architecture for server-side processing, alongside purely client-side canvas rendering for Mockup Framer:

```mermaid
flowchart LR
    U[User Browser] --> FE["Frontend (Next.js :3000)"]
    FE -- "Client-side Canvas" --> FE
    FE -- "HTTP multipart/form-data" --> BE["Backend API (Express :5000)"]
    BE -- "In-memory buffers" --> SHARP["Sharp / Archiver / QRCode"]
    BE -- "POST /remove-bg" --> ML["ML Service (FastAPI :8000 / rembg)"]
    BE -- "upload_stream" --> CLD["Cloudinary (QR image hosting)"]
    BE -- "Processed image / ZIP / JSON" --> FE
```

- **Frontend (`frontend/`)**: Handles file selection, client-side validation, tool controls, and previews. Calls the Express backend via `NEXT_PUBLIC_API_URL` (default `http://localhost:5000`), except Mockup Framer which runs entirely in the browser.
- **Backend API (`backend/`)**: Receives uploads via `multer.memoryStorage()` (no local disk persistence), processes images in memory with `sharp`, streams ZIP archives via `archiver`, proxies background removal to `ml-service`, and uploads QR source images to Cloudinary.
- **ML Service (`ml-service/`)**: Isolated FastAPI service exposing `/remove-bg` (used by the backend), plus experimental `/depth` (MiDaS) and `/upscale` (Real-ESRGAN) endpoints.

---

## Project Structure

```text
Loomi/
├── backend/
│   ├── src/
│   │   ├── controllers/        # Request parsing, validation, response formatting
│   │   ├── lib/                # Cloudinary client configuration
│   │   ├── middleware/         # Shared Multer memory upload config (5 MB limit)
│   │   ├── routes/             # Express route definitions (/api/*)
│   │   ├── services/           # Sharp, Archiver, QR, ASCII, Split, Watermark logic
│   │   ├── app.ts              # Express app & route mounting
│   │   └── server.ts           # HTTP server entrypoint (port 5000)
│   ├── .env.example
│   └── package.json
├── frontend/
│   ├── app/
│   │   ├── tools/              # 15 tool routes + /tools directory
│   │   ├── globals.css         # Theme tokens, shadows, motion curves
│   │   ├── layout.tsx          # Root layout, fonts, MotionConfig, Toaster
│   │   └── page.tsx            # Main landing page
│   ├── components/
│   │   ├── tools/              # Tool UIs + ascii/ and mockup/ modules
│   │   ├── ui/                 # FileUpload grid dropzone, MorphingSquare, icons
│   │   ├── Footer.tsx
│   │   ├── Navbar.tsx
│   │   ├── ToolsDirectory.tsx
│   │   └── WakeBackend.tsx
│   └── package.json
├── ml-service/
│   ├── app.py                  # FastAPI endpoints (/remove-bg, /depth, /upscale)
│   └── requirements.txt
├── docs/assets/                # README logo and landing page screenshot
├── CODE_OF_CONDUCT.md
├── LICENSE
├── SECURITY.md
└── README.md
```

---

## Getting Started

### Prerequisites

- **Node.js** (v20+ recommended; uses native `fetch`/`FormData` in Node tooling) and **npm**
- **Python** (3.10+ recommended) with `venv` and `pip` (only required if running `ml-service` for Background Removal)

### 1. Clone the repository

```bash
git clone https://github.com/azmil666/Loomi.git
cd Loomi
```

### 2. Start the ML Service (Optional — required for Background Removal)

```bash
cd ml-service
python -m venv venv
source venv/bin/activate        # Windows: venv\Scripts\activate
pip install -r requirements.txt
uvicorn app:app --reload --port 8000
```

- **ML Service URL:** `http://localhost:8000`
- **Swagger / OpenAPI Docs:** `http://localhost:8000/docs`

### 3. Start the Backend API

Create `backend/.env` if you need Cloudinary (for Image → QR) or a non-default ML service URL:

```bash
cd backend
npm install
npm run dev
```

- **Backend URL:** `http://localhost:5000`
- **Production build:** `npm run build && npm start`

### 4. Start the Frontend

```bash
cd frontend
npm install
npm run dev
```

- **Frontend URL:** `http://localhost:3000`
- **Production build:** `npm run build && npm start`

> **Startup Order:** Start `ml-service` (`:8000`) before `backend` (`:5000`) if using Background Removal. All other backend tools work without `ml-service`.

---

## Environment Variables

| Variable | Service | Required | Default | Description |
| :--- | :--- | :--- | :--- | :--- |
| `ML_SERVICE_URL` | `backend` | Optional | `http://127.0.0.1:8000` | Base URL for the FastAPI ML service used by `/api/background`. |
| `CLOUDINARY_CLOUD_NAME` | `backend` | For `/api/qr/image` | — | Cloudinary cloud name for hosting QR-linked images. |
| `CLOUDINARY_API_KEY` | `backend` | For `/api/qr/image` | — | Cloudinary API key. |
| `CLOUDINARY_API_SECRET` | `backend` | For `/api/qr/image` | — | Cloudinary API secret. |
| `NEXT_PUBLIC_API_URL` | `frontend` | Optional | `http://localhost:5000` | Backend API base URL used by all tool components. |
| `NEXT_PUBLIC_BACKEND_URL` | `frontend` | Optional | — | Pinged on `/` mount by `WakeBackend.tsx` to wake sleeping backend instances. |

> **Note:** [backend/.env.example](backend/.env.example) currently lists `ML_SERVICE`, whereas [background.service.ts](backend/src/services/background.service.ts) reads `ML_SERVICE_URL`. Set `ML_SERVICE_URL` in `backend/.env` when overriding the default.

---

## API Reference

All backend endpoints are mounted under `http://localhost:5000`. Unless noted otherwise, uploads use `multipart/form-data` with a `5 MB` limit per file (`upload.middleware.ts`).

| Method | Endpoint | File Field | Key Parameters | Response |
| :--- | :--- | :--- | :--- | :--- |
| `GET` | `/` | — | — | Plain text health check |
| `POST` | `/api/convert` | `image` | `format` (`png\|jpeg\|webp\|avif\|gif\|tiff`) | Converted image buffer |
| `POST` | `/api/compress` | `image` | `format`, `quality` (`1–100`) | Compressed image buffer |
| `POST` | `/api/resize` | `file` | `width`, `height` (px) | Resized image buffer |
| `POST` | `/api/crop` | `image` | `x`, `y`, `width`, `height` (no Multer size limit) | Cropped PNG buffer |
| `POST` | `/api/strip-metadata` | `image` | — | Re-encoded image buffer |
| `POST` | `/api/blur` | `image`, `mask` | — | Blurred PNG buffer |
| `POST` | `/api/filter` | `image` | `filter` (`original\|bw\|warm\|cool\|sepia\|bright`) | Filtered PNG buffer |
| `POST` | `/api/ascii` | `image` | `width`, `charset`, `customCharset`, `contrast`, `brightness`, `gamma`, `sharpen`, `autoLevels`, `dither`, `edge`, `color`, `theme`, `invert` (`413` on >5 MB) | JSON `{ ascii, width, height, cellAspect, colors? }` |
| `POST` | `/api/palette` | `image` | — | JSON `{ palette: string[] }` |
| `POST` | `/api/bulk` | `images` (max 20, 10 MB each) | Query: `operation` (`compress\|resize\|convert\|stripMetadata`), `format`, `quality`, `width`, `height` | `loomi-bulk-output.zip` |
| `POST` | `/api/split` | `image` | `rows`, `cols` (`1–10`, `rows*cols >= 2`), `format` (`png\|jpeg\|webp`), `reverse` (`413` on >5 MB) | `loomi-split.zip` |
| `POST` | `/api/watermark` | `image`, optional `logo` | `mode` (`text\|logo`), `text` (1–100 chars), `fontSize`, `color`, `bold`, `scale`, `opacity`, `rotation`, `layout` (`single\|tile`), `position`, `margin`, `gap`, `staggered`, `format`, `quality` (`413` on >5 MB) | Watermarked image (`png\|jpeg\|webp`) |
| `POST` | `/api/favicon` | `image` | `background` (`transparent` or HEX), `padding` (`0–30`), `filename`, `includeManifest`, `includeReadme`, `appName`, `shortName`, `themeColor`, `backgroundColor` (`413` on >5 MB) | `favicon-pack.zip` |
| `POST` | `/api/background` | `image` | — (requires `ml-service`) | Transparent PNG buffer |
| `POST` | `/api/qr/image` | `image` | — (requires Cloudinary) | JSON `{ imageUrl, qr }` |

**ML Service (`http://localhost:8000`, Swagger at `/docs`):**
- `POST /remove-bg` (`file`) — Wired to `/api/background`.
- `POST /depth` (`file`, `mode`: `grayscale|color|overlay`) — Implemented in `ml-service/app.py`; not yet wired to backend or frontend.
- `POST /upscale` (`file`) — Implemented in `ml-service/app.py` (Real-ESRGAN 4×); not yet wired to backend or frontend.

---

## Current Project Status

- **Implemented & Available Locally:** 13 tools work out of the box with only `backend` and `frontend` running (or purely in-browser for Mockup Framer).
- **Requires External Setup:** Background Removal requires `ml-service`; Image → QR requires Cloudinary credentials.
- **Unwired / Incomplete:** `ml-service` `/depth` and `/upscale` endpoints are not connected to Express or Next.js; `WakeBackend.tsx` reads `NEXT_PUBLIC_BACKEND_URL` while tools read `NEXT_PUBLIC_API_URL`; no automated test suite (`backend` `"test"` script is a placeholder) or Docker/CI configuration is present yet.

---

## Roadmap

- [ ] Wire ML `/upscale` and `/depth` endpoints from `ml-service` into backend and frontend tools
- [ ] Add automated unit and integration tests for backend services and frontend components
- [ ] Add EXIF metadata viewer tool
- [ ] Standardize Multer limits and error handling across all backend routes (including `/api/crop` and `/api/resize`)
- [ ] Add Docker / Docker Compose and CI workflow configuration

---

## Contributing

Contributions are welcome. Please review [CODE_OF_CONDUCT.md](CODE_OF_CONDUCT.md) and [SECURITY.md](SECURITY.md) before opening a pull request.

1. Fork the repository.
2. Create a feature branch (`git checkout -b feat/your-feature`).
3. Make your changes and verify typechecking and linting:
   - `cd backend && npx tsc --noEmit`
   - `cd frontend && npx tsc --noEmit && npm run lint`
4. Open a pull request describing what changed and how to test it.

---

## License

This project is licensed under the MIT License — see [LICENSE](LICENSE) for details.
