import { useCallback, useRef, useState } from 'react';
import { Dock, Window, WindowManagerProvider, ZH_CN_LABELS } from '../src';
import type { DockPosition, Rect, WindowHandle, WindowPosition } from '../src';
import DemoSettings, { type DemoSettingsValue } from './DemoSettings';
import { DEFAULT_DEMO_SETTINGS } from './demoSettings';

const SESSION_ID = `d${Date.now().toString(36)}`;

const IFRAME_URL = `data:text/html;charset=utf-8,${encodeURIComponent(
  '<h1>iframe 内容</h1><p>来自 Window 的 url 属性</p>',
)}`;

const WINDOWS = [
  { id: 'welcome', title: '欢迎', left: 120, top: 96, width: 560, height: 380 },
  { id: 'settings', title: '设置', left: 0, top: 0, width: 760, height: 620 },
  { id: 'notes', title: '备忘', left: 420, top: 210, width: 460, height: 320 },
  { id: 'hidden', title: '隐藏窗口', left: 180, top: 140, width: 480, height: 320 },
  { id: 'centered', title: '居中', left: 0, top: 0, width: 520, height: 360 },
  { id: 'auto', title: '自适应', left: 160, top: 120, width: 360, height: 240 },
  { id: 'iframe', title: '嵌入页', left: 220, top: 160, width: 560, height: 380 },
  { id: 'mounted', title: '挂载', left: 300, top: 200, width: 440, height: 300 },
];

