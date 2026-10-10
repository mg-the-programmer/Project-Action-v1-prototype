import type { ReactNode } from "react";

export function empty(title: string, text: string, children?: ReactNode) {
    return (
      <section className="oa-empty">
        <h2>{title}</h2>
        <p>{text}</p>
        {children && <div className="oa-actions">{children}</div>}
      </section>
    );
  }
