const RIPPLE_TARGET = 'button.wm-control, button.wm-dock-item, button.wm-dock-grip';

/** Attach Material 3 ripples to buttons inside a `material` preset root. */
export function attachMaterialRipple(doc: Document): () => void {
  const onPointerDown = (event: PointerEvent): void => {
    const target = event.target as Element | null;
    const button = target?.closest<HTMLElement>(RIPPLE_TARGET);
    if (!button) return;
    const root = button.closest<HTMLElement>('.wm-root');
    if (root?.dataset.wmPreset !== 'material') return;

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
      doc.defaultView?.clearTimeout(timer);
      ripple.remove();
    };
    timer = doc.defaultView?.setTimeout(remove, 700) ?? 0;
    ripple.addEventListener('animationend', remove, { once: true });
  };

  doc.addEventListener('pointerdown', onPointerDown, true);
  return () => doc.removeEventListener('pointerdown', onPointerDown, true);
}
