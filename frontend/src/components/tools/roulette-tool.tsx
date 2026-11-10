'use client';

import { useEffect, useRef, useState } from 'react';
import { DEFAULT_ROULETTE_FIELDS, MAX_ROULETTE_CANDIDATES, MIN_ROULETTE_CANDIDATES, ROULETTE_COLORS, readRouletteCandidates, rouletteTargetAngle } from '@/lib/roulette-utils';
import styles from './roulette-tool.module.css';

const SPIN_MS = 1800;
const SLOW_SPIN_MS = 5500;

export function RouletteTool() {
  const [fields, setFields] = useState<string[]>(() => Array(DEFAULT_ROULETTE_FIELDS).fill(''));
  const [angle, setAngle] = useState(0);
  const [result, setResult] = useState<string | null>(null);
  const [duration, setDuration] = useState(0);
  const spinning = duration > 0;
  const timer = useRef<number | null>(null);
  useEffect(() => () => {
    if (timer.current !== null) window.clearTimeout(timer.current);
  }, []);

  const { candidates, error } = readRouletteCandidates(fields);
  const visibleError = candidates.length > 0 && error;
  const labels = error ? [] : candidates;
  const sectorCount = labels.length || 4;
  const sectorSize = 360 / sectorCount;
  const sectors = Array.from({ length: sectorCount }, (_, index) => (
    `${ROULETTE_COLORS[index]} ${index * sectorSize}deg ${(index + 1) * sectorSize}deg`
  ));
  const transition = {
    transitionDuration: `${duration}ms`,
    transitionTimingFunction: duration === SLOW_SPIN_MS ? 'cubic-bezier(.1, .58, .18, 1)' : 'cubic-bezier(.12, .72, .19, 1)',
  };

  function removeField(index: number) {
    if (fields.length <= MIN_ROULETTE_CANDIDATES) return;
    setFields(previous => previous.length > MIN_ROULETTE_CANDIDATES
      ? previous.filter((_, position) => position !== index)
      : previous);
    setAngle(0);
    setResult(null);
  }

  function spin(spinMs: number) {
    if (error || timer.current !== null) return;
    const winner = Math.floor(Math.random() * candidates.length);
    const choice = candidates[winner];
    setAngle(previous => rouletteTargetAngle(previous, candidates.length, winner));
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
      setResult(choice);
      return;
    }
    setDuration(spinMs);
    setResult(null);
    timer.current = window.setTimeout(() => {
      timer.current = null;
      setDuration(0);
      setResult(choice);
    }, spinMs);
  }

  return (
    <section className={styles.tool} aria-label="ルーレット">
      <fieldset className={styles.form} disabled={spinning} aria-describedby={visibleError ? 'roulette-hint roulette-error' : 'roulette-hint'}>
        <legend className="sr-only">抽選の候補</legend>
        <div className={styles.fields}>
          {fields.map((value, index) => (
            <div key={index} className={styles.field}>
              <label htmlFor={`roulette-candidate-${index}`}><span className={styles.swatch} style={{ backgroundColor: ROULETTE_COLORS[index] }} aria-hidden="true" />候補{index + 1}</label>
              <input
                id={`roulette-candidate-${index}`} type="text" value={value} autoFocus={index >= DEFAULT_ROULETTE_FIELDS}
                onChange={event => {
                  const next = event.target.value;
                  setFields(previous => previous.map((field, position) => position === index ? next : field));
                  setAngle(0);
                  setResult(null);
                }}
              />
              <button className={`button-secondary ${styles.remove}`} type="button" aria-label={`候補${index + 1}を削除`} disabled={fields.length <= MIN_ROULETTE_CANDIDATES} onClick={() => removeField(index)}>削除</button>
            </div>
          ))}
        </div>
        <p id="roulette-hint" className={styles.hint}>候補1から順に入力してください。</p>
        {visibleError && <p className={styles.error} id="roulette-error">{visibleError}</p>}
        <div className={styles.actions}>
          <button className="button-link" type="button" disabled={Boolean(error)} onClick={() => spin(SPIN_MS)}>回す</button>
          <button className="button-secondary" type="button" disabled={Boolean(error)} onClick={() => spin(SLOW_SPIN_MS)}>じっくり回す</button>
          <button className="button-secondary" type="button" disabled={fields.length >= MAX_ROULETTE_CANDIDATES} onClick={() => setFields(previous => previous.length < MAX_ROULETTE_CANDIDATES ? [...previous, ''] : previous)}>候補欄を追加</button>
        </div>
      </fieldset>
      <div className={styles.output}>
        <div className={styles.wheelFrame} aria-hidden="true">
          <span className={styles.pointer} />
          <div className={styles.wheel} style={{
            background: `conic-gradient(${sectors.join(', ')})`,
            transform: `rotate(${angle}deg)`,
            ...transition,
          }}>
            {labels.map((label, index) => {
              const center = (index + 0.5) * 2 * Math.PI / sectorCount;
              return <span key={index} className={styles.label} style={{
                left: `${50 + 34 * Math.sin(center)}%`,
                top: `${50 - 34 * Math.cos(center)}%`,
                transform: `translate(-50%, -50%) rotate(${-angle}deg)`,
                ...transition,
                maxWidth: labels.length > 8 ? '17%' : '26%',
              }}>{label}</span>;
            })}
          </div>
        </div>
        <p className={styles.result} role="status">
          {spinning ? '回転中…' : result === null ? 'ここに抽選結果が表示されます。' : <>結果 <strong>{result}</strong></>}
        </p>
      </div>
    </section>
  );
}
