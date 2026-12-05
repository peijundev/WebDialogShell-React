import { useCallback, useEffect, useRef, useState } from 'react';
import { Dock, Window, WindowManagerProvider, ZH_CN_LABELS } from '../src';
import type { DockPosition, Rect, ThemeMode, WindowHandle } from '../src';
import { attachMaterialRipple } from './ripple';

const IFRAME_URL = `data:text/html;charset=utf-8,${encodeURIComponent(
  '<h1>iframe 内容</h1><p>来自 Window 的 url 属性</p>',
)}`;

const WINDOWS = [
  { id: 'welcome', title: '欢迎', left: 120, top: 96, width: 560, height: 380 },
  { id: 'settings', title: '设置', left: 260, top: 150, width: 620, height: 440 },
  { id: 'notes', title: '备忘', left: 420, top: 210, width: 460, height: 320 },
  { id: 'hidden', title: '隐藏窗口', left: 180, top: 140, width: 480, height: 320 },
  { id: 'centered', title: '居中', left: 0, top: 0, width: 520, height: 360 },
  { id: 'auto', title: '自适应', left: 160, top: 120, width: 360, height: 240 },
  { id: 'iframe', title: '嵌入页', left: 220, top: 160, width: 560, height: 380 },
  { id: 'mounted', title: '挂载', left: 300, top: 200, width: 440, height: 300 },
];

