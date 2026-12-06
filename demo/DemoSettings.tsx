import type { ReactNode } from 'react';
import type {
  DockItemDisplay,
  DockPosition,
  DockStyleOption,
  EscapePolicy,
  MinimizeEffectOption,
  SnapZone,
  ThemeMode,
  ThemePreset,
  WindowControls,
} from '../src';

export type PositionMode =
  | 'none'
  | 'center'
  | 'absolute'
  | 'percent'
  | 'left'
  | 'right'
  | 'top'
  | 'bottom';

export interface DemoSettingsValue {
  enabled: boolean;
  dock: boolean;
  dockPosition: DockPosition;
  dockAutoHide: boolean;
  dockAutoHideDelay: number;
  dockWrap: boolean;
  dockOnlyMinimized: boolean;
  dockStyle: DockStyleOption;
  dockItemDisplay: DockItemDisplay;
  snap: boolean;
  snapThreshold: number;
  snapCorners: boolean;
  snapPreview: boolean;
  fullscreen: boolean;
  animationMs: number;
  breakpoint: number;
  zIndexBase: number;
  theme: ThemeMode;
  themePreset: ThemePreset;
  ripple: boolean;
  contextMenu: boolean;
  minimizeEffect: MinimizeEffectOption;
  labels: 'zh' | 'en';
  persist: boolean;
  defaultWidth: number;
  defaultHeight: number;
  minWidth: number;
  minHeight: number;
  maxWidth: number;
  maxHeight: number;
  resizable: boolean;
  autosize: boolean;
  autoFocus: boolean;
  focusTrap: boolean;
  modal: boolean;
  closeOnBackdrop: boolean;
  keyboardMoveResize: boolean;
  keyboardStep: number;
  escapePolicy: EscapePolicy;
  closeOnEscape: boolean;
  guardClose: boolean;
  positionMode: PositionMode;
  snapPreset: SnapZone | 'none';
  positionLeft: number;
  positionTop: number;
  absoluteLeft: number;
  absoluteTop: number;
  edgeOffset: number;
  defaultMinimized: boolean;
  defaultMaximized: boolean;
  defaultFullscreen: boolean;
  defaultHidden: boolean;
  controls: Required<WindowControls>;
}

export type DemoSettingsUpdate = <K extends keyof DemoSettingsValue>(
  key: K,
  value: DemoSettingsValue[K],
) => void;

function Section({ title, children }: { title: string; children: ReactNode }): React.JSX.Element {
  return (
    <section className="demo-settings-section">
      <h4>{title}</h4>
      <div className="demo-setting-grid">{children}</div>
    </section>
  );
}

function Toggle({
  label,
  checked,
  onChange,
}: {
  label: string;
  checked: boolean;
  onChange: (value: boolean) => void;
}): React.JSX.Element {
  return (
    <label className="demo-check demo-setting-toggle">
      <input type="checkbox" checked={checked} onChange={(event) => onChange(event.target.checked)} />
      {label}
    </label>
  );
}

function NumberField({
  label,
  value,
  min,
  max,
  step = 1,
  onChange,
}: {
  label: string;
  value: number;
  min: number;
  max: number;
  step?: number;
  onChange: (value: number) => void;
}): React.JSX.Element {
  const clampValue = (next: number): number => Math.min(max, Math.max(min, next));
  return (
    <label className="demo-setting">
      <span>{label}</span>
      <span className="demo-number">
        <input
          type="range"
          min={min}
          max={max}
          step={step}
          value={value}
          onChange={(event) => onChange(clampValue(Number(event.target.value)))}
        />
        <input
          type="number"
          min={min}
          max={max}
          step={step}
          value={value}
          onChange={(event) => {
            const next = Number(event.target.value);
            if (Number.isFinite(next)) onChange(clampValue(next));
          }}
        />
      </span>
    </label>
  );
}

function SelectField<T extends string>({
  label,
  value,
  options,
  onChange,
}: {
  label: string;
  value: T;
  options: Array<{ value: T; label: string }>;
  onChange: (value: T) => void;
}): React.JSX.Element {
  return (
    <label className="demo-setting">
      <span>{label}</span>
      <select value={value} onChange={(event) => onChange(event.target.value as T)}>
        {options.map((option) => (
          <option key={option.value} value={option.value}>
            {option.label}
          </option>
        ))}
      </select>
    </label>
  );
}

