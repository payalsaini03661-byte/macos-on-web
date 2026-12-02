# macOS on Web

A macOS desktop experience built for the browser using React, TypeScript, CSS, WebGL, and Vite.

## Features

- **Mac Startup Screen**: Boot sequence with Apple logo, progress bar, and startup chime (`MacStartup`).
- **Desktop & Widgets**:
  - Customizable wallpaper (`DesktopFolder` + System Settings wallpaper switcher)
  - Desktop Calendar and Reminders widgets (`CalendarWidget`, `RemindersWidget`)
- **Transparent Menu Bar (`TopBar`)**:
  - Apple, Finder, File, Edit, View, Go, Window, and Help menus
  - Spotlight search overlay (`Spotlight`)
  - Wi-Fi and Battery status popovers (`WifiMenu`, `BatteryMenu`)
  - WebGL Liquid Glass **Control Center** (`ControlCenter`) using custom WebGL shaders and backdrop blur (`webgl-blur.js`, `glass-card.js`, `pill.js`, `circle-button.js`)
  - Live clock
- **macOS Dock (`Dock`)**:
  - App icons with magnification, running indicators, and minimized window previews
  - Genie-style window minimize/restore animations (`genie.js`)
- **Built-in Apps**:
  - **Finder** (`FinderApp`)
  - **Terminal** (`TerminalApp`)
  - **Calculator** (`CalculatorApp`)
  - **System Settings** (`SettingsApp`) — includes wallpaper selection

## Tech Stack

- **React 19** & **TypeScript**
- **Vite** (build & dev server)
- **Lucide React** (icons)
- **WebGL** (Liquid Glass refraction & blur effects)
- **oxlint** (linting)

## Project Structure

```text
├── index.html
├── mac-startup-chime-t2.mp3
├── wallpaper.png
├── vercel.json
└── src/
    ├── App.tsx                       # Desktop shell, window state, and app orchestration
    ├── desktop-canvas.ts
    └── components/
        ├── boot/                     # MacStartup boot screen
        ├── desktop/                  # DesktopFolder & wallpaper layer
        ├── dock/                     # Dock, app icons, and genie minimize animation
        ├── widgets/                  # CalendarWidget & RemindersWidget
        ├── apps/
        │   ├── finder/               # FinderApp
        │   ├── terminal/             # TerminalApp
        │   ├── calculator/           # CalculatorApp
        │   └── settings/             # SettingsApp
        └── top bar/                  # TopBar, Spotlight, Control Center, and menu popovers
```


## Disclaimer

This is a non-commercial, open-source weekend project created solely for educational, experimental, and UI recreation purposes. It is **not affiliated with, endorsed by, or associated with Apple Inc.**

Apple, macOS, Finder, Spotlight, App Store, and all related names, logos, icons, sounds, wallpapers, and visual designs are the trademarks and property of **Apple Inc.** All rights belong to their respective owners.