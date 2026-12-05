const RIPPLE_TARGET = 'button.wm-control, button.wm-dock-item, button.wm-dock-grip, button.demo-btn';

/** Attach a Material 3 ripple to demo and window chrome buttons while the demo theme is `material`. */
export function attachMaterialRipple(doc: Document): () => void {
  const onPointerDown = (event: PointerEvent): void => {
    if (doc.documentElement.dataset.wmDemoTheme !== 'material') return;
    const target = event.target as Element | null;
    const button = target?.closest<HTMLElement>(RIPPLE_TARGET);
    if (!button) return;

    const rect = button.getBoundingClientRect();
    const size = Math.max(rect.width, rect.height, 24) * 1.8;
    const ripple = doc.createElement('span');
    ripple.className = 'wm-ripple';
    ripple.style.setProperty('--wm-ripple-x', `${event.clientX - rect.left}px`);
    ripple.style.setProperty('--wm-ripple-y', `${event.clientY - rect.top}px`);
    ripple.style.setProperty('--wm-ripple-size', `${size}px`);
    button.appendChild(ripple);
    let timer = 0;
    const remove = (): void => {
      window.clearTimeout(timer);
      ripple.remove();
    };
    timer = window.setTimeout(remove, 700);
    ripple.addEventListener('animationend', remove, { once: true });
  };

  doc.addEventListener('pointerdown', onPointerDown, true);
  return () => doc.removeEventListener('pointerdown', onPointerDown, true);
}
