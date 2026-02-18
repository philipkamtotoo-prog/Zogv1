# FRONTEND_GUIDELINES.md - Alien TV (Zog)

## 1. Design Philosophy

- **Keywords**: Lo-Fi Sci-Fi, Cozy Dystopia, Retro CRT, Terminal Green.

- **Metaphor**: A high-tech interface displayed on a broken, dusty monitor.

## 2. Color Palette (Locked)

### 2.1 Backgrounds

- `bg-void`: `#0b0e14` (Main background - Deep Space)

- `bg-card`: `#1a1f2e` (UI Elements/Panels)

- `bg-crt-scanline`: `rgba(18, 16, 16, 0.5)` (Overlay effect)

### 2.2 Text Colors

- `text-primary`: `#e2e8f0` (Main readable text - Slate 200)

- `text-muted`: `#94a3b8` (Descriptions - Slate 400)

- `text-terminal`: `#00ff41` (Console logs/Battle output)

### 2.3 Accents (The "Neon" Elements)

- `accent-cyan`: `#4cc9f0` (Interactive Buttons, Links)

- `accent-pink`: `#f72585` (Alerts, Critical Damage, Sinks)

- `accent-yellow`: `#ffee00` (Gold, Warning)

- `accent-zog`: `#a3e635` (Zog's skin tone/Theme - Lime)

## 3. Typography

- **Primary Font**: `Inter` (UI elements, Menus)

- **Monospace Font**: `JetBrains Mono` or `Courier New` (Battle Logs, Code, Stats)

- **Scale**:
  
  - `text-xs`: 12px (Metadata)
  
  - `text-sm`: 14px (Body text)
  
  - `text-base`: 16px (Button text)
  
  - `text-xl`: 20px (Section Headers)
  
  - `text-4xl`: 36px (Game Title)

## 4. Components & Styling Rules

### 4.1 Borders & Radius

- **Radius**: `rounded-md` (4px) or `rounded-none` (for strict terminal look).

- **Borders**: Thin, sharp borders. `border-1 border-slate-700`.

### 4.2 Buttons

- **Base Style**: `px-4 py-2 font-mono uppercase tracking-wider transition-all active:scale-95`.

- **Primary Action**: `bg-accent-cyan text-black hover:bg-cyan-400`.

- **Destructive/Intervene**: `border border-accent-pink text-accent-pink hover:bg-accent-pink hover:text-white`.

### 4.3 Special Effects (CSS Classes)

- **.crt-overlay**:
  
  - Must include a `pointer-events-none` fixed div with scanline background image and slight vignette.

- **.text-glow**:
  
  - `text-shadow: 0 0 5px currentColor;` (Apply to Neon accents).

### 4.4 Layout (Grid System)

- **Desktop (Main)**:
  
  - 12-column grid.
  
  - Hub: Zog takes left 4 cols, TV takes right 8 cols.

- **Mobile**:
  
  - Stacked layout. TV on top (h-1/2), Zog controls bottom (h-1/2).

## 5. UI Component Library Preference

- Use **Shadcn/ui** (Radix Primitives) as the base for unstyled accessible components.

- *Modification*: Override all default border-radius to `md` or `none` and inject custom colors defined above.
