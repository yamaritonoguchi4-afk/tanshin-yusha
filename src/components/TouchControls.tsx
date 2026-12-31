import React, { useEffect, useRef, useState } from 'react';
import {
  AmmoElement,
  BodyClass,
  TouchControlConfig,
  TouchLayoutPreset,
} from '../game/types';

export const TOUCH_PRESET_VALUES: Record<TouchLayoutPreset, Partial<TouchControlConfig>> = {
  standard: {
    preset: 'standard',
    leftZoneWidthPct: 42,
    rightZoneWidthPct: 42,
    buttonScale: 1.0,
    opacity: 0.76,
    joystickOffsetX: 0,
    joystickOffsetY: 0,
    attackOffsetX: 0,
    attackOffsetY: 0,
    subBtnOffsetX: 0,
    subBtnOffsetY: 0,
  },
  compact: {
    preset: 'compact',
    leftZoneWidthPct: 34,
    rightZoneWidthPct: 34,
    buttonScale: 0.85,
    opacity: 0.7,
    joystickOffsetX: -12,
    joystickOffsetY: 16,
    attackOffsetX: 12,
    attackOffsetY: 18,
    subBtnOffsetX: 10,
    subBtnOffsetY: 14,
  },
  left_handed: {
    preset: 'left_handed',
    leftZoneWidthPct: 42,
    rightZoneWidthPct: 42,
    buttonScale: 1.0,
    opacity: 0.78,
    joystickOffsetX: 0,
    joystickOffsetY: 0,
    attackOffsetX: 0,
    attackOffsetY: 0,
    subBtnOffsetX: 0,
    subBtnOffsetY: 0,
  },
};

export function detectDevicePlatform(): 'pc' | 'touch' {
  if (typeof window === 'undefined') return 'pc';
  const ua = typeof navigator !== 'undefined' ? navigator.userAgent || '' : '';
  const isChromeOS = /\bCrOS\b/i.test(ua);
  const isIPadOS =
    /\bMacintosh\b/i.test(ua) &&
    typeof navigator !== 'undefined' &&
    navigator.maxTouchPoints > 1 &&
    !isChromeOS;
  const isMobileUA =
    isIPadOS ||
    /\b(iPhone|iPod|iPad|Android.*Mobile|Windows Phone)\b/i.test(ua) ||
    (/\bAndroid\b/i.test(ua) && !isChromeOS);

  const finePointer =
    typeof window.matchMedia === 'function' && window.matchMedia('(pointer: fine)').matches;
  const canHover =
    typeof window.matchMedia === 'function' && window.matchMedia('(hover: hover)').matches;
  const coarsePointer =
    typeof window.matchMedia === 'function' && window.matchMedia('(pointer: coarse)').matches;

  // Phones & dedicated tablets (including iPadOS) -> touch
  if (isMobileUA && !(finePointer && canHover)) {
    return 'touch';
  }
  // Chromebooks & touchscreen Windows/Mac laptops with trackpad/mouse -> PC
  if (isChromeOS) {
    return coarsePointer && !canHover ? 'touch' : 'pc';
  }
  if (finePointer && canHover) {
    return 'pc';
  }
  // Touch-only devices without fine hover pointer
  if (coarsePointer && !canHover) {
    return 'touch';
  }
  return 'pc';
}

export function detectIsTouchDevice(): boolean {
  return detectDevicePlatform() === 'touch';
}

export function shouldShowTouchControls(cfg?: TouchControlConfig): boolean {
  if (!cfg || cfg.enabled === 'auto') return detectIsTouchDevice();
  return cfg.enabled === 'on';
}

interface TouchControlsProps {
  config: TouchControlConfig;
  bodyClass: BodyClass;
  ammoElement: AmmoElement;
  isSniperEquipped: boolean;
  snipeMode: boolean;
  canToggleHole: boolean;
  playerLayer: 'ground' | 'underground';
  specialName: string | null;
  specialUsesLeft: number;
  specialCooldownLeft: number;
  isCharging: boolean;
  chargeRatio: number;
  onMove: (dx: number, dy: number) => void;
  onAim: (active: boolean, dx: number, dy: number) => void;
  onAttack: (held: boolean) => void;
  onAction: (held: boolean) => void;
  onSwitchWeapon: () => void;
  onReload: () => void;
  onSpecial: () => void;
  onToggleLayer: () => void;
  onSetAmmoElement: (el: AmmoElement) => void;
}

