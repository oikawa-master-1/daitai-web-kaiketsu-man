'use client';

import { useEffect, useRef, useState, type FormEvent } from 'react';
import Image from 'next/image';
import { decideLunch, lunchCaseError, MAX_LUNCH_CANDIDATES, MAX_LUNCH_NAME, MAX_LUNCH_REASON, MIN_LUNCH_CANDIDATES, type LunchCandidate, type LunchCase } from '@/lib/lunch-court';
import styles from './lunch-court-tool.module.css';

const EMPTY_CANDIDATE: LunchCandidate = { name: '', reason: '' };
const PLACEHOLDERS = ['ラーメン', '定食', 'カレー', 'そば', 'サンドイッチ'];
const VERDICT_GIF = '/mascot/daibuman-verdict.gif';
const JUDGE_IMAGE = '/mascot/daibuman-09-thinking.png';
const VERDICT_DELAY_MS = 1400;
const VERDICT_LOAD_TIMEOUT_MS = 4000;

export function LunchCourtTool() {
  const [candidates, setCandidates] = useState<LunchCase>([EMPTY_CANDIDATE, EMPTY_CANDIDATE]);
  const [winner, setWinner] = useState<LunchCandidate | null>(null);
  const [submitted, setSubmitted] = useState(false);
  const [pendingVerdict, setPendingVerdict] = useState<LunchCandidate | null>(null);
  const [animationRun, setAnimationRun] = useState(0);
  const [showStaticJudge, setShowStaticJudge] = useState(false);
  const verdictTimer = useRef<number | null>(null);
  const verdictRegion = useRef<HTMLDivElement>(null);
  const isJudging = pendingVerdict !== null;
  const error = submitted ? lunchCaseError(candidates) : null;

  useEffect(() => () => {
    if (verdictTimer.current !== null) window.clearTimeout(verdictTimer.current);
  }, []);

  useEffect(() => {
    if (isJudging || winner) verdictRegion.current?.scrollIntoView({ block: 'nearest' });
  }, [isJudging, winner]);

  function updateCandidates(next: LunchCase) {
    setCandidates(next);
    setWinner(null);
    setSubmitted(false);
  }

  function updateCandidate(index: number, field: keyof LunchCandidate, value: string) {
    updateCandidates(candidates.map((entry, position) => position === index ? { ...entry, [field]: value } : entry));
  }

  function revealVerdict(candidate: LunchCandidate) {
    if (verdictTimer.current !== null) window.clearTimeout(verdictTimer.current);
    verdictTimer.current = null;
    setPendingVerdict(null);
    setWinner(candidate);
  }

  function giveVerdict(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (verdictTimer.current !== null) return;
    setSubmitted(true);
    if (lunchCaseError(candidates)) return;

    const nextWinner = decideLunch(candidates);
    const prefersReducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    setShowStaticJudge(prefersReducedMotion);
    if (prefersReducedMotion) {
      revealVerdict(nextWinner);
      return;
    }

    setWinner(null);
    setAnimationRun(run => run + 1);
    setPendingVerdict(nextWinner);
    verdictTimer.current = window.setTimeout(() => revealVerdict(nextWinner), VERDICT_LOAD_TIMEOUT_MS);
  }

  return (
    <section className={styles.tool} aria-label="昼メシ裁判">
      <header className={styles.heading}>
        <Image src={JUDGE_IMAGE} alt="" width={64} height={64} unoptimized />
        <div>
          <p className={styles.title}>ダイブマン裁判長</p>
          <p>お昼の候補を2〜5件入力して、今日の一皿を決めよう。</p>
        </div>
      </header>

      <form onSubmit={giveVerdict}>
        <div className={styles.candidates}>
          {candidates.map((candidate, index) => (
            <fieldset className={styles.candidate} key={index} disabled={isJudging}>
              <legend>候補{index + 1}</legend>
              <label htmlFor={`lunch-name-${index}`}>候補名</label>
              <input id={`lunch-name-${index}`} type="text" value={candidate.name}
                maxLength={MAX_LUNCH_NAME} placeholder={PLACEHOLDERS[index]}
                onChange={event => updateCandidate(index, 'name', event.currentTarget.value)} />
              <label htmlFor={`lunch-reason-${index}`}>推しポイント（任意）</label>
              <textarea id={`lunch-reason-${index}`} value={candidate.reason}
                maxLength={MAX_LUNCH_REASON} rows={3} placeholder="今日はこれを食べたい理由"
                onChange={event => updateCandidate(index, 'reason', event.currentTarget.value)} />
              {candidates.length > MIN_LUNCH_CANDIDATES && (
                <button className={`button-secondary ${styles.remove}`} type="button" aria-label={`候補${index + 1}を削除`}
                  onClick={() => updateCandidates(candidates.filter((_, position) => position !== index))}>削除</button>
              )}
            </fieldset>
          ))}
        </div>
        {error && <p className={styles.error} role="alert">{error}</p>}
        <div className={styles.actions}>
          <button className="button-secondary" type="button" disabled={isJudging || candidates.length >= MAX_LUNCH_CANDIDATES}
            onClick={() => updateCandidates([...candidates, EMPTY_CANDIDATE])}>候補を追加</button>
          <button className="button-link" type="submit" disabled={isJudging}>
            {isJudging ? '審議中…' : winner ? 'もう一度判決を出す' : '判決を出す'}
          </button>
        </div>
      </form>

      <div className={styles.verdict} role="status" ref={verdictRegion}>
        {pendingVerdict && (
          <>
            <Image className={styles.verdictImage} src={`${VERDICT_GIF}?play=${animationRun}`} alt="" width={240} height={240} loading="eager" unoptimized
              onLoad={() => {
                if (verdictTimer.current === null) return;
                window.clearTimeout(verdictTimer.current);
                verdictTimer.current = window.setTimeout(() => revealVerdict(pendingVerdict), VERDICT_DELAY_MS);
              }}
              onError={() => revealVerdict(pendingVerdict)} />
            <p>裁判長が判決を出します。</p>
          </>
        )}
        {winner && (
          <>
            {showStaticJudge && <Image className={styles.verdictImage} src={JUDGE_IMAGE} alt="" width={64} height={64} unoptimized />}
            <h2>判決</h2>
            <p>今日のお昼は <strong>{winner.name}</strong> に決定！</p>
          </>
        )}
      </div>
    </section>
  );
}
