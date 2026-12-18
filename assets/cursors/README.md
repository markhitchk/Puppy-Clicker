# Puppy Clicker Mouse Cursor Assets

These are the Puppy Pointer cursors: SVG vector traces of the
original PNG pointer pack (the PNGs were deleted 2026-12-17; the
artwork lives on as these SVGs). The former `paw_*.svg` pack is
retired — do not use it; the build keeps it out of `public/`.

One set only: the old dark/light PNGs were visually near-identical,
so there is no dark/light cursor theme.

## Files

This folder is the source of truth for every Puppy Clicker cursor.
The build copies these SVGs into `public/assets/cursors/` for
serving and generates sized variants in
`public/assets/cursors/sizes/` (24–96 px) for the pointer-size
setting — edit cursors here, not there.

- `puppy_pointer_{state}.svg` where state is one of: `default`,
  `hover`, `click`, `text_select`, `link`, `grab`, `grabbing`,
  `not_allowed`, `working`, `precision`, `alternate`, `secondary`
- `paw_exact.svg` — exact paw

Site mapping is 1:1 by state name (`--puppy-text-select` →
`text_select`, `--puppy-not-allowed` → `not_allowed`, the rest match).

## Rendering

Source canvas: **64 × 64** (viewBox 0 0 256 256, traced at 4×).

Hotspot: **(16, 16)** at 64 px, same as the old PNG pack; sized
variants scale it (size ÷ 4).

## Android

The Android app uses a native pointer bridge with its own packaged
derivative; these SVGs are the website source of truth.