export default function DemoApp(): React.JSX.Element {
  const [open, setOpen] = useState<string[]>(['welcome']);
  const [theme, setTheme] = useState<ThemeMode>('light');
  const [sampleTheme, setSampleTheme] = useState<
    'default' | 'macos' | 'material' | 'breeze'
  >('default');
  const [dockPosition, setDockPosition] = useState<DockPosition>('bottom');
  const [eventLog, setEventLog] = useState<string[]>([]);
  const [guardClose, setGuardClose] = useState(false);
  const [allowMove, setAllowMove] = useState(true);
  const [allowClose, setAllowClose] = useState(true);
  const [snapCorners, setSnapCorners] = useState(true);
  const [snapPreview, setSnapPreview] = useState(true);
  const [autoFocus, setAutoFocus] = useState(true);
  const [focusTrap, setFocusTrap] = useState(false);
  const [keyboardMoveResize, setKeyboardMoveResize] = useState(false);
  const [escapePolicy, setEscapePolicy] = useState<'fullscreen-first' | 'close' | 'none'>(
    'fullscreen-first',
  );
  const [dockAutoHide, setDockAutoHide] = useState(false);
  const [dockWrap, setDockWrap] = useState(false);
  const [dockOnlyMinimized, setDockOnlyMinimized] = useState(false);
  const [autoLines, setAutoLines] = useState(2);
  const [mountPoint, setMountPoint] = useState<HTMLDivElement | null>(null);
  const welcomeRef = useRef<WindowHandle>(null);
  const hiddenRef = useRef<WindowHandle>(null);
  const lastGeometryLogRef = useRef(0);
  const mountRef = useCallback((node: HTMLDivElement | null) => setMountPoint(node), []);

  useEffect(() => {
    if (sampleTheme === 'default') delete document.documentElement.dataset.wmDemoTheme;
    else document.documentElement.dataset.wmDemoTheme = sampleTheme;
    return () => {
      delete document.documentElement.dataset.wmDemoTheme;
    };
  }, [sampleTheme]);

  useEffect(() => attachMaterialRipple(document), []);

  function openWindow(id: string): void {
    setOpen((current) => (current.includes(id) ? current : [...current, id]));
  }

  function closeWindow(id: string): void {
    setOpen((current) => current.filter((item) => item !== id));
  }

  function logEvent(message: string): void {
    setEventLog((current) => [message, ...current].slice(0, 6));
  }

  function logGeometry(kind: 'move' | 'resize', rect: Rect): void {
    const now = Date.now();
    if (now - lastGeometryLogRef.current < 250) return;
    lastGeometryLogRef.current = now;
    logEvent(
      `${kind}: ${Math.round(rect.left)}, ${Math.round(rect.top)} · ${Math.round(rect.width)}×${Math.round(rect.height)}`,
    );
  }

  return (
    <WindowManagerProvider
      config={{
        theme,
        dockPosition,
        onDockPositionChange: setDockPosition,
        labels: ZH_CN_LABELS,
        snap: true,
        snapCorners,
        snapPreview,
        fullscreen: true,
        animationMs: 160,
        dockAutoHide,
        dockAutoHideDelay: 250,
        dockWrap,
        dockOnlyMinimized,
      }}
    >
      <div className="demo-shell">
        <header className="demo-topbar">
          <strong>webdialogshell-react</strong>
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
          <button
            type="button"
            className="demo-btn"
            onClick={() => welcomeRef.current?.move(160, 120)}
          >
            ref: 移动欢迎
          </button>
          <button
            type="button"
            className="demo-btn"
            onClick={() => welcomeRef.current?.resize(520, 360)}
          >
            ref: 缩放欢迎
          </button>
          <button
            type="button"
            className="demo-btn"
            onClick={() => welcomeRef.current?.minimize()}
          >
            ref: 最小化欢迎
          </button>
          <button
            type="button"
            className="demo-btn"
            onClick={() => welcomeRef.current?.restore()}
          >
            ref: 还原欢迎
          </button>
          <button
            type="button"
            className="demo-btn"
            onClick={() => hiddenRef.current?.show()}
          >
            ref: 显示隐藏窗口
          </button>
          <button
            type="button"
            className="demo-btn"
            onClick={() => hiddenRef.current?.hide()}
          >
            ref: 隐藏隐藏窗口
          </button>
          <span className="demo-spacer" />
          <label className="demo-field">
            主题
            <select
              value={theme}
              onChange={(event) => setTheme(event.target.value as ThemeMode)}
            >
              <option value="light">浅色</option>
              <option value="dark">深色</option>
              <option value="system">跟随系统</option>
            </select>
          </label>
          <label className="demo-field">
            示例主题
            <select
              value={sampleTheme}
              onChange={(event) =>
                setSampleTheme(
                  event.target.value as 'default' | 'macos' | 'material' | 'breeze',
                )
              }
            >
              <option value="default">默认</option>
              <option value="macos">macOS Sonoma</option>
              <option value="material">Material 3</option>
              <option value="breeze">KDE Breeze</option>
            </select>
          </label>
          <label className="demo-field">
            Dock
            <select
              value={dockPosition}
              onChange={(event) => setDockPosition(event.target.value as DockPosition)}
            >
              <option value="bottom">底部</option>
              <option value="left">左侧</option>
              <option value="right">右侧</option>
            </select>
          </label>
          <div className="demo-options">
            <label className="demo-check">
              <input
                type="checkbox"
                checked={guardClose}
                onChange={(event) => setGuardClose(event.target.checked)}
              />
              关闭确认
            </label>
            <label className="demo-check">
              <input
                type="checkbox"
                checked={allowMove}
                onChange={(event) => setAllowMove(event.target.checked)}
              />
              欢迎可移动
            </label>
            <label className="demo-check">
              <input
                type="checkbox"
                checked={allowClose}
                onChange={(event) => setAllowClose(event.target.checked)}
              />
              欢迎可关闭
            </label>
            <label className="demo-check">
              <input
                type="checkbox"
                checked={snapCorners}
                onChange={(event) => setSnapCorners(event.target.checked)}
              />
              四角分屏
            </label>
            <label className="demo-check">
              <input
                type="checkbox"
                checked={snapPreview}
                onChange={(event) => setSnapPreview(event.target.checked)}
              />
              吸附预览
            </label>
            <label className="demo-check">
              <input
                type="checkbox"
                checked={autoFocus}
                onChange={(event) => setAutoFocus(event.target.checked)}
              />
              自动聚焦
            </label>
            <label className="demo-check">
              <input
                type="checkbox"
                checked={focusTrap}
                onChange={(event) => setFocusTrap(event.target.checked)}
              />
              焦点圈定
            </label>
            <label className="demo-check">
              <input
                type="checkbox"
                checked={keyboardMoveResize}
                onChange={(event) => setKeyboardMoveResize(event.target.checked)}
              />
              键盘移动/缩放
            </label>
            <label className="demo-check">
              Esc
              <select
                value={escapePolicy}
                onChange={(event) =>
                  setEscapePolicy(
                    event.target.value as 'fullscreen-first' | 'close' | 'none',
                  )
                }
              >
                <option value="fullscreen-first">全屏优先</option>
                <option value="close">关闭</option>
                <option value="none">忽略</option>
              </select>
            </label>
            <label className="demo-check">
              <input
                type="checkbox"
                checked={dockAutoHide}
                onChange={(event) => setDockAutoHide(event.target.checked)}
              />
              Dock 自动隐藏
            </label>
            <label className="demo-check">
              <input
                type="checkbox"
                checked={dockWrap}
                onChange={(event) => setDockWrap(event.target.checked)}
              />
              Dock 换行
            </label>
            <label className="demo-check">
              <input
                type="checkbox"
                checked={dockOnlyMinimized}
                onChange={(event) => setDockOnlyMinimized(event.target.checked)}
              />
              仅最小化
            </label>
          </div>
        </header>

        <main className="demo-stage">
          <h1>窗口管理器 Demo</h1>
          <p>
            拖动标题栏移动，拖到边缘或四角分屏；双击标题栏最大化；最小化后进入 Dock；
            Dock 左侧手柄可拖到左 / 右 / 底部。
          </p>
          <p>提示：窗口位置会写入 localStorage，刷新后保持；「自适应」窗口会随内容改变尺寸。</p>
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

        {WINDOWS.filter((item) => open.includes(item.id)).map((item) => (
          <Window
            key={item.id}
            ref={item.id === 'welcome' ? welcomeRef : item.id === 'hidden' ? hiddenRef : undefined}
            id={item.id}
            title={item.title}
            defaultRect={{ left: item.left, top: item.top, width: item.width, height: item.height }}
            defaultPosition={item.id === 'centered' ? 'center' : undefined}
            defaultHidden={item.id === 'hidden'}
            minWidth={item.id === 'auto' ? 320 : 420}
            minHeight={item.id === 'auto' ? 200 : 260}
            maxWidth={item.id === 'centered' ? 640 : undefined}
            maxHeight={item.id === 'centered' ? 480 : undefined}
            autosize={item.id === 'auto'}
            url={item.id === 'iframe' ? IFRAME_URL : undefined}
            mount={item.id === 'mounted' ? mountPoint : undefined}
            controls={item.id === 'welcome' ? { move: allowMove, close: allowClose } : undefined}
            autoFocus={autoFocus}
            focusTrap={focusTrap}
            keyboardMoveResize={keyboardMoveResize}
            keyboardStep={16}
            escapePolicy={escapePolicy}
            onBeforeClose={guardClose ? () => window.confirm(`关闭「${item.title}」？`) : undefined}
            onClose={() => closeWindow(item.id)}
            onLoad={() => logEvent(`load: ${item.title}`)}
            onFocus={() => logEvent(`focus: ${item.title}`)}
            onBlur={() => logEvent(`blur: ${item.title}`)}
            onMove={(rect) => logGeometry('move', rect)}
            onResize={(rect) => logGeometry('resize', rect)}
            onMinimize={() => logEvent(`minimize: ${item.title}`)}
            onMaximize={() => logEvent(`maximize: ${item.title}`)}
            onFullscreen={() => logEvent(`fullscreen: ${item.title}`)}
            onRestore={() => logEvent(`restore: ${item.title}`)}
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
                  拖动标题栏到边缘或四角试试分屏；右上角可最小化、最大化、全屏。
                </p>
              </div>
            )}
          </Window>
        ))}

        <Dock />
      </div>
    </WindowManagerProvider>
  );
}
