import type { ReactElement } from 'react';
import type { WindowIcon } from './types.js';

const IMAGE_SOURCE = /^(?:https?:|data:image\/|blob:|\/|\.{1,2}\/)/i;
const IMAGE_EXTENSION = /\.(?:png|jpe?g|gif|webp|svg|avif|ico)(?:[?#].*)?$/i;

/** Render icon content (no dot fallback); returns null when no icon is configured. */
export function renderWindowIconContent(icon: WindowIcon | undefined): ReactElement | null {
  if (icon === undefined || icon === null || icon === false || icon === true) return null;

  if (
    typeof icon === 'object' &&
    !Array.isArray(icon) &&
    !('$$typeof' in icon) &&
    'src' in icon &&
    typeof (icon as { src?: unknown }).src === 'string'
  ) {
    const source = icon as { src: string; alt?: string };
    return <img className="wm-icon-image" src={source.src} alt={source.alt ?? ''} />;
  }

  if (typeof icon === 'string' && (IMAGE_SOURCE.test(icon) || IMAGE_EXTENSION.test(icon))) {
    return <img className="wm-icon-image" src={icon} alt="" />;
  }

  return <>{icon}</>;
}

export function renderDockIcon(icon: WindowIcon | undefined): ReactElement {
  return renderWindowIconContent(icon) ?? <span className="wm-dock-dot" />;
}
