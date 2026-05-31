# Image Upscaler — AI-Powered Batch Enhancement

A full-stack web application for batch image upscaling with real-time progress tracking.

## Features

- 🖼️ **Batch Upload** — Drag & drop or browse multiple images at once
- ⚡ **AI Upscaling** — Enhance image resolution with pluggable AI engines
- 📊 **Real-time Progress** — Track individual and overall processing progress
- 📦 **ZIP Download** — Download all upscaled images in a single ZIP file
- 📐 **Before/After Comparison** — Side-by-side image quality comparison
- 🌙 **Dark Mode** — Modern minimalist design with professional blue accents

## Tech Stack

| Layer | Technology |
|-------|-----------|
| Frontend | React + TypeScript + Vite |
| Backend | Python + FastAPI |
| Image Processing | OpenCV + Pillow (pluggable AI engine) |

## Quick Start

### Backend

```bash
cd backend
pip install -r requirements.txt
python run.py
```

Backend runs at `http://localhost:8000` — API docs at `http://localhost:8000/docs`

### Frontend

```bash
cd frontend
npm install
npm run dev
```

Frontend runs at `http://localhost:5173`

## Project Structure

```
chinhanh/
├── backend/               # Python FastAPI Backend
│   ├── app/
│   │   ├── main.py        # FastAPI app entry point
│   │   ├── config.py      # Configuration
│   │   ├── models.py      # Pydantic schemas
│   │   ├── routers/       # API endpoints
│   │   └── services/      # Business logic
│   ├── requirements.txt
│   └── run.py
│
├── frontend/              # React + TypeScript (Vite)
│   ├── src/
│   │   ├── App.tsx        # Root component
│   │   ├── components/    # UI components
│   │   ├── hooks/         # Custom hooks
│   │   ├── api/           # API client
│   │   └── types/         # TypeScript types
│   └── package.json
│
└── README.md
```

## Replacing the AI Engine

The default upscaler uses OpenCV Lanczos4 interpolation. To use an AI model:

1. Edit `backend/app/services/upscaler.py`
2. Replace the `upscale_image()` function body with your model inference
3. See the docstring in that file for Real-ESRGAN integration example
