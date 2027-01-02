import React, { useEffect, useRef } from 'react';
import {
  drawPixelSprite,
  OPERATOR_PORTRAITS,
  type OperatorMood,
  type OperatorSpeaker,
} from '../game/pixelSprites';

interface PixelPortraitProps {
  speaker: OperatorSpeaker;
  mood?: OperatorMood;
  size?: number;
  className?: string;
}

/**
 * Renders a razor-sharp Famicom-style 16x16 operator portrait from indexed pixel data.
 * Zero external image requests and <1KB per expression.
 */
export const PixelPortrait: React.FC<PixelPortraitProps> = ({
  speaker,
  mood = 'normal',
  size = 36,
  className = '',
}) => {
  const ref = useRef<HTMLCanvasElement | null>(null);

  useEffect(() => {
    const canvas = ref.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;
    ctx.clearRect(0, 0, canvas.width, canvas.height);
    const def = OPERATOR_PORTRAITS[speaker]?.[mood] || OPERATOR_PORTRAITS.human.normal;
    drawPixelSprite(ctx, def, canvas.width / 2, canvas.height / 2, canvas.width, 0);
  }, [speaker, mood]);

  return (
    <canvas
      ref={ref}
      width={32}
      height={32}
      style={{ width: size, height: size, imageRendering: 'pixelated' }}
      className={`shrink-0 rounded border border-slate-400/50 bg-slate-900/40 ${className}`}
    />
  );
};
