"""Generates physically coherent 1906 engraving-style animated GIF plates.

Produces four animated patent/manuscript plates in assets/gifs/:
  1. plate_1_auto_forge.gif: Closed physical self-refinement loop (pneumatic
     log tube -> Auto-Forge -> overhead roof gantry -> Boiler + rear coupling
     + bow track-laying crane).
  2. plate_2_cartographic.gif: Forward causal sequence of switch-point Markov
     routing, mainline double-tracking, vanguard rail laying, and rust pruning.
  3. plate_3_monad_coupling.gif: Parallel-siding Classification Yard showing
     safe mechanical coupling (Fusion +) and diverging-switch scouting
     (Fission -) with every wheel remaining on steel rails.
  4. plate_4_emergence.gif: Authentic live Alpine Inland Sea simulation from
     js/engine.js with hand-tinted lakes, alpine massifs, and coupled trains.
"""

from __future__ import annotations

import concurrent.futures
import json
import logging
import math
import pathlib
import subprocess
import tempfile
from typing import Any

LOGGER = logging.getLogger(__name__)

GIF_OUTPUT_DIR = pathlib.Path(__file__).resolve().parent
PROJECT_ROOT = GIF_OUTPUT_DIR.parent.parent

PAPER_BG = "#f5ecd9"
PAPER_EDGE = "#dfd0b0"
INK = "#231d18"
INK_MUTED = "#4a3f35"
VERMILION = "#8f2d1e"
PRUSSIAN = "#1f4959"
VERDIGRIS = "#2c5940"
BRASS = "#8a5d1c"

CAR_COLORS: dict[str, tuple[str, str]] = {
    "M": ("#e6d8be", "#231d18"),
    "S": ("#d7e2e4", "#1f4959"),
    "V": ("#dae4d6", "#2c5940"),
    "F": ("#edd8cf", "#8f2d1e"),
    "R": ("#efe0be", "#8a5d1c"),
}


def _sub(text: str) -> str:
  """Wraps a short subscript in an SVG tspan for universal font rendering.

  Args:
    text: Subscript characters (ASCII/Greek, no missing Unicode subscripts).

  Returns:
    SVG tspan element shifted downward.
  """
  return f'<tspan baseline-shift="sub" font-size="72%">{text}</tspan>'


def _svg_header(width: int, height: int, plate_title: str) -> str:
  """Returns the shared 1906 parchment SVG header and double plate frame.

  Args:
    width: Plate width in pixels.
    height: Plate height in pixels.
    plate_title: Centered top engraving title markup.

  Returns:
    Opening SVG markup string with defs, parchment fill, and border rules.
  """
  bw = width - 16
  bh = height - 16
  iw = width - 24
  ih = height - 24
  cx = width // 2
  return (
      f'<svg xmlns="http://www.w3.org/2000/svg" '
      f'viewBox="0 0 {width} {height}" width="{width}" height="{height}">'
      "<defs>"
      '<radialGradient id="pg" cx="50%" cy="48%" r="65%">'
      f'<stop offset="0%" stop-color="#f7efe0"/>'
      f'<stop offset="70%" stop-color="{PAPER_BG}"/>'
      f'<stop offset="100%" stop-color="{PAPER_EDGE}"/>'
      "</radialGradient>"
      '<marker id="arrRed" viewBox="0 0 10 10" refX="8" refY="5" '
      'markerWidth="5.5" markerHeight="5.5" orient="auto">'
      f'<path d="M1 2 L9 5 L1 8 Z" fill="{VERMILION}"/>'
      "</marker>"
      '<marker id="arrBlue" viewBox="0 0 10 10" refX="8" refY="5" '
      'markerWidth="5.5" markerHeight="5.5" orient="auto">'
      f'<path d="M1 2 L9 5 L1 8 Z" fill="{PRUSSIAN}"/>'
      "</marker>"
      "<style>"
      f'.t {{ fill:{INK}; font-family:"Baskerville",Georgia,serif; }}'
      f'.m {{ fill:{INK_MUTED}; font-family:"Baskerville",Georgia,serif; }}'
      "</style>"
      "</defs>"
      f'<rect x="0" y="0" width="{width}" height="{height}" fill="url(#pg)"/>'
      f'<rect x="8" y="8" width="{bw}" height="{bh}" '
      f'fill="none" stroke="{INK}" stroke-width="1.6"/>'
      f'<rect x="12" y="12" width="{iw}" height="{ih}" '
      f'fill="none" stroke="{INK}" stroke-width="0.55"/>'
      f'<text x="{cx}" y="30" text-anchor="middle" class="t" '
      f'font-size="11.2" font-weight="bold" letter-spacing="1.2">'
      f"{plate_title}</text>"
      f'<line x1="26" y1="38" x2="{width - 26}" y2="38" '
      f'stroke="{INK}" stroke-width="0.6" opacity="0.55"/>'
  )


def _spoked_wheel(cx: float, cy: float, r: float, angle: float) -> str:
  """Draws a spoked locomotive wheel rotated by the given angle.

  Args:
    cx: Wheel center x coordinate.
    cy: Wheel center y coordinate.
    r: Wheel radius in pixels.
    angle: Rotation angle in radians.

  Returns:
    SVG markup for the rotating spoked wheel.
  """
  spokes = []
  for i in range(4):
    a = angle + i * (math.pi / 4.0)
    dx = math.cos(a) * (r - 1.2)
    dy = math.sin(a) * (r - 1.2)
    spokes.append(
        f'<line x1="{cx - dx:.1f}" y1="{cy - dy:.1f}" '
        f'x2="{cx + dx:.1f}" y2="{cy + dy:.1f}" '
        f'stroke="{INK}" stroke-width="0.8"/>'
    )
  return (
      f'<circle cx="{cx:.1f}" cy="{cy:.1f}" r="{r:.1f}" '
      f'fill="{PAPER_BG}" stroke="{INK}" stroke-width="1.5"/>'
      + "".join(spokes)
      + f'<circle cx="{cx:.1f}" cy="{cy:.1f}" r="1.7" fill="{INK}"/>'
  )


