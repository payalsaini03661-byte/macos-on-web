# macOS Web (Chrome)

A macOS desktop interface for the web built with React, TypeScript, CSS, and Vite, featuring a transparent macOS menu bar and a WebGL Liquid Glass Control Center.

## Project Structure

```text
├── wallpaper.png
├── src/
│   ├── App.tsx                         # Desktop shell rendering the wallpaper and TopBar
│   ├── App.css
│   ├── index.css
│   └── components/
│       └── top bar/
│           ├── TopBar.tsx              # Transparent macOS menu bar + Control Center toggle
│           ├── TopBar.css
│           └── control centre/
│               ├── ControlCenter.tsx   # Liquid Glass Control Center grid & controls
│               ├── ControlCenter.css
│               ├── dom-backdrop.js     # Captures live DOM underneath into a WebGL texture
│               ├── pill.js             # WebGL Liquid Glass pill component
│               ├── circle-button.js    # WebGL Liquid Glass circle button & card component
│               ├── dom-backdrop.d.ts
│               ├── pill.d.ts
│               └── circle-button.d.ts
```

## How DOM Backdrop & Liquid Glass Work

The Control Center uses `dom-backdrop.js` together with `pill.js` and `circle-button.js` so every glass pill and circle button refracts and blurs the real DOM content underneath:

1. **Real DOM Underneath**: Render the wallpaper and underlying UI as normal HTML/CSS elements (for example, `<img className="desktop-wallpaper" src={wallpaper} alt="" />` in `src/App.tsx` rather than a CSS `background-image` alone, so `dom-backdrop.js` can synchronously inline the image data).
2. **Backdrop Capture**: `createDomBackdrop()` clones the DOM (automatically ignoring glass overlays and `[data-lg-backdrop-ignore]`), inlines assets, and draws the viewport into an offscreen `<canvas>`, updating on DOM mutations, scroll, resize, and font load.
3. **WebGL Refraction**: `onUpdate` passes the captured `backdropCanvas` to `setPillBackground(backdropCanvas)` and `setCircleButtonBackground(backdropCanvas)` so the glass shaders refract whatever is rendered underneath.
4. **Top Bar**: `TopBar` uses `background: transparent` so all menu items, icons, and the live clock sit directly on the wallpaper. Clicking the Control Center icon mounts/unmounts `<ControlCenter />` and cleans up its WebGL instances and backdrop observers.

## Getting Started

```bash
npm install
npm run dev
```

## Build

```bash
npm run build
```
