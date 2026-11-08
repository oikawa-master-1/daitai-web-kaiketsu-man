'use client';

import { useState, type FormEvent } from 'react';
import Image from 'next/image';
import { decideLunch, lunchCaseError, MAX_LUNCH_NAME, MAX_LUNCH_REASON, type LunchCandidate, type LunchCase } from '@/lib/lunch-court';
import styles from './lunch-court-tool.module.css';

const EMPTY_CANDIDATE: LunchCandidate = { name: '', reason: '' };
const CANDIDATE_SLOTS = [0, 1] as const;
const PLACEHOLDERS = ['ラーメン', '定食'];

export function LunchCourtTool() {
  const [candidates, setCandidates] = useState<LunchCase>([EMPTY_CANDIDATE, EMPTY_CANDIDATE]);
  const [winner, setWinner] = useState<LunchCandidate | null>(null);
  const [submitted, setSubmitted] = useState(false);
  const error = submitted ? lunchCaseError(candidates) : null;

  function updateCandidate(index: 0 | 1, field: keyof LunchCandidate, value: string) {
    setCandidates(previous => {
      const next = { ...previous[index], [field]: value };
      return index === 0 ? [next, previous[1]] : [previous[0], next];
    });
    setWinner(null);
    setSubmitted(false);
  }

  function giveVerdict(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setSubmitted(true);
    if (!lunchCaseError(candidates)) setWinner(decideLunch(candidates));
  }

  return (
    <section className={styles.tool} aria-label="昼メシ裁判">
      <header className={styles.heading}>
        <Image src="/mascot/daibuman-09-thinking.png" alt="" width={64} height={64} unoptimized />
        <div>
          <p className={styles.title}>ダイブマン裁判長</p>
          <p>お昼の候補を2つ入力して、今日の一皿を決めよう。</p>
        </div>
      </header>

      <form onSubmit={giveVerdict}>
        <div className={styles.candidates}>
          {CANDIDATE_SLOTS.map(index => (
            <fieldset className={styles.candidate} key={index}>
              <legend>候補{index + 1}</legend>
              <label htmlFor={`lunch-name-${index}`}>候補名</label>
              <input id={`lunch-name-${index}`} type="text" value={candidates[index].name}
                maxLength={MAX_LUNCH_NAME} placeholder={PLACEHOLDERS[index]}
                onChange={event => updateCandidate(index, 'name', event.currentTarget.value)} />
              <label htmlFor={`lunch-reason-${index}`}>推しポイント（任意）</label>
              <textarea id={`lunch-reason-${index}`} value={candidates[index].reason}
                maxLength={MAX_LUNCH_REASON} rows={3} placeholder="今日はこれを食べたい理由"
                onChange={event => updateCandidate(index, 'reason', event.currentTarget.value)} />
            </fieldset>
          ))}
        </div>
        {error && <p className={styles.error} role="alert">{error}</p>}
        <div className={styles.actions}>
          <button className="button-link" type="submit">{winner ? 'もう一度判決を出す' : '判決を出す'}</button>
          <p>推しポイントは判決文に添えます。2つの候補から同じ確率で選びます。</p>
        </div>
      </form>

      <div className={styles.verdict} role="status">
        {winner && (
          <>
            <h2>判決</h2>
            <p>今日のお昼は <strong>{winner.name}</strong> に決定！</p>
            {winner.reason && <p className={styles.reason}>推しポイント「{winner.reason}」</p>}
          </>
        )}
      </div>
    </section>
  );
}