def render_plate_1_frame(frame_idx: int, total_frames: int) -> str:
  """Renders Plate I: Physically coherent closed-loop self-refining train.

  Demonstrates exact inputs, physical conduits, and outputs:
    - Under-chassis brass pneumatic pipe blows route-logs (H_t) right-to-left
      from the locomotive cab back to the Auto-Forge foundry (c_F).
    - Auto-Forge smelts new valves and casts a fresh carriage (+c*).
    - Overhead steel roof gantry rail hoists forged valves left-to-right into
      the engine boiler, increasing governor efficiency eta.
    - Newly cast carriage rolls out the rear workshop bay and couples at rear.
    - Bow jib-crane lowers fresh iron rails ahead of the cowcatcher.

  Args:
    frame_idx: Zero-based frame index.
    total_frames: Total frames in the seamless cycle.

  Returns:
    Complete SVG document string for this frame.
  """
  w, h = 720, 410
  t = frame_idx / total_frames
  tau = t * 2.0 * math.pi
  wheel_ang = tau * 3.0
  bob = math.sin(tau * 6.0) * 0.65

  parts = [
      _svg_header(
          w,
          h,
          "PLATE I. — SELF-REFINING MARKOV CONSIST",
      )
  ]

  # Four-stage explanatory status banner at top
  if t < 0.25:
    stage_txt = (
        f"STEP 1 (INPUT): Pneumatic tube blows steam-logs (ℋ{_sub('t')}) "
        "from Engine back to Memory Vault and Auto-Forge."
    )
    stage_col = PRUSSIAN
  elif t < 0.52:
    stage_txt = (
        "STEP 2 (FORGE): Auto-Forge smelts iron and coal into stronger "
        f"boiler valves (ℜ) and casts a new car (+c*)."
    )
    stage_col = VERMILION
  elif t < 0.78:
    stage_txt = (
        "STEP 3 (REFIT): Overhead roof gantry carries forged valves forward "
        f"into Engine → efficiency η(Φ{_sub('t')}) rises."
    )
    stage_col = VERMILION
  else:
    stage_txt = (
        "STEP 4 (OUTPUT): New car (+c*) couples at rear while bow jib-crane "
        f"spikes fresh iron track (E{_sub('new')}) ahead."
    )
    stage_col = VERDIGRIS

  parts.append(
      f'<rect x="28" y="46" width="{w - 56}" height="24" fill="#faf3e3" '
      f'stroke="{stage_col}" stroke-width="1.0"/>'
      f'<text x="{w // 2}" y="62" text-anchor="middle" class="t" '
      f'font-size="10.8" fill="{stage_col}" font-weight="bold">'
      f"{stage_txt}</text>"
  )

  # Track bed: solid spiked rail up to bow, bare surveyed ground ahead
  track_y = 286
  rail_end_x = 590.0
  parts.append(
      f'<line x1="26" y1="{track_y}" x2="{rail_end_x:.0f}" y2="{track_y}" '
      f'stroke="{INK}" stroke-width="2.2"/>'
      f'<line x1="26" y1="{track_y + 4}" x2="{rail_end_x:.0f}" '
      f'y2="{track_y + 4}" stroke="{INK}" stroke-width="0.9"/>'
      f'<line x1="{rail_end_x:.0f}" y1="{track_y + 2}" x2="{w - 26}" '
      f'y2="{track_y + 2}" stroke="{VERDIGRIS}" stroke-width="1.2" '
      f'stroke-dasharray="4,4" opacity="0.75"/>'
  )
  sleeper_off = (t * 144.0) % 18.0
  sx_pos = 34.0 - sleeper_off
  while sx_pos < rail_end_x:
    if sx_pos >= 28:
      parts.append(
          f'<line x1="{sx_pos:.1f}" y1="{track_y}" '
          f'x2="{sx_pos - 3:.1f}" y2="{track_y + 9}" '
          f'stroke="{INK}" stroke-width="1.2"/>'
      )
    sx_pos += 18.0

  base_y = 220.0 + bob

  # Newly forged car (+c*) emerging behind Auto-Forge & latching onto rear
  if t < 0.50:
    rear_p = 0.0
  elif t < 0.88:
    rear_p = (t - 0.50) / 0.38
  else:
    rear_p = 1.0
  new_car_x = 42.0 + (1.0 - rear_p) * 18.0
  new_op = 0.30 + 0.70 * rear_p
  dash_car = "" if rear_p > 0.75 else 'stroke-dasharray="4,2.5"'
  parts.append(
      f'<rect x="{new_car_x:.1f}" y="{base_y + 8:.1f}" width="64" height="44" '
      f'fill="#dae4d6" fill-opacity="{new_op * 0.85:.2f}" '
      f'stroke="{VERDIGRIS}" stroke-width="1.5" {dash_car}/>'
      f'<text x="{new_car_x + 32:.1f}" y="{base_y + 28:.1f}" '
      f'text-anchor="middle" class="t" font-size="11.5" font-weight="bold" '
      f'fill="{VERDIGRIS}">+ c*</text>'
      f'<text x="{new_car_x + 32:.1f}" y="{base_y + 42:.1f}" '
      f'text-anchor="middle" class="m" font-size="8.2">New Car</text>'
      f'<text x="74" y="315" text-anchor="middle" class="m" '
      f'font-size="9.5" fill="{VERDIGRIS}">Coupled Rear</text>'
  )
  parts.append(_spoked_wheel(new_car_x + 15, track_y - 8, 7.5, wheel_ang))
  parts.append(_spoked_wheel(new_car_x + 49, track_y - 8, 7.5, wheel_ang))

  # Rear coupler latch closing between +c* and Auto-Forge (c_F)
  parts.append(
      f'<line x1="{new_car_x + 64:.1f}" y1="{base_y + 34:.1f}" '
      f'x2="132" y2="{base_y + 34:.1f}" stroke="{VERDIGRIS}" '
      f'stroke-width="{2.2 if rear_p > 0.75 else 1.2}" '
      f'{"" if rear_p > 0.75 else "stroke-dasharray=\"2,2\""}/>'
  )

  # Main coupled cars: c_F (Auto-Forge), c_S (Memory Vault), c_M (Logic Mill)
  cars = [
      (
          132, 88, "c", "F", "Auto-Forge", "Casts valves, cars",
          "#edd8cf", VERMILION,
      ),
      (
          236, 82, "c", "S", "Memory Vault", "Punched route-cards",
          "#d7e2e4", PRUSSIAN,
      ),
      (334, 82, "c", "M", "Logic Mill", "Steers next switch", "#e6d8be", INK),
  ]
  # Solid iron couplers between c_F - c_S - c_M - Tender
  parts.append(
      f'<line x1="220" y1="{base_y + 34:.1f}" x2="432" y2="{base_y + 34:.1f}" '
      f'stroke="{INK}" stroke-width="2.4"/>'
  )

  for cx, cw, sym, sub_i, title, role, fill, acc in cars:
    parts.append(
        f'<rect x="{cx}" y="{base_y:.1f}" width="{cw}" height="52" '
        f'fill="{fill}" stroke="{acc}" stroke-width="1.7"/>'
        f'<rect x="{cx + 4}" y="{base_y + 4:.1f}" width="{cw - 8}" '
        f'height="7" fill="none" stroke="{acc}" stroke-width="0.65" '
        f'opacity="0.7"/>'
        f'<text x="{cx + cw / 2:.1f}" y="{base_y + 29:.1f}" '
        f'text-anchor="middle" class="t" font-size="14.5" font-weight="bold" '
        f'fill="{acc}">{sym}{_sub(sub_i)}</text>'
        f'<text x="{cx + cw / 2:.1f}" y="{base_y + 44:.1f}" '
        f'text-anchor="middle" class="m" font-size="8.0">{role}</text>'
        f'<text x="{cx + cw / 2:.1f}" y="315" text-anchor="middle" '
        f'class="t" font-size="9.8" font-weight="bold">{title}</text>'
    )
    parts.append(_spoked_wheel(cx + 18, track_y - 8.5, 8.0, wheel_ang))
    parts.append(_spoked_wheel(cx + cw - 18, track_y - 8.5, 8.0, wheel_ang))

  # Auto-Forge chimney & glowing furnace fire inside c3
  forge_heat = 0.4 + 0.6 * max(0.0, math.sin(tau - 0.9))
  parts.append(
      f'<rect x="142" y="{base_y - 12:.1f}" width="12" height="12" '
      f'fill="{INK}"/>'
      f'<circle cx="176" cy="{base_y + 24:.1f}" r="{13 + forge_heat * 5:.1f}" '
      f'fill="{VERMILION}" fill-opacity="{0.08 + 0.14 * forge_heat:.2f}" '
      f'stroke="{VERMILION}" stroke-width="1.0" '
      f'opacity="{0.35 + 0.55 * forge_heat:.2f}"/>'
  )

  # Coal Tender (432..468)
  parts.append(
      f'<rect x="432" y="{base_y + 8:.1f}" width="36" height="44" '
      f'fill="#efe4ce" stroke="{INK}" stroke-width="1.5"/>'
      f'<path d="M435,{base_y + 8:.1f} Q450,{base_y - 3:.1f} '
      f'465,{base_y + 8:.1f} Z" fill="{INK}" opacity="0.85"/>'
      f'<text x="450" y="315" text-anchor="middle" class="m" '
      f'font-size="9.2">Coal</text>'
  )
  parts.append(_spoked_wheel(442, track_y - 7.5, 7.0, wheel_ang))
  parts.append(_spoked_wheel(459, track_y - 7.5, 7.0, wheel_ang))

  # Steam Locomotive Engine (472..574)
  lx = 472.0
  parts.append(
      f'<rect x="{lx}" y="{base_y - 18:.1f}" width="32" height="70" '
      f'fill="#efe4ce" stroke="{INK}" stroke-width="1.7"/>'
      f'<rect x="{lx + 6}" y="{base_y - 8:.1f}" width="17" height="16" '
      f'fill="{PAPER_BG}" stroke="{INK}" stroke-width="1.0"/>'
      f'<line x1="{lx - 3}" y1="{base_y - 18:.1f}" '
      f'x2="{lx + 36}" y2="{base_y - 18:.1f}" '
      f'stroke="{INK}" stroke-width="2.5"/>'
      f'<rect x="{lx + 32}" y="{base_y + 4:.1f}" width="66" height="44" '
      f'fill="#e9dcc2" stroke="{INK}" stroke-width="1.7"/>'
      f'<line x1="{lx + 52}" y1="{base_y + 4:.1f}" '
      f'x2="{lx + 52}" y2="{base_y + 48:.1f}" '
      f'stroke="{BRASS}" stroke-width="1.6"/>'
      f'<line x1="{lx + 74}" y1="{base_y + 4:.1f}" '
      f'x2="{lx + 74}" y2="{base_y + 48:.1f}" '
      f'stroke="{BRASS}" stroke-width="1.6"/>'
      # Steam dome
      f'<path d="M{lx + 54},{base_y + 4:.1f} '
      f'Q{lx + 63},{base_y - 13:.1f} {lx + 72},{base_y + 4:.1f} Z" '
      f'fill="#d9c292" stroke="{INK}" stroke-width="1.2"/>'
      # Smokestack
      f'<polygon points="{lx + 80},{base_y + 4:.1f} '
      f'{lx + 77},{base_y - 24:.1f} {lx + 93},{base_y - 24:.1f} '
      f'{lx + 90},{base_y + 4:.1f}" fill="{INK}"/>'
      # Cowcatcher
      f'<polygon points="{lx + 98},{base_y + 28:.1f} '
      f'{lx + 118},{base_y + 58:.1f} {lx + 98},{base_y + 58:.1f}" '
      f'fill="none" stroke="{INK}" stroke-width="1.4"/>'
      f'<text x="{lx + 50:.1f}" y="315" text-anchor="middle" class="t" '
      f'font-size="9.8" font-weight="bold">'
      f'Steam Engine (Φ{_sub("t")})</text>'
  )
  dw1_x, dw2_x, dw_y = lx + 17, lx + 48, track_y - 11.5
  parts.append(_spoked_wheel(dw1_x, dw_y, 11.0, wheel_ang))
  parts.append(_spoked_wheel(dw2_x, dw_y, 11.0, wheel_ang))
  parts.append(_spoked_wheel(lx + 82, track_y - 7.5, 7.0, wheel_ang))
  cdx, cdy = math.cos(wheel_ang) * 5.4, math.sin(wheel_ang) * 5.4
  parts.append(
      f'<line x1="{dw1_x + cdx:.1f}" y1="{dw_y + cdy:.1f}" '
      f'x2="{dw2_x + cdx:.1f}" y2="{dw_y + cdy:.1f}" '
      f'stroke="{VERMILION}" stroke-width="2.0"/>'
      f'<line x1="{dw2_x + cdx:.1f}" y1="{dw_y + cdy:.1f}" '
      f'x2="{lx + 92:.1f}" y2="{dw_y:.1f}" '
      f'stroke="{INK}" stroke-width="1.6"/>'
  )

  # PHYSICAL BOW TRACK-LAYING JIB-CRANE bolted to Locomotive Front!
  drop_p = (t * 2.0) % 1.0
  rail_drop_y = (base_y + 26.0) + drop_p * (track_y - (base_y + 28.0))
  parts.append(
      f'<line x1="{lx + 96}" y1="{base_y + 10:.1f}" '
      f'x2="664" y2="{base_y - 16:.1f}" stroke="{INK}" stroke-width="2.0"/>'
      f'<line x1="{lx + 96}" y1="{base_y + 22:.1f}" '
      f'x2="664" y2="{base_y - 16:.1f}" stroke="{INK}" stroke-width="1.1"/>'
      f'<circle cx="664" cy="{base_y - 16:.1f}" r="3.2" fill="{BRASS}" '
      f'stroke="{INK}" stroke-width="0.9"/>'
      # Hoist cable lowering a fresh iron rail section onto the sleepers
      f'<line x1="664" y1="{base_y - 13:.1f}" x2="664" y2="{rail_drop_y:.1f}" '
      f'stroke="{INK}" stroke-width="1.0" stroke-dasharray="2.5,2"/>'
      f'<rect x="634" y="{rail_drop_y:.1f}" width="52" height="4.5" '
      f'fill="{VERDIGRIS}" stroke="{INK}" stroke-width="0.8"/>'
      f'<text x="646" y="{base_y - 26:.1f}" text-anchor="middle" class="t" '
      f'font-size="9.2" font-weight="bold" fill="{VERDIGRIS}">'
      f"Bow Rail-Crane</text>"
      f'<text x="646" y="315" text-anchor="middle" class="m" '
      f'font-size="9.2" fill="{VERDIGRIS}">Spikes New Rail</text>'
  )

  # PHYSICAL OVERHEAD STEEL ROOF GANTRY RAIL (c3 -> Engine)
  gantry_y = 176.0
  parts.append(
      f'<line x1="168" y1="{gantry_y}" x2="538" y2="{gantry_y}" '
      f'stroke="{INK}" stroke-width="2.2"/>'
      f'<line x1="168" y1="{gantry_y + 4}" x2="538" y2="{gantry_y + 4}" '
      f'stroke="{INK}" stroke-width="0.9"/>'
  )
  # Vertical iron stanchions bolting gantry rail to each car roof
  for sx_st, top_car_y in [
      (176, base_y),
      (277, base_y),
      (375, base_y),
      (488, base_y - 18),
  ]:
    parts.append(
        f'<line x1="{sx_st}" y1="{gantry_y + 4}" x2="{sx_st}" '
        f'y2="{top_car_y:.1f}" stroke="{INK}" stroke-width="1.5"/>'
    )

  # Animated Wheeled Gantry Trolley carrying forged brass valve left -> right!
  if 0.36 <= t <= 0.84:
    tr_p = (t - 0.36) / 0.48
    trolley_x = 180.0 + tr_p * (534.0 - 180.0)
    hoist_drop = 0.0 if tr_p < 0.85 else ((tr_p - 0.85) / 0.15) * 20.0
    parts.append(
        f'<rect x="{trolley_x - 13:.1f}" y="{gantry_y - 8:.1f}" '
        f'width="26" height="8" fill="{VERMILION}" stroke="{INK}" '
        f'stroke-width="1.0"/>'
        f'<circle cx="{trolley_x - 7:.1f}" cy="{gantry_y:.1f}" r="2.6" '
        f'fill="{BRASS}" stroke="{INK}" stroke-width="0.8"/>'
        f'<circle cx="{trolley_x + 7:.1f}" cy="{gantry_y:.1f}" r="2.6" '
        f'fill="{BRASS}" stroke="{INK}" stroke-width="0.8"/>'
        # Suspended brass valve crate
        f'<line x1="{trolley_x:.1f}" y1="{gantry_y + 4:.1f}" '
        f'x2="{trolley_x:.1f}" y2="{gantry_y + 14 + hoist_drop:.1f}" '
        f'stroke="{VERMILION}" stroke-width="1.1"/>'
        f'<rect x="{trolley_x - 7:.1f}" y="{gantry_y + 14 + hoist_drop:.1f}" '
        f'width="14" height="10" fill="#d9a84e" stroke="{VERMILION}" '
        f'stroke-width="1.1"/>'
    )

  # Gantry explanation label above rail
  parts.append(
      f'<line x1="210" y1="154" x2="495" y2="154" stroke="{VERMILION}" '
      f'stroke-width="1.2" stroke-dasharray="5,3" marker-end="url(#arrRed)"/>'
      f'<text x="352" y="146" text-anchor="middle" class="t" '
      f'font-size="10.2" font-weight="bold" fill="{VERMILION}">'
      f"Overhead Steel Roof Gantry: Hoists Forged Valves Forward (ℜ → Φ"
      f'{_sub("t")})</text>'
  )

  # PHYSICAL UNDER-CHASSIS BRASS PNEUMATIC LOG TUBE (Engine -> Auto-Forge)
  pipe_y = 335.0
  parts.append(
      f'<rect x="172" y="{pipe_y - 3}" width="320" height="6" fill="#d7e2e4" '
      f'stroke="{PRUSSIAN}" stroke-width="1.0"/>'
      f'<line x1="478" y1="{pipe_y + 15}" x2="184" y2="{pipe_y + 15}" '
      f'stroke="{PRUSSIAN}" stroke-width="1.2" stroke-dasharray="4,3" '
      f'marker-end="url(#arrBlue)"/>'
      f'<text x="332" y="{pipe_y + 29}" text-anchor="middle" class="t" '
      f'font-size="10.0" font-weight="bold" fill="{PRUSSIAN}">'
      f"Under-Chassis Pneumatic Tube: Blows Route-Log Capsules Back to Forge "
      f'(ℋ{_sub("t")})</text>'
  )
  # Moving pneumatic capsules flowing right -> left inside the pipe
  for cap_k in range(3):
    cap_p = (t * 1.5 + cap_k / 3.0) % 1.0
    cap_x = 486.0 - cap_p * 308.0
    parts.append(
        f'<rect x="{cap_x - 6:.1f}" y="{pipe_y - 2.2:.1f}" width="12" '
        f'height="4.4" rx="2" fill="{PRUSSIAN}"/>'
    )

  # Steam wisps rising from locomotive smokestack
  for k in range(5):
    p = (t * 2.0 + k / 5.0) % 1.0
    sx = (lx + 84) - p * 84.0
    sy = (base_y - 28.0) - p * 56.0
    sr = 4.0 + p * 10.5
    op = max(0.0, (1.0 - p) * 0.58)
    parts.append(
        f'<circle cx="{sx:.1f}" cy="{sy:.1f}" r="{sr:.1f}" '
        f'fill="#faf4e8" fill-opacity="{op:.2f}" '
        f'stroke="{INK_MUTED}" stroke-width="0.8" stroke-opacity="{op:.2f}"/>'
    )

  # Brass Efficiency Dial (ticks upward smoothly when valve arrives!)
  eta_val = 1.00 + 0.85 * (0.5 - 0.5 * math.cos(tau - 0.6))
  dial_cx, dial_cy, dial_r = 78, 122, 31
  needle_ang = math.pi * 0.85 + (eta_val - 1.0) * 1.45
  nx = dial_cx + math.cos(needle_ang) * (dial_r - 7)
  ny = dial_cy + math.sin(needle_ang) * (dial_r - 7)
  parts.append(
      f'<circle cx="{dial_cx}" cy="{dial_cy}" r="{dial_r}" '
      f'fill="#faf3e3" stroke="{INK}" stroke-width="1.5"/>'
      f'<circle cx="{dial_cx}" cy="{dial_cy}" r="{dial_r - 3.5}" '
      f'fill="none" stroke="{BRASS}" stroke-width="0.7"/>'
      f'<line x1="{dial_cx}" y1="{dial_cy}" x2="{nx:.1f}" y2="{ny:.1f}" '
      f'stroke="{VERMILION}" stroke-width="1.9"/>'
      f'<circle cx="{dial_cx}" cy="{dial_cy}" r="2.6" fill="{INK}"/>'
      f'<text x="{dial_cx}" y="{dial_cy + 16}" text-anchor="middle" '
      f'class="t" font-size="9.5" font-weight="bold">η={eta_val:.2f}×</text>'
      f'<text x="{dial_cx}" y="{dial_cy + 43}" text-anchor="middle" '
      f'class="m" font-size="8.6">Engine Efficiency</text>'
  )

  parts.append(
      f'<text x="{w // 2}" y="{h - 18}" text-anchor="middle" class="m" '
      f'font-size="9.2" font-style="italic">'
      f"Closed Thermodynamic Loop: Inputs (Coal + Route-Logs) → Forge → "
      f"Outputs (Stronger Engine + New Car + New Track)</text></svg>"
  )
  return "".join(parts)