interface StickState {
  pointerId: number | null;
  originX: number;
  originY: number;
  dx: number;
  dy: number;
}

const STICK_RADIUS = 44;

export const TouchControls: React.FC<TouchControlsProps> = ({
  config,
  bodyClass,
  ammoElement,
  isSniperEquipped,
  snipeMode,
  canToggleHole,
  playerLayer,
  specialName,
  specialUsesLeft,
  specialCooldownLeft,
  isCharging,
  chargeRatio,
  onMove,
  onAim,
  onAttack,
  onAction,
  onSwitchWeapon,
  onReload,
  onSpecial,
  onToggleLayer,
  onSetAmmoElement,
}) => {
  const isLeftHanded = config.preset === 'left_handed';
  const scale = Math.max(0.7, Math.min(1.6, config.buttonScale || 1));
  const opacity = Math.max(0.3, Math.min(1, config.opacity ?? 0.76));

  const [moveStick, setMoveStick] = useState<StickState>({
    pointerId: null,
    originX: 0,
    originY: 0,
    dx: 0,
    dy: 0,
  });

  // Analog Attack + Aim stick state (only dragging this button changes facing/aim on touch!)
  const [attackStick, setAttackStick] = useState<{
    active: boolean;
    dx: number;
    dy: number;
    aiming: boolean;
    angle: number;
  }>({
    active: false,
    dx: 0,
    dy: 0,
    aiming: false,
    angle: 0,
  });

  const [actionPressed, setActionPressed] = useState(false);

  const moveZoneRef = useRef<HTMLDivElement | null>(null);
  const movePointerIdRef = useRef<number | null>(null);
  const moveOriginRef = useRef({ x: 0, y: 0 });

  const attackPadRef = useRef<HTMLDivElement | null>(null);
  const attackPointerIdRef = useRef<number | null>(null);
  const attackCenterRef = useRef({ x: 0, y: 0 });

  // Reset virtual inputs if unmounted mid-press
  useEffect(() => {
    return () => {
      onMove(0, 0);
      onAim(false, 0, 0);
      onAttack(false);
      onAction(false);
    };
  }, [onMove, onAim, onAttack, onAction]);

  const handleMoveDown = (e: React.PointerEvent<HTMLDivElement>) => {
    if (movePointerIdRef.current !== null) return;
    const rect = moveZoneRef.current?.getBoundingClientRect();
    if (!rect) return;
    e.currentTarget.setPointerCapture(e.pointerId);
    movePointerIdRef.current = e.pointerId;
    const ox = e.clientX - rect.left;
    const oy = e.clientY - rect.top;
    moveOriginRef.current = { x: ox, y: oy };
    setMoveStick({ pointerId: e.pointerId, originX: ox, originY: oy, dx: 0, dy: 0 });
    onMove(0, 0);
  };

  const handleMoveMove = (e: React.PointerEvent<HTMLDivElement>) => {
    if (movePointerIdRef.current !== e.pointerId) return;
    const rect = moveZoneRef.current?.getBoundingClientRect();
    if (!rect) return;
    const rawX = e.clientX - rect.left - moveOriginRef.current.x;
    const rawY = e.clientY - rect.top - moveOriginRef.current.y;
    const dist = Math.hypot(rawX, rawY);
    const clamped = Math.min(STICK_RADIUS, dist);
    const ang = Math.atan2(rawY, rawX);
    const px = dist > 0 ? Math.cos(ang) * clamped : 0;
    const py = dist > 0 ? Math.sin(ang) * clamped : 0;
    setMoveStick((prev) => ({ ...prev, dx: px, dy: py }));
    onMove(px / STICK_RADIUS, py / STICK_RADIUS);
  };

  const handleMoveEnd = (e: React.PointerEvent<HTMLDivElement>) => {
    if (movePointerIdRef.current !== e.pointerId) return;
    movePointerIdRef.current = null;
    setMoveStick({ pointerId: null, originX: 0, originY: 0, dx: 0, dy: 0 });
    onMove(0, 0);
  };

  const attackPadSize = Math.round(92 * scale);
  const attackKnobSize = Math.round(52 * scale);
  const attackStickRadius = Math.round(30 * scale);

  const handleAttackDown = (e: React.PointerEvent<HTMLDivElement>) => {
    e.stopPropagation();
    if (attackPointerIdRef.current !== null) return;
    const rect = attackPadRef.current?.getBoundingClientRect();
    if (!rect) return;
    e.currentTarget.setPointerCapture(e.pointerId);
    attackPointerIdRef.current = e.pointerId;
    const cx = rect.left + rect.width / 2;
    const cy = rect.top + rect.height / 2;
    attackCenterRef.current = { x: cx, y: cy };

    const rawX = e.clientX - cx;
    const rawY = e.clientY - cy;
    const dist = Math.hypot(rawX, rawY);
    const aiming = dist > 6;
    const clamped = Math.min(attackStickRadius, dist);
    const ang = Math.atan2(rawY, rawX);
    const px = aiming ? Math.cos(ang) * clamped : 0;
    const py = aiming ? Math.sin(ang) * clamped : 0;

    setAttackStick({ active: true, dx: px, dy: py, aiming, angle: ang });
    if (aiming) {
      onAim(true, rawX / dist, rawY / dist);
    }
    onAttack(true);
  };

  const handleAttackMove = (e: React.PointerEvent<HTMLDivElement>) => {
    if (attackPointerIdRef.current !== e.pointerId) return;
    e.stopPropagation();
    const rawX = e.clientX - attackCenterRef.current.x;
    const rawY = e.clientY - attackCenterRef.current.y;
    const dist = Math.hypot(rawX, rawY);
    const aiming = dist > 6;
    const clamped = Math.min(attackStickRadius, dist);
    const ang = Math.atan2(rawY, rawX);
    const px = dist > 0 ? Math.cos(ang) * clamped : 0;
    const py = dist > 0 ? Math.sin(ang) * clamped : 0;

    setAttackStick({ active: true, dx: px, dy: py, aiming, angle: ang });
    if (aiming) {
      onAim(true, rawX / dist, rawY / dist);
    }
  };

  const handleAttackEnd = (e: React.PointerEvent<HTMLDivElement>) => {
    if (attackPointerIdRef.current !== e.pointerId) return;
    e.stopPropagation();
    attackPointerIdRef.current = null;
    setAttackStick((prev) => ({ active: false, dx: 0, dy: 0, aiming: false, angle: prev.angle }));
    onAttack(false);
    // Stop active drag input while engine preserves the last aimed direction
    onAim(false, 0, 0);
  };

  const leftWidthPct = Math.max(25, Math.min(60, config.leftZoneWidthPct));
  const rightWidthPct = Math.max(25, Math.min(60, config.rightZoneWidthPct));

  const moveSideClass = isLeftHanded ? 'right-0' : 'left-0';
  const moveZoneWidth = isLeftHanded ? rightWidthPct : leftWidthPct;

  const stickSize = Math.round(104 * scale);
  const knobSize = Math.round(44 * scale);
  const subSize = Math.round(48 * scale);

  const actionLabel =
    bodyClass === 'witch' ? '飛翔' : bodyClass === 'thief' ? '疾走' : null;

  return (
    <div
      className="pointer-events-none absolute inset-0 z-20 overflow-hidden select-none touch-none"
      style={{ opacity }}
    >
      {/* Movement Zone (Joystick — moves character WITHOUT changing facing!) */}
      <div
        ref={moveZoneRef}
        onPointerDown={handleMoveDown}
        onPointerMove={handleMoveMove}
        onPointerUp={handleMoveEnd}
        onPointerCancel={handleMoveEnd}
        style={{ width: `${moveZoneWidth}%` }}
        className={`pointer-events-auto absolute top-0 bottom-0 ${moveSideClass} touch-none`}
      >
        {/* Resting Joystick Guide */}
        {moveStick.pointerId === null && (
          <div
            style={{
              width: stickSize,
              height: stickSize,
              bottom: 68 - config.joystickOffsetY,
              ...(isLeftHanded
                ? { right: 24 - config.joystickOffsetX }
                : { left: 24 + config.joystickOffsetX }),
            }}
            className="pointer-events-none absolute flex items-center justify-center rounded-full border-2 border-slate-500/45 bg-slate-900/15 backdrop-blur-[1px]"
          >
            <div
              style={{ width: knobSize, height: knobSize }}
              className="flex items-center justify-center rounded-full border border-slate-200/70 bg-slate-900/35 text-[10px] font-bold text-white/90"
            >
              移動
            </div>
          </div>
        )}

        {/* Active Dynamic Joystick */}
        {moveStick.pointerId !== null && (
          <div
            style={{
              width: stickSize,
              height: stickSize,
              left: moveStick.originX - stickSize / 2,
              top: moveStick.originY - stickSize / 2,
            }}
            className="pointer-events-none absolute flex items-center justify-center rounded-full border-2 border-blue-500/70 bg-slate-900/20"
          >
            <div
              style={{
                width: knobSize,
                height: knobSize,
                transform: `translate(${moveStick.dx}px, ${moveStick.dy}px)`,
              }}
              className="rounded-full border-2 border-white bg-blue-600/80 shadow"
            />
          </div>
        )}
      </div>

      {/* Action Buttons Cluster */}
      <div
        style={{
          bottom: 170 - config.subBtnOffsetY,
          ...(isLeftHanded
            ? { left: 16 + config.subBtnOffsetX }
            : { right: 16 - config.subBtnOffsetX }),
        }}
        className="pointer-events-auto absolute flex flex-col items-end gap-2 touch-none"
      >
        {/* Quick Element Pills */}
        <div
          className="flex items-center gap-1"
          style={{
            transform: `scale(${scale})`,
            transformOrigin: isLeftHanded ? 'left bottom' : 'right bottom',
          }}
        >
          {(
            [
              { el: 'blue', label: '青', cls: 'bg-blue-600 text-white border-blue-400' },
              { el: 'black', label: '黒', cls: 'bg-slate-900 text-white border-slate-600' },
              { el: 'yellow', label: '黄', cls: 'bg-amber-400 text-slate-950 border-amber-600' },
            ] as const
          ).map((item) => (
            <button
              key={item.el}
              type="button"
              onPointerDown={(e) => {
                e.stopPropagation();
                onSetAmmoElement(item.el);
              }}
              className={`h-8 w-8 rounded-full border text-[11px] font-bold shadow ${
                ammoElement === item.el
                  ? item.cls
                  : 'border-slate-400/70 bg-white/80 text-slate-800'
              }`}
            >
              {item.label}
            </button>
          ))}
        </div>

        {/* Sub Buttons Grid */}
        <div className="flex flex-wrap justify-end gap-1.5 max-w-[220px]">
          {canToggleHole && (
            <button
              type="button"
              onPointerDown={(e) => {
                e.stopPropagation();
                onToggleLayer();
              }}
              style={{ width: subSize, height: subSize }}
              className="flex flex-col items-center justify-center rounded-full border-2 border-amber-300 bg-amber-600 text-[10px] font-bold text-white shadow"
            >
              <span>{playerLayer === 'ground' ? '潜る' : '出る'}</span>
            </button>
          )}

          {actionLabel && (
            <button
              type="button"
              onPointerDown={(e) => {
                e.stopPropagation();
                e.currentTarget.setPointerCapture(e.pointerId);
                setActionPressed(true);
                onAction(true);
              }}
              onPointerUp={(e) => {
                e.stopPropagation();
                setActionPressed(false);
                onAction(false);
              }}
              onPointerCancel={(e) => {
                e.stopPropagation();
                setActionPressed(false);
                onAction(false);
              }}
              style={{ width: subSize, height: subSize }}
              className={`flex flex-col items-center justify-center rounded-full border-2 text-[10px] font-bold shadow ${
                actionPressed
                  ? 'border-cyan-200 bg-cyan-600 text-white'
                  : 'border-slate-300 bg-slate-800/80 text-white'
              }`}
            >
              <span>{actionLabel}</span>
            </button>
          )}

          {specialName && (
            <button
              type="button"
              onPointerDown={(e) => {
                e.stopPropagation();
                onSpecial();
              }}
              style={{ width: subSize, height: subSize }}
              className="flex flex-col items-center justify-center rounded-full border-2 border-emerald-300 bg-emerald-700/85 text-[10px] font-bold text-white shadow"
            >
              <span>特殊</span>
              <span className="font-mono text-[9px] leading-none">
                {specialCooldownLeft > 0 ? `${specialCooldownLeft}s` : specialUsesLeft}
              </span>
            </button>
          )}

          <button
            type="button"
            onPointerDown={(e) => {
              e.stopPropagation();
              onReload();
            }}
            style={{ width: subSize, height: subSize }}
            className="flex flex-col items-center justify-center rounded-full border-2 border-slate-300 bg-slate-800/80 text-[10px] font-bold text-white shadow"
          >
            <span>ﾘﾛｰﾄﾞ</span>
          </button>

          <button
            type="button"
            onPointerDown={(e) => {
              e.stopPropagation();
              onSwitchWeapon();
            }}
            style={{ width: subSize, height: subSize }}
            className="flex flex-col items-center justify-center rounded-full border-2 border-slate-300 bg-slate-800/80 text-[10px] font-bold text-white shadow"
          >
            <span>切替</span>
          </button>
        </div>
      </div>

      {/* Analog Attack + Aim Stick (dragging chooses 360° attack/facing direction!) */}
      <div
        ref={attackPadRef}
        onPointerDown={handleAttackDown}
        onPointerMove={handleAttackMove}
        onPointerUp={handleAttackEnd}
        onPointerCancel={handleAttackEnd}
        style={{
          width: attackPadSize,
          height: attackPadSize,
          bottom: 46 - config.attackOffsetY,
          ...(isLeftHanded
            ? { left: 22 + config.attackOffsetX }
            : { right: 158 - config.attackOffsetX }),
        }}
        className={`pointer-events-auto absolute flex items-center justify-center rounded-full border-2 shadow-lg touch-none transition-colors ${
          attackStick.active
            ? 'border-red-300 bg-red-900/35'
            : 'border-white/70 bg-slate-900/25'
        }`}
      >
        {/* Subtle cardinal aim tick markers */}
        <span className="pointer-events-none absolute top-1 h-1.5 w-0.5 rounded bg-white/50" />
        <span className="pointer-events-none absolute bottom-1 h-1.5 w-0.5 rounded bg-white/50" />
        <span className="pointer-events-none absolute left-1 h-0.5 w-1.5 rounded bg-white/50" />
        <span className="pointer-events-none absolute right-1 h-0.5 w-1.5 rounded bg-white/50" />

        {/* Live outer-ring direction marker while aiming */}
        {attackStick.aiming && (
          <div
            className="pointer-events-none absolute h-3 w-3 rounded-full border border-white bg-amber-400 shadow"
            style={{
              transform: `translate(${Math.cos(attackStick.angle) * (attackPadSize / 2 - 4)}px, ${Math.sin(attackStick.angle) * (attackPadSize / 2 - 4)}px)`,
            }}
          />
        )}

        {/* Movable inner thumbstick knob */}
        <div
          style={{
            width: attackKnobSize,
            height: attackKnobSize,
            transform: `translate(${attackStick.dx}px, ${attackStick.dy}px)`,
          }}
          className={`pointer-events-none flex flex-col items-center justify-center rounded-full border-2 font-bold text-white shadow ${
            attackStick.active
              ? 'border-amber-200 bg-red-600'
              : 'border-white/90 bg-blue-600/90'
          }`}
        >
          <span className="text-[11px] leading-none">
            {isCharging
              ? isSniperEquipped || snipeMode
                ? `狙撃${Math.round(chargeRatio * 100)}%`
                : `${Math.round(chargeRatio * 100)}%`
              : isSniperEquipped
              ? '狙撃'
              : '攻撃'}
          </span>
          {!isCharging && (
            <span className="mt-0.5 text-[8px] font-medium opacity-85 leading-none">
              {isSniperEquipped ? '長押狙' : '向き'}
            </span>
          )}
        </div>
      </div>
    </div>
  );
};
