"use client";

import { useState } from "react";
import { Chip } from "@/components/common";
import styles from "./page.module.css";

export default function CategoryChips() {
  const [selectedCategory, setSelectedCategory] = useState("아우터");

  return (
    <div className={styles.categories} role="group" aria-label="옷 카테고리">
      {["아우터", "상의", "하의", "신발", "소품"].map((label) => (
        <Chip
          key={label}
          selected={selectedCategory === label}
          onClick={() => setSelectedCategory(label)}
        >
          {label}
        </Chip>
      ))}
    </div>
  );
}