def render_plate_2_frame(frame_idx: int, total_frames: int) -> str:
  """Renders Plate II: Forward causal sequence of rail-graph plasticity.

  No reverse-physics rewinding: every rail builds forward cleanly, heavy
  traffic bolts in a second parallel rail, and unused spurs corrode & vanish,
  with a crisp fade-reset at the end of the cycle.

  Args:
    frame_idx: Zero-based frame index.
    total_frames: Total number of frames in the cycle.

  Returns:
    Complete SVG document string for this frame.
  """
  w, h = 720, 410
  t = frame_idx / total_frames

  parts = [
      _svg_header(
          w,
          h,
          f'PLATE II. — PLASTIC RAIL-GRAPH TOPOLOGY (G{_sub("t")})',
      )
  ]

  nodes = {
      "v0": (68, 224),
      "v1": (200, 224),
      "v2": (362, 132),
      "v3": (372, 228),
      "v4": (346, 316),
      "v5": (572, 142),
      "v6": (582, 286),
  }

  # Cycle phase text
  if t < 0.30:
    phase = (
        "1. SWITCH DECISION: At Signal-Box v1, Logic Mill weighs track "
        "strength &amp; coal barometers (72% North · 25% East · 3% South)."
    )
    p_col = INK
  elif t < 0.62:
    phase = (
        "2. REINFORCE &amp; SURVEY: Heavy traffic bolts a Double-Track north; "
        "a Vanguard Scout spikes fresh iron into Uncharted Terrain."
    )
    p_col = VERDIGRIS
  else:
    phase = (
        "3. PRUNE IDLE IRON: Zero traffic reaches barren spur v1→v4, so its "
        "weight decays below ε and the rail rusts away."
    )
    p_col = VERMILION

  parts.append(
      f'<rect x="28" y="46" width="{w - 56}" height="24" fill="#faf3e3" '
      f'stroke="{p_col}" stroke-width="1.0"/>'
      f'<text x="{w // 2}" y="62" text-anchor="middle" class="t" '
      f'font-size="10.4" fill="{p_col}" font-weight="bold">{phase}</text>'
  )

  # Uncharted frontier line & labeled resource seams
  parts.append(
      f'<line x1="510" y1="78" x2="510" y2="352" stroke="{INK}" '
      f'stroke-width="0.9" stroke-dasharray="5,4" opacity="0.45"/>'
      f'<text x="606" y="94" text-anchor="middle" class="m" '
      f'font-size="10.5" font-style="italic">Uncharted Frontier</text>'
      # North Rich Seam around v5
      f'<circle cx="572" cy="142" r="44" fill="{BRASS}" fill-opacity="0.09" '
      f'stroke="{BRASS}" stroke-width="0.85" opacity="0.5"/>'
      f'<circle cx="572" cy="142" r="26" fill="none" stroke="{BRASS}" '
      f'stroke-width="0.9" opacity="0.55"/>'
      f'<text x="572" y="198" text-anchor="middle" class="m" '
      f'font-size="9.0" font-style="italic">Rich Coal Seam</text>'
      # South-East New Seam around v6
      f'<circle cx="582" cy="286" r="42" fill="{VERDIGRIS}" '
      f'fill-opacity="0.08" stroke="{VERDIGRIS}" stroke-width="0.85" '
      f'opacity="0.45"/>'
      f'<circle cx="582" cy="286" r="24" fill="none" stroke="{VERDIGRIS}" '
      f'stroke-width="0.9" opacity="0.5"/>'
      f'<text x="582" y="340" text-anchor="middle" class="m" '
      f'font-size="9.0" font-style="italic">Newly Discovered Seam</text>'
  )

  # Strictly forward causal progression (smooth fade reset only in last 8%)
  reset_fade = 1.0 if t < 0.92 else max(0.0, (1.0 - t) / 0.08)
  double_p = max(0.0, min(1.0, (t - 0.28) / 0.25)) * reset_fade
  lay_p = max(0.0, min(1.0, (t - 0.16) / 0.56))
  rust_w = max(0.08, 0.85 - t * 0.82)

  def _draw_track(
      a: str, b: str, stroke: str, width: float, double_amt: float = 0.0
  ) -> None:
    x1, y1 = nodes[a]
    x2, y2 = nodes[b]
    dx, dy = x2 - x1, y2 - y1
    dist = math.hypot(dx, dy)
    nx, ny = -dy / dist, dx / dist
    if double_amt > 0.15:
      off = 2.4 * double_amt
      parts.append(
          f'<line x1="{x1 + nx * off:.1f}" y1="{y1 + ny * off:.1f}" '
          f'x2="{x2 + nx * off:.1f}" y2="{y2 + ny * off:.1f}" '
          f'stroke="{stroke}" stroke-width="{width:.1f}"/>'
          f'<line x1="{x1 - nx * off:.1f}" y1="{y1 - ny * off:.1f}" '
          f'x2="{x2 - nx * off:.1f}" y2="{y2 - ny * off:.1f}" '
          f'stroke="{stroke}" stroke-width="{width * 0.85:.1f}" '
          f'opacity="{min(1.0, double_amt):.2f}"/>'
      )
    else:
      parts.append(
          f'<line x1="{x1}" y1="{y1}" x2="{x2}" y2="{y2}" '
          f'stroke="{stroke}" stroke-width="{width:.1f}"/>'
      )

  _draw_track("v0", "v1", INK, 2.2)
  _draw_track("v1", "v2", INK, 1.9 + double_p * 0.6, double_amt=double_p)
  _draw_track("v2", "v5", INK, 1.9 + double_p * 0.6, double_amt=double_p)
  _draw_track("v1", "v3", INK, 1.6)
  _draw_track("v3", "v5", INK, 1.1)

  # Rusting southern spur v1 -> v4
  rust_op = max(0.0, min(0.95, rust_w * 1.15)) if t < 0.84 else 0.08
  rust_label = (
      "Pruned (w &lt; ε)" if rust_w < 0.25 else f"Rusting Spur (w={rust_w:.2f})"
  )
  parts.append(
      f'<line x1="{nodes["v1"][0]}" y1="{nodes["v1"][1]}" '
      f'x2="{nodes["v4"][0]}" y2="{nodes["v4"][1]}" '
      f'stroke="{VERMILION}" stroke-width="1.3" stroke-dasharray="3,4" '
      f'opacity="{rust_op:.2f}"/>'
      f'<text x="272" y="308" text-anchor="middle" class="t" font-size="9.5" '
      f'font-style="italic" fill="{VERMILION}" '
      f'opacity="{max(0.35, rust_op):.2f}">{rust_label}</text>'
  )

  # Vanguard frontier track laying strictly forward from v3 -> v6
  x3, y3 = nodes["v3"]
  x6, y6 = nodes["v6"]
  fx = x3 + (x6 - x3) * lay_p
  fy = y3 + (y6 - y3) * lay_p
  if lay_p > 0.02:
    parts.append(
        f'<line x1="{x3}" y1="{y3}" x2="{fx:.1f}" y2="{fy:.1f}" '
        f'stroke="{VERDIGRIS}" stroke-width="2.1" stroke-dasharray="6,3"/>'
        f'<text x="468" y="280" text-anchor="middle" class="t" '
        f'font-size="9.8" font-weight="bold" fill="{VERDIGRIS}">'
        f'New Iron Laid (E{_sub("new")})</text>'
    )

  # Plain-English + math probability callouts at Switch v1
  p12 = int(round(62 + double_p * 16))
  p13 = int(round(30 - double_p * 10))
  p14 = 100 - p12 - p13
  main_lbl = (
      "Double-Track Mainline (+38% Speed)"
      if double_p > 0.35
      else "Single Track (Reinforcing…)"
  )
  parts.append(
      f'<rect x="228" y="144" width="112" height="19" fill="{PAPER_BG}" '
      f'stroke="{INK}" stroke-width="0.9"/>'
      f'<text x="284" y="157" text-anchor="middle" class="t" '
      f'font-size="9.4" font-weight="bold">'
      f'Π{_sub("12")} = {p12}% (Rich)</text>'
      f'<rect x="248" y="216" width="96" height="18" fill="{PAPER_BG}" '
      f'stroke="{VERDIGRIS}" stroke-width="0.8"/>'
      f'<text x="296" y="228" text-anchor="middle" class="t" '
      f'font-size="9.0" fill="{VERDIGRIS}">'
      f'Π{_sub("13")} = {p13}% (Survey)</text>'
      f'<text x="468" y="122" text-anchor="middle" class="t" '
      f'font-size="10.0" font-weight="bold">{main_lbl}</text>'
      f'<text x="234" y="274" class="m" font-size="9.0" fill="{VERMILION}">'
      f'Π{_sub("14")}={p14}%</text>'
  )

  # Vertices
  for name, (vx, vy) in nodes.items():
    if name == "v6" and lay_p < 0.94:
      parts.append(
          f'<circle cx="{vx}" cy="{vy}" r="8" fill="none" '
          f'stroke="{VERDIGRIS}" stroke-width="1.3" stroke-dasharray="3,2" '
          f'opacity="0.65"/>'
      )
    elif name == "v1":
      parts.append(
          f'<circle cx="{vx}" cy="{vy}" r="11" fill="#f3e5c7" '
          f'stroke="{INK}" stroke-width="1.8"/>'
          f'<circle cx="{vx}" cy="{vy}" r="3.4" fill="{VERMILION}"/>'
      )
    else:
      op = max(0.18, rust_op) if name == "v4" else 1.0
      parts.append(
          f'<circle cx="{vx}" cy="{vy}" r="8.2" fill="{PAPER_BG}" '
          f'stroke="{INK}" stroke-width="1.5" opacity="{op:.2f}"/>'
          f'<circle cx="{vx}" cy="{vy}" r="2.2" fill="{INK}" '
          f'opacity="{op:.2f}"/>'
      )
    sub_n = name[1:]
    parts.append(
        f'<text x="{vx}" y="{vy + 21}" text-anchor="middle" class="t" '
        f'font-size="11" font-weight="bold">v{_sub(sub_n)}</text>'
    )

  # Express Markov Train rolling along high-probability route v0->v1->v2->v5
  path_pts = [nodes["v0"], nodes["v1"], nodes["v2"], nodes["v5"]]
  seg_lens = [
      math.hypot(
          path_pts[i + 1][0] - path_pts[i][0],
          path_pts[i + 1][1] - path_pts[i][1],
      )
      for i in range(len(path_pts) - 1)
  ]
  total_len = sum(seg_lens)

  def _sample(dist_px: float) -> tuple[float, float, float]:
    d = max(0.0, min(total_len, dist_px))
    acc = 0.0
    for i, sl in enumerate(seg_lens):
      if acc + sl >= d or i == len(seg_lens) - 1:
        u = (d - acc) / max(1e-6, sl)
        x = path_pts[i][0] + (path_pts[i + 1][0] - path_pts[i][0]) * u
        y = path_pts[i][1] + (path_pts[i + 1][1] - path_pts[i][1]) * u
        ang = math.degrees(
            math.atan2(
                path_pts[i + 1][1] - path_pts[i][1],
                path_pts[i + 1][0] - path_pts[i][0],
            )
        )
        return x, y, ang
      acc += sl
    return path_pts[-1][0], path_pts[-1][1], 0.0

  # Run two smooth express passes across the cycle so reinforcement feels earned
  head_d = ((t * 1.45) % 1.0) * (total_len + 60.0)
  for idx, code in enumerate(["E", "M", "S", "F"]):
    cd = head_d - idx * 17.0
    if 0.0 <= cd <= total_len:
      tx, ty, tang = _sample(cd)
      if code == "E":
        parts.append(
            f'<g transform="translate({tx:.1f},{ty:.1f}) rotate({tang:.1f})">'
            f'<polygon points="8,-5 14,0 8,5" fill="{BRASS}" '
            f'stroke="{INK}" stroke-width="1"/>'
            f'<rect x="-9" y="-5.5" width="17" height="11" fill="{INK}"/>'
            f'<circle cx="4" cy="0" r="2.3" fill="{VERMILION}" '
            f'stroke="{PAPER_BG}" stroke-width="0.8"/>'
            "</g>"
        )
      else:
        cfill, cacc = CAR_COLORS[code]
        parts.append(
            f'<g transform="translate({tx:.1f},{ty:.1f}) rotate({tang:.1f})">'
            f'<rect x="-6.5" y="-4.8" width="13" height="9.6" '
            f'fill="{cfill}" stroke="{cacc}" stroke-width="1.3"/>'
            "</g>"
        )

  # Vanguard Track-Laying Scout advancing from v1 -> v3 -> frontier tip (fx,fy)
  if t < 0.16:
    sp = t / 0.16
    sx_tr = nodes["v1"][0] + (x3 - nodes["v1"][0]) * sp
    sy_tr = nodes["v1"][1] + (y3 - nodes["v1"][1]) * sp
    sang = math.degrees(math.atan2(y3 - nodes["v1"][1], x3 - nodes["v1"][0]))
  else:
    sx_tr, sy_tr = fx, fy
    sang = math.degrees(math.atan2(y6 - y3, x6 - x3))
  parts.append(
      f'<g transform="translate({sx_tr:.1f},{sy_tr:.1f}) rotate({sang:.1f})">'
      f'<polygon points="6,-4 11,0 6,4" fill="{BRASS}" '
      f'stroke="{INK}" stroke-width="0.8"/>'
      f'<rect x="-8" y="-4.8" width="14" height="9.6" '
      f'fill="{VERDIGRIS}" stroke="{INK}" stroke-width="1.1"/>'
      f'<circle cx="2" cy="0" r="2" fill="{PAPER_BG}"/>'
      "</g>"
  )

  parts.append(
      f'<text x="{w // 2}" y="{h - 18}" text-anchor="middle" class="m" '
      f'font-size="9.2" font-style="italic">'
      f"Eqs. (2) &amp; (3): Productive trade arteries grow stronger while "
      f"dead ends rust away &amp; scouts expand the map</text></svg>"
  )
  return "".join(parts)


