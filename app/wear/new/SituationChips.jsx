"use client";

import { useState } from "react";
import { Chip } from "@/components/common";
import styles from "./page.module.css";

export default function SituationChips() {
  const [selectedSituation, setSelectedSituation] = useState("실내 위주");

  return (
    <div className={styles.situations} role="group" aria-label="오늘 상황">
      {["실내 위주", "야외 활동", "이동 많음", "격식 있는 자리"].map((label) => (
        <Chip
          key={label}
          selected={selectedSituation === label}
          onClick={() => setSelectedSituation(label)}
        >
          {label}
        </Chip>
      ))}
    </div>
  );
}
