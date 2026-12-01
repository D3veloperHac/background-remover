# Background Remover

A responsive background removal website with a local-first editing workflow. Add an image by dragging it in, browsing for a file, or pasting from your clipboard. Preview the transparent cutout, compare it with the original, adjust the preview and framing, and download a transparent PNG.

## Run locally

```bash
npm install
npm run dev
```

Create a production build with `npm run build`; preview it with `npm run preview`.

## How processing works

Background removal runs in the browser using `@imgly/background-removal`. The first run may need to download the processing model, so an internet connection is required initially. Your selected image is processed locally and is not uploaded to an application server. The downloaded PNG retains its transparent background.

Supported file types: PNG, JPG/JPEG, WEBP, and AVIF. Maximum file size: 20 MB.