def _eval_polyline(
    pts: list[tuple[float, float]], dist_px: float
) -> tuple[float, float, float]:
  """Evaluates (x, y, angle_deg) at exact arc-length along a track polyline.

  Args:
    pts: Ordered list of (x, y) control vertices along a steel track.
    dist_px: Distance in pixels from the start of the polyline.

  Returns:
    Tuple of (x, y, heading_degrees).
  """
  lens = [
      math.hypot(pts[i + 1][0] - pts[i][0], pts[i + 1][1] - pts[i][1])
      for i in range(len(pts) - 1)
  ]
  total = sum(lens)
  d = max(0.0, min(total, dist_px))
  acc = 0.0
  for i, sl in enumerate(lens):
    if acc + sl >= d or i == len(lens) - 1:
      u = (d - acc) / max(1e-6, sl)
      x = pts[i][0] + (pts[i + 1][0] - pts[i][0]) * u
      y = pts[i][1] + (pts[i + 1][1] - pts[i][1]) * u
      ang = math.degrees(
          math.atan2(pts[i + 1][1] - pts[i][1], pts[i + 1][0] - pts[i][0])
      )
      return x, y, ang
    acc += sl
  return pts[-1][0], pts[-1][1], 0.0


def render_plate_3_frame(frame_idx: int, total_frames: int) -> str:
  """Renders Plate III: Physically realistic Classification Yard Fusion/Fission.

  Uses real parallel approach sidings converging through a western yard switch
  onto a central assembly track, and diverging through an eastern switch onto
  a mainline trunk and a northern scout branch. Every single wheel stays on
  actual steel rails across every frame.

  Args:
    frame_idx: Zero-based frame index.
    total_frames: Total frames in the loop.

  Returns:
    Complete SVG document string for this frame.
  """
  w, h = 720, 410
  t = frame_idx / total_frames

  parts = [
      _svg_header(
          w,
          h,
          "PLATE III. — CLASSIFICATION YARD COMPOSITION",
      )
  ]

  # Realistic Classification Yard Track Geometry (all wheels stay on rails):
  # North Siding -> Merge Switch (245,224) -> Assembly -> Split -> East Trunk
  north_to_east = [(34, 152), (175, 152), (245, 224), (475, 224), (688, 224)]
  # South Siding -> Merge Switch (245,224) -> Assembly -> Split -> NE Spur
  south_to_spur = [(34, 296), (175, 296), (245, 224), (475, 224), (674, 118)]

  def _poly_len(pts: list[tuple[float, float]]) -> float:
    return sum(
        math.hypot(pts[i + 1][0] - pts[i][0], pts[i + 1][1] - pts[i][1])
        for i in range(len(pts) - 1)
    )

  len_a = _poly_len(north_to_east)
  len_b = _poly_len(south_to_spur)

  # Phase timing:
  # 0.00..0.34: Train A (North Siding) & Train B (South Siding) converge.
  # 0.34..0.58: Train B locks behind Train A -> Unified 5-Car Consist + Horizon.
  # 0.58..1.00: Grand Express continues East while Scout uncouples NE.
  if t < 0.34:
    p_txt = (
        "1. CONVERGENCE: Two specialist trains enter the Classification Yard "
        "on separate approach sidings."
    )
    p_col = INK
  elif t < 0.58:
    p_txt = (
        "2. COUPLING (⊕ FUSION): Train B locks onto Train A — "
        "shared logs expand sensory horizon (dim 𝒞: 3 → 5)."
    )
    p_col = BRASS
  else:
    p_txt = (
        "3. SHUNTING (⊖ FISSION): At the Split Switch, the Express heads "
        "East while the Scout uncouples North-East."
    )
    p_col = VERDIGRIS

  parts.append(
      f'<rect x="28" y="46" width="{w - 56}" height="24" fill="#faf3e3" '
      f'stroke="{p_col}" stroke-width="1.0"/>'
      f'<text x="{w // 2}" y="62" text-anchor="middle" class="t" '
      f'font-size="9.6" fill="{p_col}" font-weight="bold">{p_txt}</text>'
  )

  # Yard Assembly Boundary Frame
  parts.append(
      f'<rect x="234" y="186" width="252" height="76" rx="8" '
      f'fill="#f2e4c4" fill-opacity="0.45" stroke="{BRASS}" '
      f'stroke-width="1.0" stroke-dasharray="5,3"/>'
      f'<text x="360" y="278" text-anchor="middle" class="t" '
      f'font-size="10.2" font-weight="bold">Central Assembly Track</text>'
      f'<text x="106" y="138" text-anchor="middle" class="m" '
      f'font-size="9.2">North Approach Siding</text>'
      f'<text x="106" y="316" text-anchor="middle" class="m" '
      f'font-size="9.2">South Approach Siding</text>'
      f'<text x="612" y="246" text-anchor="middle" class="m" '
      f'font-size="9.2">East Mainline Trunk</text>'
      f'<text x="606" y="108" text-anchor="middle" class="m" '
      f'font-size="9.2" fill="{VERDIGRIS}">Frontier Scout Branch</text>'
  )

  # Expanding Sensory Horizon Rings during Fusion (Phase 2)
  if 0.34 <= t <= 0.72:
    hp = (t - 0.34) / 0.38
    for mult in (1.0, 1.55, 2.1):
      rad = 26.0 + hp * 72.0 * mult
      op = max(0.0, (1.0 - hp * 0.75) * (0.55 / mult))
      parts.append(
          f'<circle cx="360" cy="224" r="{rad:.1f}" fill="none" '
          f'stroke="{BRASS}" stroke-width="1.4" stroke-dasharray="5,3" '
          f'opacity="{op:.2f}"/>'
      )
    if hp < 0.78:
      parts.append(
          f'<text x="360" y="128" text-anchor="middle" class="t" '
          f'font-size="10.5" font-weight="bold" fill="{BRASS}">'
          f"Coupled Mind: Expanded Perceptual Horizon (𝒯"
          f'{_sub("A")} ⊕ 𝒯{_sub("B")})</text>'
      )

  # Draw all steel tracks cleanly
  def _draw_poly(pts: list[tuple[float, float]], col: str = INK) -> None:
    d_str = " ".join(
        f'{"M" if i == 0 else "L"}{x},{y}' for i, (x, y) in enumerate(pts)
    )
    parts.append(
        f'<path d="{d_str}" fill="none" stroke="{col}" stroke-width="2.4"/>'
    )

  _draw_poly(north_to_east, INK)
  _draw_poly(south_to_spur, INK)

  # Yard Switch-Boxes (labels cleanly below switch points to avoid trains)
  for sx_sw, lbl in [(245, "Merge Switch"), (475, "Split Switch")]:
    parts.append(
        f'<circle cx="{sx_sw}" cy="224" r="7.5" fill="#faf3e3" '
        f'stroke="{INK}" stroke-width="1.6"/>'
        f'<circle cx="{sx_sw}" cy="224" r="2.6" fill="{VERMILION}"/>'
        f'<text x="{sx_sw}" y="246" text-anchor="middle" class="m" '
        f'font-size="8.6" font-weight="bold">{lbl}</text>'
    )

  def _draw_consist_on_track(
      pts: list[tuple[float, float]],
      head_d: float,
      cars: list[str],
      has_engine: bool,
      label: str,
      label_dy: float = -16.0,
      label_col: str = INK,
  ) -> None:
    total = _poly_len(pts)
    spacing = 18.0
    offset_start = 0
    if has_engine:
      if 0.0 <= head_d <= total:
        hx, hy, hang = _eval_polyline(pts, head_d)
        parts.append(
            f'<g transform="translate({hx:.1f},{hy:.1f}) rotate({hang:.1f})">'
            f'<polygon points="8,-5 14,0 8,5" fill="{BRASS}" '
            f'stroke="{INK}" stroke-width="1"/>'
            f'<rect x="-9" y="-5.5" width="17" height="11" fill="{INK}"/>'
            f'<circle cx="4" cy="0" r="2.2" fill="{VERMILION}" '
            f'stroke="{PAPER_BG}" stroke-width="0.7"/>'
            "</g>"
        )
        if label:
          parts.append(
              f'<text x="{hx:.1f}" y="{hy + label_dy:.1f}" '
              f'text-anchor="middle" class="t" font-size="9.5" '
              f'font-weight="bold" fill="{label_col}">{label}</text>'
          )
      offset_start = 1

    for idx, code in enumerate(cars):
      cd = head_d - (idx + offset_start) * spacing
      if 0.0 <= cd <= total:
        cx_c, cy_c, cang = _eval_polyline(pts, cd)
        cfill, cacc = CAR_COLORS[code]
        parts.append(
            f'<g transform="translate({cx_c:.1f},{cy_c:.1f}) '
            f'rotate({cang:.1f})">'
            f'<rect x="-7" y="-5" width="14" height="10" '
            f'fill="{cfill}" stroke="{cacc}" stroke-width="1.4"/>'
            "</g>"
        )

  # Seamless continuous kinematics along the steel yard rails:
  # Train A = Engine + [M, S, F] (72px tail behind engine nose)
  # Train B = Engine + [V, R] (couples directly behind F at gap = 72px)
  if t < 0.34:
    p = t / 0.34
    d_a = 105.0 + p * (398.0 - 105.0)
    d_b = 75.0 + p * (314.0 - 75.0)
    _draw_consist_on_track(
        north_to_east, d_a, ["M", "S", "F"], True, "Train A (Mill+Store+Forge)",
        -16,
    )
    _draw_consist_on_track(
        south_to_spur, d_b, ["V", "R"], True, "Train B (Survey+Relay)", 22
    )
  elif t < 0.58:
    p = (t - 0.34) / 0.24
    d_a = 398.0 + p * 70.0
    gap = 84.0 - p * 12.0
    d_b = d_a - gap
    _draw_consist_on_track(
        north_to_east, d_a, ["M", "S", "F"], True, "Coupled Mind (5 Cars)",
        -16, BRASS,
    )
    _draw_consist_on_track(south_to_spur, d_b, ["V", "R"], True, "", 20)
  else:
    p = (t - 0.58) / 0.42
    d_east = 468.0 + p * (len_a - 438.0)
    d_scout = 396.0 + p * (len_b - 376.0)
    _draw_consist_on_track(
        north_to_east,
        d_east,
        ["M", "S", "F"],
        True,
        "Grand Express (η↑)",
        -16,
        VERMILION,
    )
    _draw_consist_on_track(
        south_to_spur,
        d_scout,
        ["V", "R"],
        True,
        "Vanguard Scout (⊖)",
        -15,
        VERDIGRIS,
    )

  parts.append(
      f'<text x="{w // 2}" y="{h - 18}" text-anchor="middle" class="m" '
      f'font-size="9.2" font-style="italic">'
      f"Conscious Modularity: Trains couple on assembly tracks to pool "
      f"memory &amp; logic, then split scouts onto new branches</text></svg>"
  )
  return "".join(parts)