interface DemoSettingsProps {
  settings: DemoSettingsValue;
  update: DemoSettingsUpdate;
  onCreateWindow: () => void;
  onReset: () => void;
  customCount: number;
  actions?: ReactNode;
}

export default function DemoSettings({
  settings,
  update,
  onCreateWindow,
  onReset,
  customCount,
  actions,
}: DemoSettingsProps): React.JSX.Element {
  const positionOptions: Array<{ value: PositionMode; label: string }> = [
    { value: 'none', label: '按默认 rect' },
    { value: 'center', label: '居中' },
    { value: 'absolute', label: '绝对 px' },
    { value: 'percent', label: '百分比' },
    { value: 'left', label: '靠左' },
    { value: 'right', label: '靠右' },
    { value: 'top', label: '靠上' },
    { value: 'bottom', label: '靠下' },
  ];

  const controlLabels: Record<keyof WindowControls, string> = {
    minimize: '最小化按钮',
    maximize: '最大化按钮',
    fullscreen: '全屏按钮',
    close: '关闭按钮',
    move: '拖动能力',
    resize: '缩放能力',
  };

  return (
    <div className="demo-settings">
      <p className="demo-settings-intro">
        所有 Manager config 与 New Window 默认值都在这里。修改即时生效；初始状态只在新窗口挂载时生效。
      </p>

      <Section title="主题与外观">
        <SelectField
          label="主题模式"
          value={settings.theme}
          options={[
            { value: 'light', label: '浅色' },
            { value: 'dark', label: '深色' },
            { value: 'system', label: '跟随系统' },
          ]}
          onChange={(value) => update('theme', value)}
        />
        <SelectField
          label="主题预设"
          value={settings.themePreset}
          options={[
            { value: 'default', label: 'Default' },
            { value: 'macos', label: 'macOS Sonoma' },
            { value: 'material', label: 'Material 3' },
            { value: 'breeze', label: 'KDE Breeze' },
            { value: 'adwaita', label: 'GNOME Adwaita' },
          ]}
          onChange={(value) => update('themePreset', value)}
        />
        <SelectField
          label="界面语言"
          value={settings.labels}
          options={[
            { value: 'zh', label: '中文' },
            { value: 'en', label: 'English' },
          ]}
          onChange={(value) => update('labels', value)}
        />
        <SelectField
          label="最小化动画"
          value={settings.minimizeEffect}
          options={[
            { value: 'auto', label: '跟随主题' },
            { value: 'none', label: '无' },
            { value: 'genie', label: 'Genie' },
            { value: 'lamp', label: 'Magic Lamp' },
            { value: 'scale', label: 'Scale' },
          ]}
          onChange={(value) => update('minimizeEffect', value)}
        />
        <NumberField
          label="动画时长 ms"
          value={settings.animationMs}
          min={0}
          max={600}
          step={10}
          onChange={(value) => update('animationMs', value)}
        />
        <Toggle label="Material 涟漪" checked={settings.ripple} onChange={(value) => update('ripple', value)} />
        <Toggle
          label="右键菜单"
          checked={settings.contextMenu}
          onChange={(value) => update('contextMenu', value)}
        />
      </Section>

      <Section title="管理器">
        <Toggle label="启用窗口管理" checked={settings.enabled} onChange={(value) => update('enabled', value)} />
        <Toggle label="显示 Dock" checked={settings.dock} onChange={(value) => update('dock', value)} />
        <Toggle
          label="显示全屏按钮"
          checked={settings.fullscreen}
          onChange={(value) => update('fullscreen', value)}
        />
        <Toggle label="启用吸附" checked={settings.snap} onChange={(value) => update('snap', value)} />
        <Toggle
          label="四角分屏"
          checked={settings.snapCorners}
          onChange={(value) => update('snapCorners', value)}
        />
        <Toggle
          label="吸附预览"
          checked={settings.snapPreview}
          onChange={(value) => update('snapPreview', value)}
        />
        <NumberField
          label="吸附阈值 px"
          value={settings.snapThreshold}
          min={12}
          max={160}
          onChange={(value) => update('snapThreshold', value)}
        />
        <NumberField
          label="窄屏断点 px"
          value={settings.breakpoint}
          min={320}
          max={1920}
          step={10}
          onChange={(value) => update('breakpoint', value)}
        />
        <NumberField
          label="z-index 基数"
          value={settings.zIndexBase}
          min={0}
          max={10000}
          step={100}
          onChange={(value) => update('zIndexBase', value)}
        />
        <Toggle
          label="持久化窗口位置"
          checked={settings.persist}
          onChange={(value) => update('persist', value)}
        />
      </Section>

      <Section title="Dock">
        <SelectField
          label="停靠位置"
          value={settings.dockPosition}
          options={[
            { value: 'bottom', label: '底部' },
            { value: 'left', label: '左侧' },
            { value: 'right', label: '右侧' },
          ]}
          onChange={(value) => update('dockPosition', value)}
        />
        <SelectField
          label="Dock 样式"
          value={settings.dockStyle}
          options={[
            { value: 'auto', label: '跟随主题' },
            { value: 'plain', label: 'Plain' },
            { value: 'glass', label: 'Glass' },
            { value: 'tonal', label: 'Tonal' },
            { value: 'panel', label: 'Panel' },
          ]}
          onChange={(value) => update('dockStyle', value)}
        />
        <SelectField
          label="Dock 项显示"
          value={settings.dockItemDisplay}
          options={[
            { value: 'icon-title', label: '图标 + 标题' },
            { value: 'icon', label: '仅图标' },
            { value: 'title', label: '仅标题' },
          ]}
          onChange={(value) => update('dockItemDisplay', value)}
        />
        <Toggle
          label="自动隐藏"
          checked={settings.dockAutoHide}
          onChange={(value) => update('dockAutoHide', value)}
        />
        <NumberField
          label="自动隐藏延迟 ms"
          value={settings.dockAutoHideDelay}
          min={0}
          max={2000}
          step={50}
          onChange={(value) => update('dockAutoHideDelay', value)}
        />
        <Toggle label="换行" checked={settings.dockWrap} onChange={(value) => update('dockWrap', value)} />
        <Toggle
          label="仅显示最小化窗口"
          checked={settings.dockOnlyMinimized}
          onChange={(value) => update('dockOnlyMinimized', value)}
        />
      </Section>

      <Section title="新窗口几何">
        <NumberField
          label="默认宽"
          value={settings.defaultWidth}
          min={200}
          max={1600}
          step={10}
          onChange={(value) => update('defaultWidth', value)}
        />
        <NumberField
          label="默认高"
          value={settings.defaultHeight}
          min={160}
          max={1200}
          step={10}
          onChange={(value) => update('defaultHeight', value)}
        />
        <NumberField
          label="最小宽"
          value={settings.minWidth}
          min={100}
          max={1000}
          step={10}
          onChange={(value) => update('minWidth', value)}
        />
        <NumberField
          label="最小高"
          value={settings.minHeight}
          min={100}
          max={1000}
          step={10}
          onChange={(value) => update('minHeight', value)}
        />
        <NumberField
          label="最大宽（0 = 不限）"
          value={settings.maxWidth}
          min={0}
          max={2000}
          step={10}
          onChange={(value) => update('maxWidth', value)}
        />
        <NumberField
          label="最大高（0 = 不限）"
          value={settings.maxHeight}
          min={0}
          max={2000}
          step={10}
          onChange={(value) => update('maxHeight', value)}
        />
        <SelectField
          label="初始位置"
          value={settings.positionMode}
          options={positionOptions}
          onChange={(value) => update('positionMode', value)}
        />
        {settings.positionMode === 'percent' && (
          <>
            <NumberField
              label="left %"
              value={settings.positionLeft}
              min={0}
              max={100}
              onChange={(value) => update('positionLeft', value)}
            />
            <NumberField
              label="top %"
              value={settings.positionTop}
              min={0}
              max={100}
              onChange={(value) => update('positionTop', value)}
            />
          </>
        )}
        {settings.positionMode === 'absolute' && (
          <>
            <NumberField
              label="left px"
              value={settings.absoluteLeft}
              min={0}
              max={2000}
              step={10}
              onChange={(value) => update('absoluteLeft', value)}
            />
            <NumberField
              label="top px"
              value={settings.absoluteTop}
              min={0}
              max={2000}
              step={10}
              onChange={(value) => update('absoluteTop', value)}
            />
          </>
        )}
        {(settings.positionMode === 'left' ||
          settings.positionMode === 'right' ||
          settings.positionMode === 'top' ||
          settings.positionMode === 'bottom') && (
          <NumberField
            label="边缘偏移 px"
            value={settings.edgeOffset}
            min={0}
            max={2000}
            step={10}
            onChange={(value) => update('edgeOffset', value)}
          />
        )}
        <SelectField
          label="初始分屏"
          value={settings.snapPreset}
          options={[
            { value: 'none', label: '无' },
            { value: 'left', label: '左半屏' },
            { value: 'right', label: '右半屏' },
            { value: 'top', label: '最大化' },
            { value: 'bottom', label: '下半屏' },
            { value: 'top-left', label: '左上 1/4' },
            { value: 'top-right', label: '右上 1/4' },
            { value: 'bottom-left', label: '左下 1/4' },
            { value: 'bottom-right', label: '右下 1/4' },
          ]}
          onChange={(value) => update('snapPreset', value)}
        />
        <Toggle
          label="初始最小化"
          checked={settings.defaultMinimized}
          onChange={(value) => update('defaultMinimized', value)}
        />
        <Toggle
          label="初始最大化"
          checked={settings.defaultMaximized}
          onChange={(value) => update('defaultMaximized', value)}
        />
        <Toggle
          label="初始全屏"
          checked={settings.defaultFullscreen}
          onChange={(value) => update('defaultFullscreen', value)}
        />
        <Toggle
          label="初始隐藏"
          checked={settings.defaultHidden}
          onChange={(value) => update('defaultHidden', value)}
        />
        <Toggle label="可缩放" checked={settings.resizable} onChange={(value) => update('resizable', value)} />
        <Toggle label="内容自适应" checked={settings.autosize} onChange={(value) => update('autosize', value)} />
      </Section>

      <Section title="新窗口行为">
        <Toggle
          label="自动聚焦"
          checked={settings.autoFocus}
          onChange={(value) => update('autoFocus', value)}
        />
        <Toggle
          label="焦点圈定"
          checked={settings.focusTrap}
          onChange={(value) => update('focusTrap', value)}
        />
        <Toggle
          label="模态遮罩"
          checked={settings.modal}
          onChange={(value) => update('modal', value)}
        />
        <Toggle
          label="点击遮罩关闭"
          checked={settings.closeOnBackdrop}
          onChange={(value) => update('closeOnBackdrop', value)}
        />
        <Toggle
          label="键盘移动/缩放"
          checked={settings.keyboardMoveResize}
          onChange={(value) => update('keyboardMoveResize', value)}
        />
        <NumberField
          label="键盘步长 px"
          value={settings.keyboardStep}
          min={1}
          max={100}
          onChange={(value) => update('keyboardStep', value)}
        />
        <SelectField
          label="Esc 策略"
          value={settings.escapePolicy}
          options={[
            { value: 'fullscreen-first', label: '全屏优先' },
            { value: 'close', label: '关闭' },
            { value: 'none', label: '忽略' },
          ]}
          onChange={(value) => update('escapePolicy', value)}
        />
        <Toggle
          label="Esc 关闭"
          checked={settings.closeOnEscape}
          onChange={(value) => update('closeOnEscape', value)}
        />
        <Toggle
          label="关闭前确认"
          checked={settings.guardClose}
          onChange={(value) => update('guardClose', value)}
        />
      </Section>

      <Section title="标题栏控件">
        {(Object.keys(settings.controls) as Array<keyof WindowControls>).map((key) => (
          <Toggle
            key={key}
            label={controlLabels[key]}
            checked={settings.controls[key]}
            onChange={(value) =>
              update('controls', { ...settings.controls, [key]: value })
            }
          />
        ))}
      </Section>

      <section className="demo-settings-section">
        <h4>操作</h4>
        <div className="demo-settings-actions">
          <button type="button" className="demo-btn" onClick={onCreateWindow}>
            按当前设置新建窗口
          </button>
          <button type="button" className="demo-btn" onClick={onReset}>
            恢复默认设置
          </button>
          <span className="demo-settings-count">已创建 {customCount} 个自定义窗口</span>
        </div>
        {actions && <div className="demo-settings-actions">{actions}</div>}
        <p className="demo-settings-note">
          初始最小化 / 最大化 / 全屏 / 隐藏、尺寸与位置只在新窗口挂载时生效。
        </p>
      </section>
    </div>
  );
}
