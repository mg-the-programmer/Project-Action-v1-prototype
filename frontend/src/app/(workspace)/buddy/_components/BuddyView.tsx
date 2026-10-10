"use client";

import { call } from "@/shared/lib/organizer-client";
import { date } from "@/shared/workspace/presentation";
import { useWorkspaceContext } from "@/shared/workspace/WorkspaceContext";

export function BuddyView() {
  const { act, connectionCard, empty, go, heading, sourceButton, state } = useWorkspaceContext();

    const links = state!.links.filter((l) => l.status !== "irrelevant");
    return (
      <>
        {heading(
          "A buddy who remembers.",
          "Earlier moments, in your own words. You decide what still fits.",
          <button onClick={() => go("NewJournal")}>Start a reflection</button>,
        )}
        {links.length
          ? links.slice().reverse().map(connectionCard)
          : empty(
              "Give your buddy a little history.",
              "Import old journals, then reflect on a new thought. Related moments will appear with their sources.",
            )}
        <details>
          <summary>
            Reminders marked irrelevant ·{" "}
            {state!.links.filter((l) => l.status === "irrelevant").length}
          </summary>
          {state!.links
            .filter((l) => l.comments.length > 0 || l.status === "irrelevant")
            .map((l) => (
              <article className="oa-record" key={l.id}>
                <h3>{l.label}</h3>
                {l.comments.map((c, n) => (
                  <p key={n}>
                    {date(c.at)} · {c.text}
                  </p>
                ))}
                {sourceButton(l.to)}
                {l.status === "irrelevant" && (
                  <button
                    onClick={() =>
                      void act(
                        () =>
                          call(`links/${l.id}`, "PATCH", {
                            status: "suggested",
                          }),
                        "Reminder restored. Earlier comments are preserved.",
                      )
                    }
                  >
                    Make relevant again
                  </button>
                )}
              </article>
            ))}
        </details>
      </>
    );

}