export default function DemoApp(): React.JSX.Element {
  const [open, setOpen] = useState<string[]>(['welcome', 'settings']);
  const [settings, setSettings] = useState<DemoSettingsValue>(DEFAULT_DEMO_SETTINGS);
  const [eventLog, setEventLog] = useState<string[]>([]);
  const [autoLines, setAutoLines] = useState(2);
  const [mountPoint, setMountPoint] = useState<HTMLDivElement | null>(null);
  const [customWindows, setCustomWindows] = useState<number[]>([]);
  const welcomeRef = useRef<WindowHandle>(null);
  const hiddenRef = useRef<WindowHandle>(null);
  const customSeq = useRef(0);
  const lastGeometryLogRef = useRef(0);
  const mountRef = useCallback((node: HTMLDivElement | null) => setMountPoint(node), []);

  function update<K extends keyof DemoSettingsValue>(
    key: K,
    value: DemoSettingsValue[K],
  ): void {
    setSettings((current) => ({ ...current, [key]: value }));
  }

  function openWindow(id: string): void {
    setOpen((current) => (current.includes(id) ? current : [...current, id]));
  }

  function closeWindow(id: string): void {
    setOpen((current) => current.filter((item) => item !== id));
  }

  function createWindow(): void {
    customSeq.current += 1;
    setCustomWindows((current) => [...current, customSeq.current]);
  }

  function logEvent(message: string): void {
    setEventLog((current) => [message, ...current].slice(0, 8));
  }

  function logGeometry(kind: 'move' | 'resize', rect: Rect): void {
    const now = Date.now();
    if (now - lastGeometryLogRef.current < 250) return;
    lastGeometryLogRef.current = now;
    logEvent(
      `${kind}: ${Math.round(rect.left)}, ${Math.round(rect.top)} · ${Math.round(rect.width)}×${Math.round(rect.height)}`,
    );
  }

  function resolveNewPosition(): WindowPosition | undefined {
    switch (settings.positionMode) {
      case 'center':
        return 'center';
      case 'percent':
        return { left: `${settings.positionLeft}%`, top: `${settings.positionTop}%` };
      case 'absolute':
        return { left: settings.absoluteLeft, top: settings.absoluteTop };
      case 'left':
        return { left: settings.edgeOffset };
      case 'right':
        return { right: settings.edgeOffset };
      case 'top':
        return { top: settings.edgeOffset };
      case 'bottom':
        return { bottom: settings.edgeOffset };
      default:
        return undefined;
    }
  }

  const newWindowPosition = resolveNewPosition();

  const sharedWindowProps = {
    minWidth: settings.minWidth,
    minHeight: settings.minHeight,
    maxWidth: settings.maxWidth > 0 ? settings.maxWidth : undefined,
    maxHeight: settings.maxHeight > 0 ? settings.maxHeight : undefined,
    resizable: settings.resizable,
    autosize: settings.autosize,
    autoFocus: settings.autoFocus,
    focusTrap: settings.focusTrap,
    snapPreset: settings.snapPreset === 'none' ? undefined : settings.snapPreset,
    modal: settings.modal,
    closeOnBackdrop: settings.closeOnBackdrop,
    keyboardMoveResize: settings.keyboardMoveResize,
    keyboardStep: settings.keyboardStep,
    escapePolicy: settings.escapePolicy,
    closeOnEscape: settings.closeOnEscape,
  };

  const apiActions = (
    <>
      <button type="button" className="demo-btn" onClick={() => welcomeRef.current?.move(160, 120)}>
        ref: 移动欢迎
      </button>
      <button type="button" className="demo-btn" onClick={() => welcomeRef.current?.resize(520, 360)}>
        ref: 缩放欢迎
      </button>
      <button type="button" className="demo-btn" onClick={() => welcomeRef.current?.minimize()}>
        ref: 最小化欢迎
      </button>
      <button type="button" className="demo-btn" onClick={() => welcomeRef.current?.restore()}>
        ref: 还原欢迎
      </button>
      <button type="button" className="demo-btn" onClick={() => hiddenRef.current?.show()}>
        ref: 显示隐藏窗口
      </button>
      <button type="button" className="demo-btn" onClick={() => hiddenRef.current?.hide()}>
        ref: 隐藏隐藏窗口
      </button>
    </>
  );

  const commonWindowEvents = (title: string) => ({
    onLoad: () => logEvent(`load: ${title}`),
    onFocus: () => logEvent(`focus: ${title}`),
    onBlur: () => logEvent(`blur: ${title}`),
    onMove: (rect: Rect) => logGeometry('move', rect),
    onResize: (rect: Rect) => logGeometry('resize', rect),
    onMinimize: () => logEvent(`minimize: ${title}`),
    onMaximize: () => logEvent(`maximize: ${title}`),
    onFullscreen: () => logEvent(`fullscreen: ${title}`),
    onRestore: () => logEvent(`restore: ${title}`),
  });

  return (
    <WindowManagerProvider
      config={{
        enabled: settings.enabled,
        dock: settings.dock,
        dockPosition: settings.dockPosition,
        dockAutoHide: settings.dockAutoHide,
        dockAutoHideDelay: settings.dockAutoHideDelay,
        dockWrap: settings.dockWrap,
        dockOnlyMinimized: settings.dockOnlyMinimized,
        dockStyle: settings.dockStyle,
        dockItemDisplay: settings.dockItemDisplay,
        onDockPositionChange: (position: DockPosition) => update('dockPosition', position),
        snap: settings.snap,
        snapThreshold: settings.snapThreshold,
        snapCorners: settings.snapCorners,
        snapPreview: settings.snapPreview,
        fullscreen: settings.fullscreen,
        animationMs: settings.animationMs,
        breakpoint: settings.breakpoint,
        zIndexBase: settings.zIndexBase,
        theme: settings.theme,
        themePreset: settings.themePreset,
        ripple: settings.ripple,
        contextMenu: settings.contextMenu,
        minimizeEffect: settings.minimizeEffect,
        labels: settings.labels === 'zh' ? ZH_CN_LABELS : undefined,
        storage: settings.persist ? undefined : null,
      }}
    >
      <div className="demo-shell">
        <header className="demo-topbar">
          <strong>@peijundev/libwebdialogshell-react</strong>
          {WINDOWS.map((item) => (
            <button
              key={item.id}
              type="button"
              className="demo-btn"
              onClick={() => openWindow(item.id)}
            >
              打开「{item.title}」
            </button>
          ))}
          <span className="demo-spacer" />
          <span className="demo-topbar-hint">所有可调项在「设置」窗口</span>
        </header>

        <main className="demo-stage">
          <h1>窗口管理器 Demo</h1>
          <p>
            「设置」窗口集中展示全部 Manager config 与新窗口默认值；修改即时生效。
            拖动标题栏移动，拖到边缘或四角分屏，右键标题栏或 Dock 项打开菜单。
          </p>
          <div ref={mountRef} className="demo-mount">
            <strong>mount 挂载点</strong>
            <span>{mountPoint ? '已连接：打开「挂载」窗口' : '等待挂载点'}</span>
          </div>
          <section className="demo-event-log" aria-live="polite">
            <strong>窗口事件</strong>
            {eventLog.length > 0 ? (
              <ol>
                {eventLog.map((line, index) => (
                  <li key={`${index}-${line}`}>{line}</li>
                ))}
              </ol>
            ) : (
              <p>操作窗口后在此显示 focus / blur / move / resize / 状态事件。</p>
            )}
          </section>
        </main>

        {WINDOWS.filter((item) => open.includes(item.id)).map((item) => {
          if (item.id === 'settings') {
            return (
              <Window
                key={item.id}
                id={item.id}
                title={item.title}
                defaultRect={{ left: 0, top: 0, width: item.width, height: item.height }}
                defaultPosition="center"
                minWidth={520}
                minHeight={420}
                autoFocus={settings.autoFocus}
                snapPreset={settings.snapPreset === 'none' ? undefined : settings.snapPreset}
                modal={settings.modal}
                closeOnBackdrop={settings.closeOnBackdrop}
                onClose={() => closeWindow(item.id)}
                {...commonWindowEvents(item.title)}
              >
                <DemoSettings
                  settings={settings}
                  update={update}
                  onCreateWindow={createWindow}
                  onReset={() => setSettings(DEFAULT_DEMO_SETTINGS)}
                  customCount={customWindows.length}
                  actions={apiActions}
                />
              </Window>
            );
          }

          return (
            <Window
              key={item.id}
              ref={item.id === 'welcome' ? welcomeRef : item.id === 'hidden' ? hiddenRef : undefined}
              id={item.id}
              title={item.title}
              defaultRect={{ left: item.left, top: item.top, width: item.width, height: item.height }}
              defaultPosition={item.id === 'centered' ? 'center' : undefined}
              defaultHidden={item.id === 'hidden'}
              {...sharedWindowProps}
              maxWidth={item.id === 'centered' ? 640 : sharedWindowProps.maxWidth}
              maxHeight={item.id === 'centered' ? 480 : sharedWindowProps.maxHeight}
              autosize={item.id === 'auto' || sharedWindowProps.autosize}
              url={item.id === 'iframe' ? IFRAME_URL : undefined}
              mount={item.id === 'mounted' ? mountPoint : undefined}
              controls={settings.controls}
              onBeforeClose={
                settings.guardClose ? () => window.confirm(`关闭「${item.title}」？`) : undefined
              }
              onClose={() => closeWindow(item.id)}
              {...commonWindowEvents(item.title)}
            >
              {item.id === 'auto' ? (
                <div className="demo-window-body">
                  <h3>{item.title}</h3>
                  {Array.from({ length: autoLines }, (_, index) => (
                    <p key={index}>自动尺寸内容行 {index + 1}</p>
                  ))}
                  <button
                    type="button"
                    className="demo-btn"
                    onClick={() => setAutoLines((count) => count + 1)}
                  >
                    增加一行
                  </button>
                </div>
              ) : (
                <div className="demo-window-body">
                  <h3>{item.title}</h3>
                  <p>这是「{item.title}」窗口的内容区域。</p>
                  <label>
                    示例输入
                    <input placeholder="在这里输入…" />
                  </label>
                  <p className="demo-hint">
                    拖动标题栏到边缘或四角试试分屏；右键标题栏打开菜单。
                  </p>
                </div>
              )}
            </Window>
          );
        })}

        {customWindows.map((index) => (
          <Window
            key={`custom-${SESSION_ID}-${index}`}
            id={`custom-${SESSION_ID}-${index}`}
            title={`自定义 ${index}`}
            defaultWidth={settings.defaultWidth}
            defaultHeight={settings.defaultHeight}
            defaultPosition={newWindowPosition}
            minWidth={settings.minWidth}
            minHeight={settings.minHeight}
            maxWidth={settings.maxWidth > 0 ? settings.maxWidth : undefined}
            maxHeight={settings.maxHeight > 0 ? settings.maxHeight : undefined}
            resizable={settings.resizable}
            autosize={settings.autosize}
            autoFocus={settings.autoFocus}
            focusTrap={settings.focusTrap}
            snapPreset={settings.snapPreset === 'none' ? undefined : settings.snapPreset}
            modal={settings.modal}
            closeOnBackdrop={settings.closeOnBackdrop}
            keyboardMoveResize={settings.keyboardMoveResize}
            keyboardStep={settings.keyboardStep}
            escapePolicy={settings.escapePolicy}
            closeOnEscape={settings.closeOnEscape}
            defaultMinimized={settings.defaultMinimized}
            defaultMaximized={settings.defaultMaximized}
            defaultFullscreen={settings.defaultFullscreen}
            defaultHidden={settings.defaultHidden}
            controls={settings.controls}
            onBeforeClose={
              settings.guardClose ? () => window.confirm(`关闭「自定义 ${index}」？`) : undefined
            }
            onClose={() =>
              setCustomWindows((current) => current.filter((value) => value !== index))
            }
            {...commonWindowEvents(`自定义 ${index}`)}
          >
            <div className="demo-window-body">
              <h3>自定义 {index}</h3>
              <p>该窗口使用「新窗口几何 / 行为 / 控件」设置创建。</p>
            </div>
          </Window>
        ))}

        <Dock />
      </div>
    </WindowManagerProvider>
  );
}
