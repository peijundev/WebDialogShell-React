import { useRef, useState } from 'react';
import { Dock, Window, WindowManagerProvider, ZH_CN_LABELS } from '../src';
import type { DockPosition, ThemeMode, WindowHandle } from '../src';

const WINDOWS = [
  { id: 'welcome', title: '欢迎', left: 120, top: 96, width: 560, height: 380 },
  { id: 'settings', title: '设置', left: 260, top: 150, width: 620, height: 440 },
  { id: 'notes', title: '备忘', left: 420, top: 210, width: 460, height: 320 },
];

export default function DemoApp(): React.JSX.Element {
  const [open, setOpen] = useState<string[]>(['welcome']);
  const [theme, setTheme] = useState<ThemeMode>('light');
  const [dockPosition, setDockPosition] = useState<DockPosition>('bottom');
  const welcomeRef = useRef<WindowHandle>(null);

  function openWindow(id: string): void {
    setOpen((current) => (current.includes(id) ? current : [...current, id]));
  }

  function closeWindow(id: string): void {
    setOpen((current) => current.filter((item) => item !== id));
  }

  return (
    <WindowManagerProvider
      config={{
        theme,
        dockPosition,
        onDockPositionChange: setDockPosition,
        labels: ZH_CN_LABELS,
        snap: true,
        fullscreen: true,
        animationMs: 160,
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
        </header>

        <main className="demo-stage">
          <h1>窗口管理器 Demo</h1>
          <p>
            拖动标题栏移动，拖到屏幕边缘分屏；双击标题栏最大化；最小化后进入底部 Dock；
            Dock 左侧手柄可拖到左 / 右 / 底部。
          </p>
          <p>提示：窗口位置会写入 localStorage，刷新后保持。</p>
        </main>

        {WINDOWS.filter((item) => open.includes(item.id)).map((item) => (
          <Window
            key={item.id}
            ref={item.id === 'welcome' ? welcomeRef : undefined}
            id={item.id}
            title={item.title}
            defaultRect={{ left: item.left, top: item.top, width: item.width, height: item.height }}
            minWidth={420}
            minHeight={260}
            onClose={() => closeWindow(item.id)}
          >
            <div className="demo-window-body">
              <h3>{item.title}</h3>
              <p>这是「{item.title}」窗口的内容区域。</p>
              <label>
                示例输入
                <input placeholder="在这里输入…" />
              </label>
              <p className="demo-hint">
                拖动标题栏到边缘试试分屏；右上角可最小化、最大化、全屏。
              </p>
            </div>
          </Window>
        ))}

        <Dock />
      </div>
    </WindowManagerProvider>
  );
}
