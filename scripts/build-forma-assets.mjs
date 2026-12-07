import fs from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { loadForma } from 'forma-3d';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const OUT_DIR = path.resolve(__dirname, '../public/assets/forma');

/**
 * Forma-Pipe asset definitions (Z-up in meters; GLB export converts to Y-up automatically).
 * Strict manifold geometry tuned to the nocturnal cyan & olive-amber reference image.
 */
const ASSETS = {
  'aquarium-cabinet': `
    # Weathered cyan-teal aquarium base cabinet (4.4m wide x 1.75m deep x 1.02m tall)
    plinth = box(4.32, 1.66, 0.10, z0=0.0)
      | mat("plinth", color=(0.04, 0.12, 0.18), roughness=0.88)
    body = box(4.40, 1.75, 0.85, z0=0.10)
      | bevel(vertical, 0.025, segs=2)
      | mat("cabinet_teal", color=(0.11, 0.36, 0.47), roughness=0.64)
    top_trim = box(4.46, 1.81, 0.07, z0=0.95)
      | bevel(top_rim, 0.015, segs=2)
      | mat("trim", color=(0.08, 0.24, 0.32), roughness=0.45, metallic=0.25)

    # Corner steel trim posts
    c_l = box(0.05, 1.79, 0.90, at=(-2.19, 0.0, 0.54)) | mat("steel_trim", color=(0.15, 0.30, 0.38), metallic=0.4, roughness=0.45)
    c_r = box(0.05, 1.79, 0.90, at=(2.19, 0.0, 0.54))  | mat("steel_trim", color=(0.15, 0.30, 0.38), metallic=0.4, roughness=0.45)

    # 4 recessed door panels separated by dark grooves
    door_0 = box(0.98, 0.04, 0.70, at=(-1.59, -0.875, 0.52)) | mat("door", color=(0.13, 0.41, 0.53), roughness=0.58)
    door_1 = box(0.98, 0.04, 0.70, at=(-0.53, -0.875, 0.52)) | mat("door", color=(0.13, 0.41, 0.53), roughness=0.58)
    door_2 = box(0.98, 0.04, 0.70, at=(0.53, -0.875, 0.52))  | mat("door", color=(0.13, 0.41, 0.53), roughness=0.58)
    door_3 = box(0.98, 0.04, 0.70, at=(1.59, -0.875, 0.52))  | mat("door", color=(0.13, 0.41, 0.53), roughness=0.58)

    # Small metallic handles
    h_0 = box(0.03, 0.045, 0.14, at=(-1.18, -0.90, 0.55)) | mat("chrome", color=(0.62, 0.76, 0.84), metallic=0.75, roughness=0.28)
    h_1 = box(0.03, 0.045, 0.14, at=(-0.12, -0.90, 0.55)) | mat("chrome", color=(0.62, 0.76, 0.84), metallic=0.75, roughness=0.28)
    h_2 = box(0.03, 0.045, 0.14, at=(0.12, -0.90, 0.55))  | mat("chrome", color=(0.62, 0.76, 0.84), metallic=0.75, roughness=0.28)
    h_3 = box(0.03, 0.045, 0.14, at=(1.18, -0.90, 0.55))  | mat("chrome", color=(0.62, 0.76, 0.84), metallic=0.75, roughness=0.28)

    # Two weathered pale-cream rectangular flyers taped to left door panel
    flyer_a = box(0.32, 0.02, 0.40, at=(-1.74, -0.90, 0.52))
      | mat("paper_a", color=(0.76, 0.73, 0.65), roughness=0.92)
    flyer_b = box(0.22, 0.02, 0.28, at=(-1.38, -0.90, 0.45))
      | mat("paper_b", color=(0.68, 0.66, 0.60), roughness=0.92)
  `,

  'aquarium-shutter': `
    # Continuous 5.8m wide corrugated dark-teal roll-up shutter spanning aquarium + doorway
    drum = box(5.86, 0.36, 0.24, z0=0.96)
      | bevel(sharp, 0.02, segs=1)
      | mat("shutter_dark", color=(0.05, 0.16, 0.22), metallic=0.35, roughness=0.58)
    backing = box(5.80, 0.08, 0.96, z0=0.0)
      | mat("shutter_base", color=(0.06, 0.18, 0.25), metallic=0.3, roughness=0.56)
    slats = box(5.78, 0.06, 0.055, at=(0, -0.05, 0.06))
      | pattern_linear(11, step=(0, 0, 0.084))
      | mat("slat", color=(0.09, 0.27, 0.36), metallic=0.38, roughness=0.48)
    bottom_bar = box(5.82, 0.12, 0.055, z0=-0.02)
      | mat("shutter_lip", color=(0.14, 0.38, 0.48), metallic=0.45, roughness=0.40)
  `,

  'aquarium-sign': `
    # Weathered heavy dark-slate metal sign box with recessed dark face (no neon wireframe)
    _recess = box(1.94, 0.12, 0.70, at=(0, -0.10, 0))
    frame = box(2.10, 0.24, 0.86)
      | bevel(sharp, 0.02, segs=1)
      | cut(_recess)
      | mat("sign_metal", color=(0.14, 0.19, 0.23), metallic=0.35, roughness=0.65)
    backing = box(1.92, 0.04, 0.68, at=(0, -0.03, 0))
      | mat("sign_face_bg", color=(0.06, 0.10, 0.13), roughness=0.85)
    bracket_l = box(0.08, 0.22, 0.14, at=(-0.72, 0.18, -0.45)) | mat("bracket", color=(0.10, 0.14, 0.18), metallic=0.4)
    bracket_r = box(0.08, 0.22, 0.14, at=(0.72, 0.18, -0.45))  | mat("bracket", color=(0.10, 0.14, 0.18), metallic=0.4)
  `,

  'side-rack': `
    # Narrow 4-tier open utility shelf immediately left of the aquarium tank (0.72m x 0.44m x 1.50m)
    p1 = box(0.04, 0.04, 1.50, at=(-0.34, -0.20, 0.75)) | mat("rack_metal", color=(0.34, 0.42, 0.46), metallic=0.5, roughness=0.45)
    p2 = box(0.04, 0.04, 1.50, at=(0.34, -0.20, 0.75))  | mat("rack_metal", color=(0.34, 0.42, 0.46), metallic=0.5, roughness=0.45)
    p3 = box(0.04, 0.04, 1.50, at=(-0.34, 0.20, 0.75))  | mat("rack_metal", color=(0.34, 0.42, 0.46), metallic=0.5, roughness=0.45)
    p4 = box(0.04, 0.04, 1.50, at=(0.34, 0.20, 0.75))   | mat("rack_metal", color=(0.34, 0.42, 0.46), metallic=0.5, roughness=0.45)
    s1 = box(0.72, 0.44, 0.03, z0=0.14) | mat("rack_shelf", color=(0.30, 0.38, 0.42), metallic=0.4, roughness=0.5)
    s2 = box(0.72, 0.44, 0.03, z0=0.54) | mat("rack_shelf", color=(0.30, 0.38, 0.42), metallic=0.4, roughness=0.5)
    s3 = box(0.72, 0.44, 0.03, z0=0.96) | mat("rack_shelf", color=(0.30, 0.38, 0.42), metallic=0.4, roughness=0.5)
    s4 = box(0.72, 0.44, 0.03, z0=1.38) | mat("rack_shelf", color=(0.30, 0.38, 0.42), metallic=0.4, roughness=0.5)

    # Miniature aquarium supply bottles & boxes on shelves
    b1 = cyl(0.06, 0.20, segs=10, at=(-0.18, -0.04, 0.67)) | mat("bot_teal", color=(0.24, 0.62, 0.68), roughness=0.35)
    b2 = cyl(0.05, 0.18, segs=10, at=(0.04, 0.02, 0.66))   | mat("bot_cream", color=(0.78, 0.80, 0.76), roughness=0.4)
    b3 = box(0.18, 0.16, 0.22, at=(0.18, -0.02, 1.10))     | mat("box_blue", color=(0.20, 0.45, 0.56), roughness=0.65)
    b4 = cyl(0.065, 0.22, segs=10, at=(-0.14, 0.0, 1.10))  | mat("bot_cream", color=(0.78, 0.80, 0.76), roughness=0.4)
    b5 = box(0.22, 0.18, 0.18, at=(-0.08, 0.0, 1.50))     | mat("box_tan", color=(0.56, 0.52, 0.44), roughness=0.75)
  `,

  'water-bucket': `
    # Pale galvanized/beige bucket with open top and curved wire handle
    pail = cone(0.15, 0.19, 0.34, segs=16, z0=0.0)
      | bevel(bottom_rim, 0.01, segs=1)
      | shell(0.02, open_top=true)
      | mat("galv_bucket", color=(0.60, 0.62, 0.58), metallic=0.35, roughness=0.52)
    rim = torus(0.19, 0.014, at=(0, 0, 0.335))
      | mat("galv_rim", color=(0.68, 0.70, 0.66), metallic=0.45, roughness=0.42)
    handle = arc_tube(center=(0, 0, 0.32), rx=0.195, rz=0.22, start=-85, end=85, r=0.010)
      | rot(0, 90, 0)
      | move(0, 0, 0.02)
      | mat("wire", color=(0.55, 0.58, 0.60), metallic=0.6, roughness=0.35)
  `,

  'ac-units': `
    # Twin stacked Japanese outdoor AC condenser units + mounting brackets + PVC & copper piping
    u_bot = box(0.74, 0.42, 0.56, at=(0, 0, 0.28))
      | bevel(sharp, 0.02, segs=1)
      | mat("ac_case", color=(0.30, 0.36, 0.40), roughness=0.65)
    fan_bot = cyl(0.19, 0.04, segs=16, axis=x, at=(0.37, 0, 0.28))
      | mat("ac_fan", color=(0.10, 0.14, 0.17), roughness=0.75)
    grille_bot = box(0.03, 0.34, 0.03, at=(0.38, 0, 0.28))
      | pattern_linear(4, step=(0, 0, 0.07))
      | move(0, 0, -0.105)
      | mat("ac_grille", color=(0.18, 0.23, 0.26), roughness=0.7)
    u_top = box(0.74, 0.42, 0.56, at=(0, 0, 1.06))
      | bevel(sharp, 0.02, segs=1)
      | mat("ac_case", color=(0.32, 0.38, 0.42), roughness=0.65)
    fan_top = cyl(0.19, 0.04, segs=16, axis=x, at=(0.37, 0, 1.06))
      | mat("ac_fan", color=(0.10, 0.14, 0.17), roughness=0.75)
    grille_top = box(0.03, 0.34, 0.03, at=(0.38, 0, 1.06))
      | pattern_linear(4, step=(0, 0, 0.07))
      | move(0, 0, -0.105)
      | mat("ac_grille", color=(0.18, 0.23, 0.26), roughness=0.7)
    bracket_l = box(0.42, 0.05, 0.08, at=(0, -0.18, 0.74)) | mat("steel_bracket", color=(0.24, 0.28, 0.32), metallic=0.5, roughness=0.55)
    bracket_r = box(0.42, 0.05, 0.08, at=(0, 0.18, 0.74))  | mat("steel_bracket", color=(0.24, 0.28, 0.32), metallic=0.5, roughness=0.55)
    drain_pipe = cyl(0.05, 2.8, segs=10, at=(0.24, -0.28, 1.40))
      | mat("pvc_pipe", color=(0.56, 0.62, 0.64), roughness=0.55)
    pipe_collar = cyl(0.068, 0.08, segs=10, at=(0.24, -0.28, 0.65))
      | pattern_linear(3, step=(0, 0, 0.85))
      | mat("collar", color=(0.32, 0.36, 0.40), roughness=0.5)
    copper_line = cyl(0.024, 2.5, segs=8, at=(0.16, -0.28, 1.25))
      | mat("insulation_tape", color=(0.45, 0.43, 0.38), roughness=0.8)
  `,

  'shop-shelves': `
    # 3-tier interior display shelf inside the open right aquarium doorway
    frame_l = box(0.06, 0.52, 2.25, at=(-0.48, 0, 1.125)) | mat("shelf_wood", color=(0.14, 0.28, 0.34), roughness=0.72)
    frame_r = box(0.06, 0.52, 2.25, at=(0.48, 0, 1.125))  | mat("shelf_wood", color=(0.14, 0.28, 0.34), roughness=0.72)
    t1 = box(0.96, 0.50, 0.04, z0=0.65) | mat("shelf_board", color=(0.18, 0.36, 0.44), roughness=0.68)
    t2 = box(0.96, 0.50, 0.04, z0=1.22) | mat("shelf_board", color=(0.18, 0.36, 0.44), roughness=0.68)
    t3 = box(0.96, 0.50, 0.04, z0=1.80) | mat("shelf_board", color=(0.18, 0.36, 0.44), roughness=0.68)

    # Rows of pale cyan/white fish-food bags, bottles & filter boxes
    p1 = box(0.20, 0.16, 0.24, at=(-0.28, -0.05, 0.81)) | mat("pack_white", color=(0.74, 0.84, 0.88), roughness=0.5)
    p2 = box(0.22, 0.16, 0.20, at=(0.04, 0.02, 0.79))   | mat("pack_cyan", color=(0.45, 0.74, 0.82), roughness=0.45)
    p3 = cyl(0.07, 0.24, segs=10, at=(0.30, -0.04, 0.81)) | mat("pack_white", color=(0.74, 0.84, 0.88), roughness=0.4)
    p4 = box(0.24, 0.18, 0.26, at=(-0.24, 0.0, 1.39))  | mat("pack_cyan", color=(0.45, 0.74, 0.82), roughness=0.45)
    p5 = cyl(0.08, 0.26, segs=10, at=(0.12, -0.04, 1.39)) | mat("pack_white", color=(0.74, 0.84, 0.88), roughness=0.4)
    p6 = box(0.26, 0.18, 0.24, at=(-0.18, 0.0, 1.96))  | mat("pack_white", color=(0.74, 0.84, 0.88), roughness=0.5)
    p7 = box(0.24, 0.18, 0.22, at=(0.20, -0.02, 1.95)) | mat("pack_teal", color=(0.32, 0.58, 0.66), roughness=0.5)
  `,

  'kitchen-interior': `
    # Full warm muted olive-sage & dark-wood Japanese kitchen assembly (2.9m wide)
    base = box(2.84, 0.98, 0.90, z0=0.0)
      | bevel(vertical, 0.02, segs=1)
      | mat("wood_dark", color=(0.22, 0.20, 0.14), roughness=0.84)
    counter_top = box(2.94, 1.04, 0.07, z0=0.90)
      | bevel(top_rim, 0.015, segs=1)
      | mat("slate_olive", color=(0.36, 0.38, 0.32), metallic=0.2, roughness=0.52)

    # Two full upper wooden shelves
    shelf_1 = box(2.74, 0.36, 0.05, at=(0, 0.32, 1.62)) | mat("wood_mid", color=(0.28, 0.24, 0.16), roughness=0.78)
    shelf_2 = box(2.74, 0.36, 0.05, at=(0, 0.32, 2.20)) | mat("wood_mid", color=(0.28, 0.24, 0.16), roughness=0.78)

    # Stacked cream ceramic bowls & jars on shelves (reference detail!)
    s1_bowls = cyl(0.14, 0.09, segs=12, at=(-0.95, 0.30, 1.70))
      | pattern_linear(3, step=(0, 0, 0.08))
      | mat("ceramic_cream", color=(0.78, 0.76, 0.68), roughness=0.38)
    s1_plates = cyl(0.16, 0.05, segs=12, at=(-0.35, 0.30, 1.68))
      | pattern_linear(4, step=(0, 0, 0.045))
      | mat("ceramic_cream", color=(0.78, 0.76, 0.68), roughness=0.38)
    s1_jars = cyl(0.10, 0.22, segs=12, at=(0.55, 0.30, 1.76))
      | pattern_linear(3, step=(0.26, 0, 0))
      | mat("jar_olive", color=(0.54, 0.56, 0.44), roughness=0.35)

    s2_bowls = cyl(0.15, 0.09, segs=12, at=(-0.75, 0.30, 2.28))
      | pattern_linear(3, step=(0, 0, 0.08))
      | mat("ceramic_cream", color=(0.76, 0.74, 0.66), roughness=0.38)
    s2_pots = cyl(0.16, 0.22, segs=12, at=(0.45, 0.30, 2.34))
      | pattern_linear(2, step=(0.42, 0, 0))
      | mat("pot_metal", color=(0.48, 0.50, 0.45), metallic=0.4, roughness=0.45)

    # Hanging utensil rail & 3 ladles under lower shelf
    rail = cyl(0.014, 1.50, segs=8, axis=x, at=(-0.25, 0.18, 1.48))
      | mat("steel_rail", color=(0.55, 0.56, 0.52), metallic=0.65, roughness=0.35)
    ladles = cyl(0.012, 0.28, segs=6, at=(-0.65, 0.18, 1.32))
      | pattern_linear(3, step=(0.35, 0, 0))
      | mat("steel_rail", color=(0.64, 0.65, 0.60), metallic=0.7, roughness=0.32)

    # Countertop stacks of bowls flanking the rice cooker + dark kettle & seasoning caddy
    c_bowls_l = cyl(0.14, 0.08, segs=12, at=(-0.92, -0.08, 1.01))
      | pattern_linear(3, step=(0, 0, 0.075))
      | mat("ceramic_cream", color=(0.80, 0.78, 0.70), roughness=0.38)
    c_bowls_r = cyl(0.13, 0.08, segs=12, at=(0.88, -0.06, 1.01))
      | pattern_linear(2, step=(0, 0, 0.075))
      | mat("ceramic_cream", color=(0.80, 0.78, 0.70), roughness=0.38)
    kettle_body = cone(0.14, 0.10, 0.20, segs=14, at=(0.56, 0.12, 1.07))
      | mat("kettle_steel", color=(0.58, 0.60, 0.56), metallic=0.65, roughness=0.32)
    kettle_lid = cyl(0.09, 0.03, segs=12, at=(0.56, 0.12, 1.18))
      | mat("kettle_steel", color=(0.22, 0.22, 0.20), roughness=0.65)
    spice_caddy = box(0.26, 0.16, 0.10, at=(-0.55, 0.14, 1.02))
      | mat("wood_mid", color=(0.30, 0.25, 0.16), roughness=0.78)
    spice_jars = cyl(0.04, 0.12, segs=10, at=(-0.60, 0.14, 1.10))
      | pattern_linear(2, step=(0.10, 0, 0))
      | mat("jar_amber", color=(0.74, 0.56, 0.34), roughness=0.35)
    pan_hang = cyl(0.14, 0.04, segs=14, axis=y, at=(0.45, 0.18, 1.24))
      | mat("cast_iron", color=(0.18, 0.19, 0.18), metallic=0.45, roughness=0.58)
    pan_handle = box(0.03, 0.02, 0.20, at=(0.45, 0.18, 1.40))
      | mat("cast_iron", color=(0.18, 0.19, 0.18), metallic=0.45, roughness=0.58)

    # Hanging frosted peach-amber globe pendant lamp
    pendant_cord = cyl(0.014, 0.52, segs=8, at=(0.15, -0.10, 2.55))
      | mat("cord", color=(0.10, 0.10, 0.11), roughness=0.9)
    pendant_cap = cone(0.11, 0.04, 0.08, at=(0.15, -0.10, 2.28))
      | mat("cap_brass", color=(0.45, 0.36, 0.24), metallic=0.5, roughness=0.45)
    pendant_bulb = sphere(0.15, at=(0.15, -0.10, 2.15))
      | mat("bulb_peach", color=(1.0, 0.78, 0.54), emissive=(1.0, 0.68, 0.38), emissive_strength=2.2)
  `,

  'rice-cooker': `
    # Chunky matte cream-white Japanese electric rice cooker + steam lid handle + side bowls
    body = cyl(0.24, 0.30, segs=20, z0=0.0)
      | bevel(top_rim, 0.03, segs=2)
      | mat("enamel_cream", color=(0.86, 0.84, 0.78), roughness=0.38)
    lid = cone(0.22, 0.14, 0.09, z0=0.29)
      | mat("lid_silver", color=(0.74, 0.75, 0.73), metallic=0.45, roughness=0.32)
    lid_handle = box(0.18, 0.04, 0.03, at=(0.0, 0.0, 0.39))
      | bevel(sharp, 0.008, segs=1)
      | mat("enamel_cream", color=(0.82, 0.80, 0.74), roughness=0.4)
    vent = cyl(0.045, 0.04, segs=12, at=(0.0, 0.06, 0.38))
      | mat("vent", color=(0.24, 0.24, 0.26), roughness=0.6)
    panel = box(0.17, 0.04, 0.10, at=(0.0, -0.23, 0.16))
      | mat("panel", color=(0.18, 0.22, 0.24), roughness=0.4)
    led = box(0.04, 0.02, 0.025, at=(0.035, -0.248, 0.175))
      | mat("led_warm", color=(1.0, 0.45, 0.2), emissive=(1.0, 0.38, 0.12), emissive_strength=2.0)
    side_bowl_1 = cyl(0.11, 0.07, segs=12, at=(-0.38, -0.05, 0.035)) | mat("ceramic_cream", color=(0.80, 0.78, 0.70), roughness=0.4)
    side_bowl_2 = cyl(0.11, 0.07, segs=12, at=(-0.38, -0.05, 0.10))  | mat("ceramic_cream", color=(0.80, 0.78, 0.70), roughness=0.4)
  `,

  'rolling-cart': `
    # Two-tier dark-teal/steel rolling cart with stacked pale bowls
    leg_fl = cyl(0.022, 0.82, segs=8, at=(-0.34, -0.22, 0.44)) | mat("steel", color=(0.24, 0.31, 0.33), metallic=0.55, roughness=0.42)
    leg_fr = cyl(0.022, 0.82, segs=8, at=(0.34, -0.22, 0.44))  | mat("steel", color=(0.24, 0.31, 0.33), metallic=0.55, roughness=0.42)
    leg_bl = cyl(0.022, 0.82, segs=8, at=(-0.34, 0.22, 0.44))  | mat("steel", color=(0.24, 0.31, 0.33), metallic=0.55, roughness=0.42)
    leg_br = cyl(0.022, 0.82, segs=8, at=(0.34, 0.22, 0.44))   | mat("steel", color=(0.24, 0.31, 0.33), metallic=0.55, roughness=0.42)
    tray_bot = box(0.70, 0.46, 0.04, z0=0.18) | mat("tray", color=(0.26, 0.34, 0.36), metallic=0.45, roughness=0.45)
    tray_mid = box(0.70, 0.46, 0.04, z0=0.48) | mat("tray", color=(0.26, 0.34, 0.36), metallic=0.45, roughness=0.45)
    tray_top = box(0.72, 0.48, 0.05, z0=0.80) | mat("tray_top", color=(0.34, 0.42, 0.44), metallic=0.5, roughness=0.38)
    bowls_mid = cyl(0.10, 0.06, segs=10, at=(-0.12, 0.0, 0.55))
      | pattern_linear(2, step=(0, 0, 0.055))
      | mat("ceramic_cream", color=(0.76, 0.78, 0.72), roughness=0.4)
    bowl_top = cyl(0.11, 0.07, segs=10, at=(0.12, 0.0, 0.88))
      | mat("ceramic_cream", color=(0.76, 0.78, 0.72), roughness=0.4)
    w_fl = cyl(0.04, 0.04, segs=10, axis=x, at=(-0.34, -0.22, 0.04)) | mat("rubber", color=(0.10, 0.12, 0.14), roughness=0.9)
    w_fr = cyl(0.04, 0.04, segs=10, axis=x, at=(0.34, -0.22, 0.04))  | mat("rubber", color=(0.10, 0.12, 0.14), roughness=0.9)
    w_bl = cyl(0.04, 0.04, segs=10, axis=x, at=(-0.34, 0.22, 0.04))  | mat("rubber", color=(0.10, 0.12, 0.14), roughness=0.9)
    w_br = cyl(0.04, 0.04, segs=10, axis=x, at=(0.34, 0.22, 0.04))   | mat("rubber", color=(0.10, 0.12, 0.14), roughness=0.9)
  `,

  'prep-table': `
    # Small street-edge covered prep table at far right of kitchen with cloth & lidded stockpot
    legs = box(0.06, 0.06, 0.72, at=(-0.38, -0.26, 0.36))
      | pattern_linear(2, step=(0.76, 0, 0))
      | mat("wood_leg", color=(0.26, 0.20, 0.14), roughness=0.8)
    legs_b = box(0.06, 0.06, 0.72, at=(-0.38, 0.26, 0.36))
      | pattern_linear(2, step=(0.76, 0, 0))
      | mat("wood_leg", color=(0.26, 0.20, 0.14), roughness=0.8)
    cloth = box(0.92, 0.66, 0.24, z0=0.56)
      | bevel(vertical, 0.03, segs=1)
      | mat("tablecloth", color=(0.72, 0.70, 0.64), roughness=0.88)
    pot = cyl(0.20, 0.26, segs=16, z0=0.80)
      | bevel(top_rim, 0.015, segs=1)
      | mat("stockpot", color=(0.56, 0.58, 0.56), metallic=0.6, roughness=0.35)
    pot_lid = cyl(0.21, 0.03, segs=16, z0=1.06)
      | mat("stockpot_lid", color=(0.64, 0.66, 0.64), metallic=0.65, roughness=0.3)
    pot_knob = cyl(0.04, 0.04, segs=10, z0=1.09)
      | mat("knob", color=(0.18, 0.18, 0.20), roughness=0.6)
  `,

  'trash-bucket': `
    # Dark forest-green utility bucket between rolling cart & red stool
    pail = cone(0.16, 0.21, 0.38, segs=14, z0=0.0)
      | shell(0.025, open_top=true)
      | mat("green_plastic", color=(0.12, 0.24, 0.18), roughness=0.55)
    rim = torus(0.21, 0.016, at=(0, 0, 0.375))
      | mat("green_plastic", color=(0.14, 0.28, 0.20), roughness=0.5)
  `,

  'wood-stool': `
    # Kenji's dark warm brown wooden stool facing the aquarium
    seat = cyl(0.24, 0.055, segs=16, z0=0.49)
      | bevel(top_rim, 0.015, segs=1)
      | mat("wood_seat", color=(0.40, 0.26, 0.16), roughness=0.72)
    leg_1 = cyl(0.024, 0.50, segs=8, at=(-0.14, -0.14, 0.25)) | mat("wood_leg", color=(0.28, 0.18, 0.11), roughness=0.78)
    leg_2 = cyl(0.024, 0.50, segs=8, at=(0.14, -0.14, 0.25))  | mat("wood_leg", color=(0.28, 0.18, 0.11), roughness=0.78)
    leg_3 = cyl(0.024, 0.50, segs=8, at=(-0.14, 0.14, 0.25))  | mat("wood_leg", color=(0.28, 0.18, 0.11), roughness=0.78)
    leg_4 = cyl(0.024, 0.50, segs=8, at=(0.14, 0.14, 0.25))   | mat("wood_leg", color=(0.28, 0.18, 0.11), roughness=0.78)
    ring = torus(0.16, 0.016, at=(0, 0, 0.18))
      | mat("wood_leg", color=(0.28, 0.18, 0.11), roughness=0.78)
  `,

  'red-stool': `
    # Terracotta-red plastic street stool with center hole (reference far right)
    _hole = cyl(0.045, 0.14, segs=12, at=(0, 0, 0.44))
    seat = box(0.36, 0.36, 0.06, z0=0.40)
      | bevel(vertical, 0.05, segs=2)
      | cut(_hole)
      | mat("plastic_red", color=(0.74, 0.26, 0.17), roughness=0.48)
    l1 = box(0.05, 0.05, 0.41, at=(-0.14, -0.14, 0.205)) | mat("plastic_red", color=(0.70, 0.23, 0.15), roughness=0.5)
    l2 = box(0.05, 0.05, 0.41, at=(0.14, -0.14, 0.205))  | mat("plastic_red", color=(0.70, 0.23, 0.15), roughness=0.5)
    l3 = box(0.05, 0.05, 0.41, at=(-0.14, 0.14, 0.205))  | mat("plastic_red", color=(0.70, 0.23, 0.15), roughness=0.5)
    l4 = box(0.05, 0.05, 0.41, at=(0.14, 0.14, 0.205))   | mat("plastic_red", color=(0.70, 0.23, 0.15), roughness=0.5)
  `,

  'vending-machine': `
    # Glowing Japanese beverage vending machine for the Yokocho alley
    _recess_win = box(0.84, 0.16, 0.86, at=(0.0, -0.37, 1.32))
    _recess_chute = box(0.68, 0.18, 0.26, at=(0.0, -0.37, 0.34))
    chassis = box(1.02, 0.78, 1.92, z0=0.0)
      | bevel(vertical, 0.04, segs=2)
      | cut(_recess_win)
      | cut(_recess_chute)
      | mat("vend_blue", color=(0.14, 0.38, 0.56), roughness=0.42, metallic=0.2)
    display_glow = box(0.80, 0.04, 0.82, at=(0.0, -0.31, 1.32))
      | mat("vend_glow", color=(0.82, 0.96, 1.0), emissive=(0.55, 0.88, 1.0), emissive_strength=1.8)
    chute_flap = box(0.64, 0.03, 0.20, at=(0.0, -0.32, 0.34))
      | mat("chute_dark", color=(0.08, 0.11, 0.15), roughness=0.7)
    coin_box = box(0.14, 0.04, 0.24, at=(0.34, -0.39, 0.72))
      | mat("coin_metal", color=(0.55, 0.60, 0.65), metallic=0.75, roughness=0.3)
  `,

  'streetlamp': `
    # Japanese urban utility pole & warm sodium-amber streetlamp
    pole = cyl(0.11, 6.2, segs=12, z0=0.0)
      | mat("pole_dark", color=(0.14, 0.18, 0.23), metallic=0.35, roughness=0.65)
    crossbar = box(1.25, 0.09, 0.09, at=(0, 0, 5.45))
      | mat("pole_dark", color=(0.12, 0.16, 0.20), metallic=0.4, roughness=0.6)
    arm = box(0.08, 1.05, 0.08, at=(0, -0.52, 4.75))
      | mat("pole_dark", color=(0.14, 0.18, 0.23), metallic=0.4, roughness=0.6)
    hood = cone(0.24, 0.10, 0.14, at=(0, -0.96, 4.70))
      | mat("hood", color=(0.18, 0.23, 0.28), metallic=0.5, roughness=0.45)
    lamp = sphere(0.12, at=(0, -0.96, 4.58))
      | mat("lamp_glow", color=(1.0, 0.84, 0.52), emissive=(1.0, 0.74, 0.34), emissive_strength=2.2)
    transformer = cyl(0.18, 0.54, segs=12, at=(0.24, 0.0, 4.95))
      | mat("xfmr", color=(0.20, 0.24, 0.28), metallic=0.3, roughness=0.7)
  `,

  'cat-bowl': `
    # Watertight hollowed ceramic cat food bowl
    bowl = cyl(0.24, 0.14, segs=18, z0=0.0)
      | bevel(top_rim, 0.015, segs=1)
      | shell(0.025, open_top=true)
      | mat("ceramic", color=(0.42, 0.82, 0.88), roughness=0.28)
    kibble = cyl(0.19, 0.04, segs=14, z0=0.07)
      | mat("kibble", color=(0.42, 0.25, 0.14), roughness=0.9)
  `,

  'kei-car': `
    # Cute beveled Japanese Kei night taxi
    chassis = box(2.65, 1.38, 0.58, z0=0.24)
      | bevel(vertical, 0.10, segs=2)
      | mat("taxi_body", color=(0.86, 0.68, 0.22), roughness=0.38, metallic=0.2)
    bumper = box(2.76, 1.42, 0.18, z0=0.22)
      | bevel(vertical, 0.06, segs=1)
      | mat("trim_dark", color=(0.12, 0.15, 0.19), roughness=0.65)
    cabin = box(1.78, 1.28, 0.62, at=(-0.10, 0, 1.10))
      | bevel(top_rim, 0.08, segs=2)
      | mat("taxi_body", color=(0.86, 0.68, 0.22), roughness=0.38, metallic=0.2)
    glass = box(1.82, 1.31, 0.40, at=(-0.10, 0, 1.10))
      | mat("glass_dark", color=(0.10, 0.20, 0.28), roughness=0.18, metallic=0.4)
    sign = box(0.28, 0.48, 0.16, at=(-0.08, 0, 1.48))
      | mat("taxi_sign", color=(1.0, 0.90, 0.42), emissive=(1.0, 0.82, 0.26), emissive_strength=1.9)
    hl_l = box(0.08, 0.22, 0.14, at=(1.33, -0.44, 0.54))
      | mat("headlight", color=(1.0, 0.98, 0.85), emissive=(1.0, 0.95, 0.78), emissive_strength=2.2)
    hl_r = box(0.08, 0.22, 0.14, at=(1.33, 0.44, 0.54))
      | mat("headlight", color=(1.0, 0.98, 0.85), emissive=(1.0, 0.95, 0.78), emissive_strength=2.2)
    tl_l = box(0.08, 0.22, 0.14, at=(-1.33, -0.44, 0.54))
      | mat("taillight", color=(0.85, 0.12, 0.12), emissive=(0.9, 0.12, 0.10), emissive_strength=1.6)
    tl_r = box(0.08, 0.22, 0.14, at=(-1.33, 0.44, 0.54))
      | mat("taillight", color=(0.85, 0.12, 0.12), emissive=(0.9, 0.12, 0.10), emissive_strength=1.6)
    w1 = cyl(0.24, 0.16, segs=12, axis=y, at=(-0.82, -0.68, 0.24)) | mat("tire", color=(0.09, 0.10, 0.12), roughness=0.9)
    w2 = cyl(0.24, 0.16, segs=12, axis=y, at=(0.82, -0.68, 0.24))  | mat("tire", color=(0.09, 0.10, 0.12), roughness=0.9)
    w3 = cyl(0.24, 0.16, segs=12, axis=y, at=(-0.82, 0.68, 0.24))  | mat("tire", color=(0.09, 0.10, 0.12), roughness=0.9)
    w4 = cyl(0.24, 0.16, segs=12, axis=y, at=(0.82, 0.68, 0.24))   | mat("tire", color=(0.09, 0.10, 0.12), roughness=0.9)
  `,

  'cat-paw': `
    # Cute low-poly 3D Cat Paw for the loading & title menu screen
    wrist = cyl(0.32, 0.38, segs=12, z0=-0.42)
      | scale(1.05, 0.72, 1.0)
      | mat("paw_fur", color=(0.94, 0.96, 0.99), roughness=0.72)
    palm = sphere(0.46, at=(0.0, 0.0, 0.10))
      | scale(1.12, 0.74, 1.05)
      | mat("paw_fur", color=(0.94, 0.96, 0.99), roughness=0.70)

    # 4 chubby arched toe tips
    toe_1 = sphere(0.17, at=(-0.40, 0.03, 0.44)) | scale(0.95, 0.85, 1.15) | mat("paw_fur", color=(0.96, 0.97, 1.0), roughness=0.68)
    toe_2 = sphere(0.18, at=(-0.14, 0.05, 0.56)) | scale(0.95, 0.85, 1.18) | mat("paw_fur", color=(0.96, 0.97, 1.0), roughness=0.68)
    toe_3 = sphere(0.18, at=(0.14, 0.05, 0.56))  | scale(0.95, 0.85, 1.18) | mat("paw_fur", color=(0.96, 0.97, 1.0), roughness=0.68)
    toe_4 = sphere(0.17, at=(0.40, 0.03, 0.44))  | scale(0.95, 0.85, 1.15) | mat("paw_fur", color=(0.96, 0.97, 1.0), roughness=0.68)

    # Raised sakura-pink heart metacarpal pad + 4 pink toe beans on front palm face (-Y face)
    main_pad = sphere(0.24, at=(0.0, -0.25, 0.12))
      | scale(1.18, 0.48, 0.98)
      | mat("pink_pad", color=(0.96, 0.58, 0.72), roughness=0.52)
    pad_lobe_l = sphere(0.14, at=(-0.11, -0.26, 0.05)) | scale(1.0, 0.5, 1.0) | mat("pink_pad", color=(0.96, 0.58, 0.72), roughness=0.52)
    pad_lobe_r = sphere(0.14, at=(0.11, -0.26, 0.05))  | scale(1.0, 0.5, 1.0) | mat("pink_pad", color=(0.96, 0.58, 0.72), roughness=0.52)

    bean_1 = sphere(0.095, at=(-0.39, -0.10, 0.44)) | scale(0.95, 0.52, 1.2) | mat("pink_bean", color=(0.98, 0.62, 0.76), roughness=0.48)
    bean_2 = sphere(0.10, at=(-0.14, -0.10, 0.57))  | scale(0.95, 0.52, 1.2) | mat("pink_bean", color=(0.98, 0.62, 0.76), roughness=0.48)
    bean_3 = sphere(0.10, at=(0.14, -0.10, 0.57))   | scale(0.95, 0.52, 1.2) | mat("pink_bean", color=(0.98, 0.62, 0.76), roughness=0.48)
    bean_4 = sphere(0.095, at=(0.39, -0.10, 0.44))  | scale(0.95, 0.52, 1.2) | mat("pink_bean", color=(0.98, 0.62, 0.76), roughness=0.48)
  `,

  'tote-bag': `
    # Kenji's casual canvas tote bag & rolled magazine leaning beside stool
    bag_body = box(0.28, 0.14, 0.32, z0=0.0)
      | bevel(vertical, 0.02, segs=1)
      | mat("canvas_dark", color=(0.16, 0.22, 0.26), roughness=0.88)
    trim_band = box(0.29, 0.15, 0.05, z0=0.25)
      | mat("canvas_trim", color=(0.45, 0.56, 0.62), roughness=0.82)
    strap_f = torus(0.09, 0.014, at=(0.0, -0.05, 0.31))
      | rot(90, 0, 0)
      | mat("strap", color=(0.24, 0.32, 0.38), roughness=0.85)
    strap_b = torus(0.09, 0.014, at=(0.0, 0.05, 0.31))
      | rot(90, 0, 0)
      | mat("strap", color=(0.24, 0.32, 0.38), roughness=0.85)
    notebook = box(0.16, 0.03, 0.22, at=(0.04, 0.01, 0.24))
      | rot(0, 12, 0)
      | mat("paper", color=(0.76, 0.74, 0.66), roughness=0.75)
  `,

  'beer-crates': `
    # Stacked Japanese plastic beverage crates with amber bottle necks (alley / izakaya edge)
    crate_bot = box(0.46, 0.36, 0.30, z0=0.0)
      | bevel(sharp, 0.015, segs=1)
      | mat("crate_blue", color=(0.16, 0.36, 0.62), roughness=0.62)
    crate_top = box(0.46, 0.36, 0.26, z0=0.30)
      | bevel(sharp, 0.015, segs=1)
      | mat("crate_amber", color=(0.68, 0.36, 0.14), roughness=0.62)
    bottles_r1 = cyl(0.035, 0.14, segs=8, at=(-0.12, -0.07, 0.56))
      | pattern_linear(3, step=(0.12, 0, 0))
      | mat("glass_amber", color=(0.42, 0.20, 0.06), roughness=0.25)
    bottles_r2 = cyl(0.035, 0.14, segs=8, at=(-0.12, 0.07, 0.56))
      | pattern_linear(3, step=(0.12, 0, 0))
      | mat("glass_amber", color=(0.42, 0.20, 0.06), roughness=0.25)
  `
};

async function main() {
  await fs.mkdir(OUT_DIR, { recursive: true });
  const engine = await loadForma();
  console.log('[Forma] WASM engine loaded. Building GLB assets...');

  for (const [name, script] of Object.entries(ASSETS)) {
    const session = engine.createSession();
    try {
      const obs = session.eval(script, { strict: true });
      if (!obs.ok) {
        throw new Error(`Forma eval failed for ${name}:\n${obs.text}`);
      }
      const glbBytes = session.exportSceneBytes('glb');
      const outPath = path.join(OUT_DIR, `${name}.glb`);
      await fs.writeFile(outPath, glbBytes);
      const partCount = Object.keys(obs.parts).length;
      console.log(`  ✓ ${name}.glb (${partCount} parts, ${(glbBytes.byteLength / 1024).toFixed(1)} KB, ${obs.elapsed_ms.toFixed(1)} ms)`);
    } finally {
      session.free();
    }
  }
  console.log(`[Forma] All ${Object.keys(ASSETS).length} GLB assets generated in ${OUT_DIR}`);
}

main().catch((err) => {
  console.error('[Forma] Build failed:', err);
  process.exit(1);
});
