"use client";

import { useEffect, useState, type ReactNode } from "react";

let hasHydratedOnce = false;

export default function Template({ children }: { children: ReactNode }) {
  const [animateEnter] = useState(() => hasHydratedOnce);

  useEffect(() => {
    hasHydratedOnce = true;
  }, []);

  return (
    <div className={animateEnter ? "route-stage route-stage-enter" : "route-stage"}>
      {children}
    </div>
  );
}
