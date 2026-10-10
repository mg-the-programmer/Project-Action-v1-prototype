import type { ReactNode } from "react";

export function heading(title: string, subtitle: string, action?: ReactNode) {
    return (
      <header className="oa-heading">
        <div>
          <p className="oa-eyebrow">
            Project Action · your thoughts, connected
          </p>
          <h1>{title}</h1>
          <p>{subtitle}</p>
        </div>
        {action}
      </header>
    );
  }