def capture_engine_trajectory(
    preset: str = "twin_monads", num_frames: int = 72
) -> list[dict[str, Any]]:
  """Runs the real js/engine.js simulation in Node to collect snapshots.

  Args:
    preset: Preset identifier defined in js/engine.js.
    num_frames: Number of frames to capture across the run.

  Returns:
    List of JSON snapshot dictionaries emitted by MarkovTrainSimulation.
  """
  node_script = (
      "const E = require('./js/engine.js');"
      f"const s = new E.MarkovTrainSimulation({json.dumps(preset)});"
      "const frames = [];"
      f"for (let f = 0; f < {num_frames}; f++) {{"
      "  for (let k = 0; k < 14; k++) s.step(0.05);"
      "  frames.push(s.snapshot());"
      "}"
      "process.stdout.write(JSON.stringify(frames));"
  )
  proc = subprocess.run(
      ["node", "-e", node_script],
      cwd=str(PROJECT_ROOT),
      check=True,
      capture_output=True,
      text=True,
  )
  return json.loads(proc.stdout)


def render_plate_4_frame(snap: dict[str, Any]) -> str:
  """Renders an authentic js/engine.js simulation snapshot as an antique plate.

  Args:
    snap: Single snapshot dictionary from MarkovTrainSimulation.snapshot().

  Returns:
    Complete SVG document string for this snapshot.
  """
  w, h = 720, 450
  sx = w / 960.0
  sy = h / 600.0
  stats = snap["stats"]

  parts = [
      _svg_header(
          w, h, "PLATE IV. — ALPINE INLAND SEA SIMULATION"
      )
  ]

  # Faint graticule
  for gx in range(90, w - 30, 90):
    parts.append(
        f'<line x1="{gx}" y1="42" x2="{gx}" y2="{h - 40}" '
        f'stroke="{INK}" stroke-width="0.4" opacity="0.1"/>'
    )
  for gy in range(90, h - 40, 80):
    parts.append(
        f'<line x1="20" y1="{gy}" x2="{w - 20}" y2="{gy}" '
        f'stroke="{INK}" stroke-width="0.4" opacity="0.1"/>'
    )

  # Topographic coal/ether basins
  for b in snap["basins"]:
    bx, by, br = b["x"] * sx, b["y"] * sy, b["r"] * sx
    op = min(0.38, 0.14 + b["richness"] * 0.16)
    parts.append(
        f'<circle cx="{bx:.1f}" cy="{by:.1f}" r="{br:.1f}" '
        f'fill="{BRASS}" fill-opacity="{op * 0.35:.2f}" '
        f'stroke="{BRASS}" stroke-width="0.7" stroke-opacity="{op:.2f}"/>'
        f'<circle cx="{bx:.1f}" cy="{by:.1f}" r="{br * 0.58:.1f}" '
        f'fill="none" stroke="{BRASS}" stroke-width="0.7" '
        f'stroke-opacity="{op * 1.2:.2f}"/>'
    )

  # Hand-tinted lakes and alpine ranges (Eq. 7 conservation barriers)
  for ob in snap.get("obstacles", []):
    ox, oy = ob["x"] * sx, ob["y"] * sy
    orx, ory = ob["rx"] * sx, ob["ry"] * sy
    pts = ob.get("pts", [])
    if not pts:
      continue
    outer_pts = " ".join(
        f'{p["x"] * sx:.1f},{p["y"] * sy:.1f}' for p in pts
    )
    if ob["kind"] == "lake":
      inner_pts = " ".join(
          f'{ox + (p["x"] * sx - ox) * 0.88:.1f},'
          f'{oy + (p["y"] * sy - oy) * 0.88:.1f}'
          for p in pts
      )
      parts.append(
          f'<polygon points="{outer_pts}" fill="#8ebbc2" fill-opacity="0.48" '
          f'stroke="{PRUSSIAN}" stroke-width="1.35"/>'
          f'<polygon points="{inner_pts}" fill="none" stroke="{PRUSSIAN}" '
          f'stroke-width="0.65" opacity="0.48"/>'
          f'<text x="{ox:.1f}" y="{oy - 1:.1f}" text-anchor="middle" '
          f'font-family="Baskerville,Georgia,serif" font-size="10.2" '
          f'font-style="italic" font-weight="bold" fill="#173845">'
          f'{ob["name"]}</text>'
          f'<text x="{ox:.1f}" y="{oy + 10:.1f}" text-anchor="middle" '
          f'font-family="Baskerville,Georgia,serif" font-size="7.2" '
          f'fill="#173845" opacity="0.76">INLAND SEA</text>'
      )
    else:
      parts.append(
          f'<polygon points="{outer_pts}" fill="#bfa989" fill-opacity="0.34" '
          f'stroke="#4a3a2a" stroke-width="0.95" stroke-dasharray="3.5,2.5"/>'
      )
      peaks = [
          (-orx * 0.34, -ory * 0.10, 26.0, 22.0),
          (orx * 0.28, -ory * 0.14, 24.0, 20.0),
          (-orx * 0.03, -ory * 0.20, 34.0, 28.0),
          (orx * 0.14, ory * 0.18, 26.0, 20.0),
      ]
      for pdx, pdy, pw, ph in peaks:
        px, py = ox + pdx, oy + pdy
        hw = pw * 0.5
        top_y = py - ph * 0.62
        bot_y = py + ph * 0.38
        parts.append(
            f'<polygon points="{px:.1f},{top_y:.1f} '
            f'{px - hw:.1f},{bot_y:.1f} {px + 1.5:.1f},{bot_y:.1f}" '
            f'fill="#efe2c7" stroke="#3b2e22" stroke-width="0.8"/>'
            f'<polygon points="{px:.1f},{top_y:.1f} '
            f'{px + 1.5:.1f},{bot_y:.1f} {px + hw:.1f},{bot_y:.1f}" '
            f'fill="#6b5640" fill-opacity="0.58" stroke="#3b2e22" '
            f'stroke-width="0.8"/>'
        )
      parts.append(
          f'<text x="{ox:.1f}" y="{oy + ory * 0.62:.1f}" text-anchor="middle" '
          f'font-family="Baskerville,Georgia,serif" font-size="9.0" '
          f'font-style="italic" font-weight="bold" fill="#3b2e22">'
          f'{ob["name"]}</text>'
      )

  v_map = {v["id"]: v for v in snap["vertices"]}

  # Edges
  for e in snap["edges"]:
    u = v_map.get(e["u"])
    v = v_map.get(e["v"])
    if not u or not v:
      continue
    x1, y1 = u["x"] * sx, u["y"] * sy
    x2, y2 = v["x"] * sx, v["y"] * sy
    if e["isFrontier"]:
      parts.append(
          f'<line x1="{x1:.1f}" y1="{y1:.1f}" x2="{x2:.1f}" y2="{y2:.1f}" '
          f'stroke="{VERDIGRIS}" stroke-width="1.6" stroke-dasharray="5,3"/>'
      )
    elif e["doubleTracked"]:
      dx, dy = x2 - x1, y2 - y1
      dist = max(1.0, math.hypot(dx, dy))
      nx, ny = -dy / dist * 1.8, dx / dist * 1.8
      parts.append(
          f'<line x1="{x1 + nx:.1f}" y1="{y1 + ny:.1f}" '
          f'x2="{x2 + nx:.1f}" y2="{y2 + ny:.1f}" '
          f'stroke="{INK}" stroke-width="1.4"/>'
          f'<line x1="{x1 - nx:.1f}" y1="{y1 - ny:.1f}" '
          f'x2="{x2 - nx:.1f}" y2="{y2 - ny:.1f}" '
          f'stroke="{INK}" stroke-width="1.2"/>'
      )
    elif e["weight"] < 0.55:
      parts.append(
          f'<line x1="{x1:.1f}" y1="{y1:.1f}" x2="{x2:.1f}" y2="{y2:.1f}" '
          f'stroke="{VERMILION}" stroke-width="0.95" stroke-dasharray="2,3" '
          f'opacity="0.6"/>'
      )
    else:
      parts.append(
          f'<line x1="{x1:.1f}" y1="{y1:.1f}" x2="{x2:.1f}" y2="{y2:.1f}" '
          f'stroke="{INK}" stroke-width="1.15" opacity="0.82"/>'
      )

  # Vertices
  for v in snap["vertices"]:
    vx, vy = v["x"] * sx, v["y"] * sy
    if v["isHub"]:
      parts.append(
          f'<circle cx="{vx:.1f}" cy="{vy:.1f}" r="6.8" fill="#f3e5c7" '
          f'stroke="{INK}" stroke-width="1.3"/>'
          f'<circle cx="{vx:.1f}" cy="{vy:.1f}" r="4.0" fill="none" '
          f'stroke="{BRASS}" stroke-width="0.7" stroke-dasharray="2,1.5"/>'
      )
    else:
      parts.append(
          f'<circle cx="{vx:.1f}" cy="{vy:.1f}" r="3.8" fill="{PAPER_BG}" '
          f'stroke="{INK}" stroke-width="1.0"/>'
      )

  # Tightly coupled Articulated Markov Trains with visible iron links
  for tr in snap["trains"]:
    hx, hy = tr["x"] * sx, tr["y"] * sy
    prev_x, prev_y = hx, hy
    cars = tr["carriages"]
    for car in cars:
      cx_c, cy_c = car["x"] * sx, car["y"] * sy
      parts.append(
          f'<line x1="{prev_x:.1f}" y1="{prev_y:.1f}" '
          f'x2="{cx_c:.1f}" y2="{cy_c:.1f}" stroke="{INK}" '
          f'stroke-width="1.2"/>'
      )
      prev_x, prev_y = cx_c, cy_c

    for car in reversed(cars):
      cx_c, cy_c = car["x"] * sx, car["y"] * sy
      ang = math.degrees(car["angle"])
      cfill, cacc = CAR_COLORS.get(car["code"], ("#e6d8be", INK))
      parts.append(
          f'<g transform="translate({cx_c:.1f},{cy_c:.1f}) rotate({ang:.1f})">'
          f'<rect x="-4.5" y="-3.2" width="9" height="6.4" '
          f'fill="{cfill}" stroke="{cacc}" stroke-width="1.0"/>'
          "</g>"
      )

    hang = math.degrees(tr["angle"])
    parts.append(
        f'<g transform="translate({hx:.1f},{hy:.1f}) rotate({hang:.1f})">'
        f'<polygon points="6,-3.8 10.5,0 6,3.8" fill="{BRASS}" '
        f'stroke="{INK}" stroke-width="0.8"/>'
        f'<rect x="-6.5" y="-4" width="13" height="8" fill="{INK}"/>'
        f'<circle cx="3" cy="0" r="1.8" fill="{VERMILION}"/>'
        "</g>"
    )

  # Effects
  for ef in snap["effects"]:
    ex, ey = ef["x"] * sx, ef["y"] * sy
    op = max(0.0, 1.0 - ef["p"])
    parts.append(
        f'<circle cx="{ex:.1f}" cy="{ey:.1f}" r="{6 + ef["p"] * 16:.1f}" '
        f'fill="none" stroke="{ef["color"]}" stroke-width="1.1" '
        f'opacity="{op:.2f}"/>'
    )

  # Compact Cartographic Legend in top-right corner
  parts.append(
      f'<rect x="{w - 178}" y="46" width="154" height="54" '
      f'fill="#faf3e3" fill-opacity="0.90" stroke="{INK}" stroke-width="0.7"/>'
      f'<line x1="{w - 170}" y1="58" x2="{w - 148}" y2="58" '
      f'stroke="{INK}" stroke-width="2.4"/>'
      f'<text x="{w - 142}" y="61" class="t" font-size="8.4">'
      f"Double-Track Mainline</text>"
      f'<line x1="{w - 170}" y1="73" x2="{w - 148}" y2="73" '
      f'stroke="{VERDIGRIS}" stroke-width="1.6" stroke-dasharray="4,2"/>'
      f'<text x="{w - 142}" y="76" class="t" font-size="8.4">'
      f"New Frontier Survey</text>"
      f'<line x1="{w - 170}" y1="88" x2="{w - 148}" y2="88" '
      f'stroke="{VERMILION}" stroke-width="1.2" stroke-dasharray="2,3"/>'
      f'<text x="{w - 142}" y="91" class="t" font-size="8.4">'
      f"Rusting Spur (w &lt; ε)</text>"
  )

  # Clean Plain-English + Math Status Strip (zero missing glyphs!)
  parts.append(
      f'<rect x="26" y="{h - 36}" width="{w - 52}" height="21" '
      f'fill="#faf3e3" fill-opacity="0.94" stroke="{INK}" stroke-width="0.8"/>'
      f'<text x="{w // 2}" y="{h - 22}" text-anchor="middle" class="t" '
      f'font-size="10.0">'
      f'Epoch {stats["epoch"]}  ·  {stats["trainCount"]} Trains '
      f'({stats["totalCarriages"]} Cars)  ·  Rails |E{_sub("t")}| = '
      f'{stats["edgeCount"]} ({stats["doubleTrackCount"]} Double-Track)  ·  '
      f'Avg η = {stats["meanEfficiency"]:.2f}×  ·  '
      f'Yield 𝒦 = {stats["cumulativeYieldK"]:.0f}</text></svg>'
  )
  return "".join(parts)


