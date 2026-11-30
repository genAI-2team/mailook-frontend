"use client";

import { useState } from "react";
import { Chip as CommonChip } from "@/components/common";

export default function Chip({ children, defaultPressed = false, multiple = false, pressed: controlledPressed, onPressedChange }) {
  const [internalPressed, setPressed] = useState(defaultPressed);
  const pressed = controlledPressed ?? internalPressed;

  return (
    <CommonChip selected={pressed} showCheck={multiple}
      onClick={() => {
        if (controlledPressed === undefined) setPressed(!pressed);
        onPressedChange?.(!pressed);
      }}
    >
      {children}
    </CommonChip>
  );
}
