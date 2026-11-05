"use client";

import { useState } from "react";
import Image from "next/image";
import {
  CALENDAR_STICKERS,
  MAX_CALENDAR_STICKERS,
  isCalendarStickerId,
  type CalendarStickerId,
} from "@/lib/calendar-stickers";
import styles from "./calendar-tool.module.css";

const STICKER_DRAG_TYPE = "application/x-calendar-sticker";

export function CalendarSticker({ id, size }: { id: CalendarStickerId; size: number }) {
  return <Image src={CALENDAR_STICKERS[id].src} alt="" width={size} height={size} draggable={false} />;
}

export function CalendarStickerPicker({ selected, disabled, onChange }: {
  selected: CalendarStickerId[];
  disabled: boolean;
  onChange: (next: CalendarStickerId[]) => void;
}) {
  const [dragging, setDragging] = useState(false);
  const full = selected.length >= MAX_CALENDAR_STICKERS;
  const toggle = (id: CalendarStickerId) => {
    if (disabled) return;
    if (selected.includes(id)) onChange(selected.filter(sticker => sticker !== id));
    else if (!full) onChange([...selected, id]);
  };

  return (
    <section className={styles.stickerPicker} aria-labelledby="calendar-sticker-heading">
      <h3 id="calendar-sticker-heading">ステッカー</h3>
      <p>クリックで付け外しできます。ドラッグする場合は選択欄へ。</p>
      <div className={styles.stickerPalette}>
        {Object.keys(CALENDAR_STICKERS).filter(isCalendarStickerId).map(id => {
          const active = selected.includes(id);
          const canDrag = !active && !full && !disabled;
          return (
            <button
              key={id}
              type="button"
              aria-pressed={active}
              disabled={disabled || (!active && full)}
              draggable={canDrag}
              onClick={() => toggle(id)}
              onDragStart={(event) => {
                if (!canDrag) { event.preventDefault(); return; }
                event.dataTransfer.setData(STICKER_DRAG_TYPE, id);
                event.dataTransfer.effectAllowed = "copy";
                setDragging(true);
              }}
              onDragEnd={() => setDragging(false)}
            >
              <CalendarSticker id={id} size={24} />{CALENDAR_STICKERS[id].label}
            </button>
          );
        })}
      </div>
      <div
        className={styles.stickerDrop}
        data-dragging={dragging}
        onDragOver={(event) => {
          if (!disabled && !full && event.dataTransfer.types.includes(STICKER_DRAG_TYPE)) {
            event.preventDefault();
            event.dataTransfer.dropEffect = "copy";
          }
        }}
        onDrop={(event) => {
          const id = event.dataTransfer.getData(STICKER_DRAG_TYPE);
          if (!event.dataTransfer.types.includes(STICKER_DRAG_TYPE)) return;
          event.preventDefault();
          setDragging(false);
          if (isCalendarStickerId(id) && !selected.includes(id)) toggle(id);
        }}
      >
        <span role="status">選択欄 {selected.length}/{MAX_CALENDAR_STICKERS}枚</span>
        <div className={styles.stickerSlots}>
          {Array.from({ length: MAX_CALENDAR_STICKERS }, (_, index) => {
            const id = selected[index];
            return id ? (
              <button key={id} type="button" aria-label={`${CALENDAR_STICKERS[id].label}を外す`} disabled={disabled} onClick={() => toggle(id)}>
                <CalendarSticker id={id} size={24} />
              </button>
            ) : <span key={index} className={styles.emptyStickerSlot} aria-hidden="true" />;
          })}
        </div>
      </div>
    </section>
  );
}