def _rasterize_svg(args: tuple[pathlib.Path, pathlib.Path]) -> None:
  """Converts a single SVG file to PNG via rsvg-convert.

  Args:
    args: Tuple of (input_svg_path, output_png_path).
  """
  svg_path, png_path = args
  subprocess.run(
      ["rsvg-convert", "-o", str(png_path), str(svg_path)],
      check=True,
  )


def compile_svg_frames_to_gif(
    svg_frames: list[str],
    output_path: pathlib.Path,
    fps: int = 15,
) -> None:
  """Rasterizes SVG frames and encodes a high-quality palette-optimized GIF.

  Args:
    svg_frames: Ordered list of SVG XML strings.
    output_path: Destination .gif file path.
    fps: Playback frame rate in frames per second.
  """
  output_path.parent.mkdir(parents=True, exist_ok=True)
  with tempfile.TemporaryDirectory(prefix="markov_gif_") as tmp_str:
    tmp_dir = pathlib.Path(tmp_str)
    jobs: list[tuple[pathlib.Path, pathlib.Path]] = []
    for idx, svg_content in enumerate(svg_frames):
      svg_file = tmp_dir / f"frame_{idx:04d}.svg"
      png_file = tmp_dir / f"frame_{idx:04d}.png"
      svg_file.write_text(svg_content, encoding="utf-8")
      jobs.append((svg_file, png_file))

    with concurrent.futures.ThreadPoolExecutor(max_workers=6) as pool:
      list(pool.map(_rasterize_svg, jobs))

    palette_png = tmp_dir / "palette.png"
    pattern = str(tmp_dir / "frame_%04d.png")

    subprocess.run(
        [
            "ffmpeg",
            "-y",
            "-loglevel",
            "error",
            "-framerate",
            str(fps),
            "-i",
            pattern,
            "-vf",
            "palettegen=max_colors=192:stats_mode=diff",
            str(palette_png),
        ],
        check=True,
    )
    subprocess.run(
        [
            "ffmpeg",
            "-y",
            "-loglevel",
            "error",
            "-framerate",
            str(fps),
            "-i",
            pattern,
            "-i",
            str(palette_png),
            "-lavfi",
            "paletteuse=dither=bayer:bayer_scale=3",
            str(output_path),
        ],
        check=True,
    )
  size_kb = output_path.stat().st_size / 1024.0
  LOGGER.info(
      "Generated %s (%.1f KB, %d frames)",
      output_path.name,
      size_kb,
      len(svg_frames),
  )


