/**
 * Mobile & Tablet Analog Virtual Thumbstick + Pinch Zoom + Action Buttons.
 * Supports smooth walk-to-sprint based on stick deflection (0..1).
 */
export function createTouchControls({ onMeow, onJump, onInteract, onZoomDelta, onFirstTouch }) {
  const state = { x: 0, y: 0, magnitude: 0, active: false };

  const root = document.getElementById('touch-controls');
  const zone = document.getElementById('joystick-zone');
  const base = document.getElementById('joystick-base');
  const knob = document.getElementById('joystick-knob');

  const isTouchDevice = 'ontouchstart' in window || navigator.maxTouchPoints > 0;
  if (isTouchDevice) {
    root.classList.remove('hidden');
  }

  let stickPointerId = null;
  let originX = 0;
  let originY = 0;
  const maxRadius = 46;

  function resetStick() {
    stickPointerId = null;
    state.x = 0;
    state.y = 0;
    state.magnitude = 0;
    state.active = false;
    knob.style.transform = 'translate(-50%, -50%)';
    base.classList.remove('active');
  }

  zone.addEventListener('pointerdown', (e) => {
    if (stickPointerId !== null) return;
    e.preventDefault();
    onFirstTouch?.();
    stickPointerId = e.pointerId;
    zone.setPointerCapture(e.pointerId);

    const rect = base.getBoundingClientRect();
    originX = rect.left + rect.width / 2;
    originY = rect.top + rect.height / 2;
    state.active = true;
    base.classList.add('active');
    updateStick(e.clientX, e.clientY);
  });

  function updateStick(cx, cy) {
    const dx = cx - originX;
    const dy = cy - originY;
    const dist = Math.hypot(dx, dy);
    const clamped = Math.min(dist, maxRadius);
    const ang = Math.atan2(dy, dx);

    const kx = Math.cos(ang) * clamped;
    const ky = Math.sin(ang) * clamped;
    knob.style.transform = `translate(calc(-50% + ${kx}px), calc(-50% + ${ky}px))`;

    const norm = clamped / maxRadius;
    if (norm < 0.12) {
      state.x = 0;
      state.y = 0;
      state.magnitude = 0;
    } else {
      state.x = Math.cos(ang) * norm;
      state.y = Math.sin(ang) * norm;
      state.magnitude = norm;
    }
  }

  zone.addEventListener('pointermove', (e) => {
    if (e.pointerId !== stickPointerId) return;
    e.preventDefault();
    updateStick(e.clientX, e.clientY);
  });

  zone.addEventListener('pointerup', (e) => {
    if (e.pointerId !== stickPointerId) return;
    resetStick();
  });
  zone.addEventListener('pointercancel', (e) => {
    if (e.pointerId !== stickPointerId) return;
    resetStick();
  });

  // Action Buttons
  const bindBtn = (id, fn) => {
    const el = document.getElementById(id);
    if (!el) return;
    el.addEventListener('pointerdown', (e) => {
      e.preventDefault();
      e.stopPropagation();
      onFirstTouch?.();
      fn();
    });
  };
  bindBtn('touch-meow', onMeow);
  bindBtn('touch-jump', onJump);
  bindBtn('touch-interact', onInteract);

  // Two-finger pinch-to-zoom on canvas
  let pinchDist = 0;
  const canvasWrap = document.getElementById('canvas-container');
  canvasWrap.addEventListener('touchstart', (e) => {
    onFirstTouch?.();
    if (e.touches.length === 2) {
      pinchDist = Math.hypot(
        e.touches[0].clientX - e.touches[1].clientX,
        e.touches[0].clientY - e.touches[1].clientY
      );
    }
  }, { passive: true });

  canvasWrap.addEventListener('touchmove', (e) => {
    if (e.touches.length === 2 && pinchDist > 0) {
      const d = Math.hypot(
        e.touches[0].clientX - e.touches[1].clientX,
        e.touches[0].clientY - e.touches[1].clientY
      );
      const delta = pinchDist - d;
      pinchDist = d;
      onZoomDelta?.(delta * 0.03);
    }
  }, { passive: true });

  return state;
}