def main() -> None:
  """Generates all four physically coherent animated Markov Train GIF plates."""
  logging.basicConfig(
      level=logging.INFO,
      format="%(asctime)s [%(levelname)s] %(message)s",
  )

  LOGGER.info("Rendering Plate I: Self-Refining Consist...")
  p1_frames = [render_plate_1_frame(i, 64) for i in range(64)]
  compile_svg_frames_to_gif(
      p1_frames, GIF_OUTPUT_DIR / "plate_1_auto_forge.gif", fps=14
  )

  LOGGER.info("Rendering Plate II: Plastic Rail-Graph Topology...")
  p2_frames = [render_plate_2_frame(i, 64) for i in range(64)]
  compile_svg_frames_to_gif(
      p2_frames, GIF_OUTPUT_DIR / "plate_2_cartographic.gif", fps=14
  )

  LOGGER.info("Rendering Plate III: Classification Yard Composition...")
  p3_frames = [render_plate_3_frame(i, 64) for i in range(64)]
  compile_svg_frames_to_gif(
      p3_frames, GIF_OUTPUT_DIR / "plate_3_monad_coupling.gif", fps=14
  )

  LOGGER.info("Capturing live Alpine Inland Sea run via js/engine.js...")
  snaps = capture_engine_trajectory(preset="alpine_sea", num_frames=72)
  p4_frames = [render_plate_4_frame(snap) for snap in snaps]
  compile_svg_frames_to_gif(
      p4_frames, GIF_OUTPUT_DIR / "plate_4_emergence.gif", fps=12
  )

  LOGGER.info("All four animated plates compiled into %s", GIF_OUTPUT_DIR)


if __name__ == "__main__":
  main()
