import { test, expect, afterEach } from "bun:test";
import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join, resolve } from "node:path";
import { createApplication } from "./server";
import type { Providers, Analysis } from "./providers";
import type { Source } from "./model";
import { passageStart } from "./model";

const fixtures: ReturnType<typeof createApplication>[] = [];
const directories: string[] = [];
const mock: Providers = {
  configured: true,
  transcribe: async () => ({
    text: "I finished the orchard inventory prototype.",
    segments: [
      {
        text: "I finished the orchard inventory prototype.",
        start: 12,
        end: 16,
      },
    ],
  }),
  analyze: async (sources, context, items, mode) => ({
    items:
      mode === "organize"
        ? [
            {
              kind: "idea",
              title: "Explore orchard inventory",
              description:
                "Explore the inventory project described in this journal.",
              sourceId: sources[0].id,
              quote: sources[0].text.split("\n")[0],
            },
          ]
        : [],
    links: context.length
      ? [
          {
            from: sources[0].id,
            to: context[0].id,
            label: "Related inventory thought",
            reason:
              "Remember this earlier inventory thought? It may give this reflection context.",
            fromQuote: sources[0].text.split("\n")[0],
            toQuote: context[0].text.split("\n")[0],
          },
        ]
      : [],
  }),
};
function setup(providers = mock) {
  const directory = mkdtempSync(join(tmpdir(), "project-action-test-"));
  directories.push(directory);
  const application = createApplication(directory, providers);
  fixtures.push(application);
  return application;
}
async function api(
  app: ReturnType<typeof setup>,
  path: string,
  method = "GET",
  body?: unknown,
) {
  const response = await app.fetch(
    new Request("http://127.0.0.1:3011/api/" + path, {
      method,
      body:
        body instanceof FormData
          ? body
          : body === undefined
            ? undefined
            : JSON.stringify(body),
      headers:
        body instanceof FormData
          ? undefined
          : { "Content-Type": "application/json" },
    }),
  );
  return {
    status: response.status,
    body: response.headers.get("Content-Type")?.includes("json")
      ? await response.json()
      : await response.arrayBuffer(),
  };
}
function form(mode: string, file: File, threadId?: string) {
  const f = new FormData();
  f.set("mode", mode);
  f.append("files", file);
  if (threadId) f.set("threadId", threadId);
  return f;
}
afterEach(async () => {
  for (const fixture of fixtures) {
    await fixture.app.idle();
    fixture.store.close();
  }
  fixtures.length = 0;
  for (const directory of directories) {
    if (!resolve(directory).startsWith(join(tmpdir(), "project-action-test-")))
      throw new Error(
        "Refusing to remove a directory outside the test fixture location.",
      );
    rmSync(directory, { recursive: true, force: true });
  }
  directories.length = 0;
});

test("invalid batch selections save nothing and audio cue timestamps come from recorded segments", async () => {
  const application = setup();
  const input = form(
    "historical",
    new File(["An earlier journal"], "good.txt"),
  );
  input.append("files", new File(["unsupported"], "unsupported.exe"));
  expect((await api(application, "upload", "POST", input)).status).toBe(400);
  expect(application.store.read().sources).toHaveLength(0);
  expect(application.store.read().batches).toHaveLength(0);
  const source = {
    text: "Yesterday I finished the orchard inventory prototype.",
    segments: [
      { text: "Yesterday", start: 0 },
      { text: "I", start: 2 },
      { text: "finished", start: 3 },
      { text: "the", start: 4 },
      { text: "orchard", start: 5 },
      { text: "inventory", start: 6 },
      { text: "prototype.", start: 7 },
    ],
  } as Source;
  expect(passageStart(source, "finished the orchard inventory")).toBe(3);
  expect(passageStart(source, "This never happened")).toBeUndefined();
});

test("historical batch deduplicates uploads, preserves audio after failure, and retries without losing originals", async () => {
  let fail = true;
  const application = setup({
    ...mock,
    transcribe: async (...args) => {
      if (fail) throw new Error("Transcription unavailable.");
      return mock.transcribe(...args);
    },
  });
  const file = new File([new Uint8Array([0, 1, 2, 3])], "journal.wav", {
    type: "audio/wav",
  });
  const uploaded = await api(
    application,
    "upload",
    "POST",
    form("historical", file),
  );
  expect(uploaded.status).toBe(201);
  await application.app.idle();
  const source = application.store.read().sources[0];
  expect(source.status).toBe("failed");
  const audio = await api(application, `sources/${source.id}/audio`);
  expect(audio.status).toBe(200);
  expect(new Uint8Array(audio.body)).toEqual(new Uint8Array([0, 1, 2, 3]));
  fail = false;
  await api(application, `sources/${source.id}/retry`, "POST", {});
  await application.app.idle();
  expect(application.store.read().sources[0].status).toBe("ready");
  const duplicate = await api(
    application,
    "upload",
    "POST",
    form("historical", file),
  );
  expect(duplicate.body.duplicates).toBe(1);
  expect(application.store.read().sources).toHaveLength(1);
  expect(application.store.read().items[0].start).toBe(12);
});

test("ongoing reflection and follow-up retain individual sources; finish gates organized work", async () => {
  const application = setup();
  await api(
    application,
    "upload",
    "POST",
    form(
      "historical",
      new File(["I finished the orchard inventory prototype."], "earlier.txt"),
    ),
  );
  await application.app.idle();
  const thread = (
    await api(application, "threads", "POST", { title: "Inventory reflection" })
  ).body;
  await api(
    application,
    "upload",
    "POST",
    form(
      "current",
      new File(["I want to revisit orchard inventory."], "today.txt"),
      thread.id,
    ),
  );
  await application.app.idle();
  let state = application.store.read();
  const current = state.sources.find((s) => s.threadId === thread.id)!;
  expect(state.items.filter((i) => i.sourceId === current.id)).toHaveLength(0);
  expect(state.links[0].status).toBe("suggested");
  const early = await api(application, "items", "POST", {
    kind: "project",
    title: "Inventory",
    sourceId: current.id,
    quote: current.text,
  });
  expect(early.status).toBe(400);
  await api(
    application,
    "upload",
    "POST",
    form(
      "current",
      new File(["I want a simpler inventory next step."], "follow-up.txt"),
      thread.id,
    ),
  );
  await application.app.idle();
  expect(
    application.store.read().sources.filter((s) => s.threadId === thread.id),
  ).toHaveLength(2);
  await api(application, `threads/${thread.id}/finish`, "POST", {});
  await application.app.idle();
  state = application.store.read();
  expect(state.threads[0].status).toBe("finished");
  const proposal = state.items.find((i) => i.sourceId === current.id)!;
  expect(proposal.status).toBe("suggested");
  await api(application, `items/${proposal.id}`, "PATCH", {
    status: "confirmed",
  });
  expect(
    application.store.read().items.find((i) => i.id === proposal.id)!.status,
  ).toBe("confirmed");
});

test("invalid provider evidence is rejected; dismissals survive retries", async () => {
  const application = setup({
    ...mock,
    analyze: async (s, c, i, m) => {
      const r = await mock.analyze(s, c, i, m);
      r.items.push({
        kind: "achievement",
        title: "Invented achievement",
        description: "Fabricated",
        sourceId: s[0].id,
        quote: "This was never said.",
      });
      return r;
    },
  });
  await api(
    application,
    "upload",
    "POST",
    form("historical", new File(["Explore orchard inventory."], "source.txt")),
  );
  await application.app.idle();
  let state = application.store.read();
  expect(state.items).toHaveLength(1);
  await api(application, `items/${state.items[0].id}`, "PATCH", {
    status: "dismissed",
  });
  await api(application, `sources/${state.sources[0].id}/retry`, "POST", {});
  await application.app.idle();
  state = application.store.read();
  expect(state.items).toHaveLength(1);
  expect(state.items[0].status).toBe("dismissed");
});

test("task parent validation, editing, lane selection and completion persist across store reopen", async () => {
  const application = setup();
  const invalid = await api(application, "items", "POST", {
    kind: "task",
    title: "Test the inventory screen",
  });
  expect(invalid.status).toBe(400);
  const project = (
    await api(application, "items", "POST", {
      kind: "project",
      title: "Inventory prototype",
      description: "A usable first screen",
    })
  ).body;
  const task = (
    await api(application, "items", "POST", {
      kind: "task",
      title: "Try first screen",
      parentId: project.id,
    })
  ).body;
  await api(application, `items/${task.id}`, "PATCH", {
    done: true,
    title: "Review inventory screen",
  });
  await api(application, `items/${project.id}`, "PATCH", { lane: "Now" });
  const reopened = createApplication(application.store.directory, mock);
  fixtures.push(reopened);
  expect(reopened.store.read().items.find((i) => i.id === task.id)!.done).toBe(
    true,
  );
  expect(
    reopened.store.read().items.find((i) => i.id === project.id)!.lane,
  ).toBe("Now");
  expect(
    reopened.store.read().items.find((i) => i.id === task.id)!.history,
  ).toHaveLength(1);
});

test("irrelevant reminder requires comment and restoration preserves its earlier comments", async () => {
  let feedbackSeen = false;
  const application = setup({
    ...mock,
    analyze: async (sources, context, items, mode, feedback) => {
      if (
        feedback?.some(
          (link) =>
            link.status === "irrelevant" &&
            link.comments.some(
              (comment) =>
                comment.text === "This earlier approach no longer fits.",
            ),
        )
      )
        feedbackSeen = true;
      return mock.analyze(sources, context, items, mode, feedback);
    },
  });
  for (const text of [
    "Explore orchard inventory.",
    "Review orchard inventory today.",
  ]) {
    await api(
      application,
      "upload",
      "POST",
      form("historical", new File([text], text + ".txt")),
    );
    await application.app.idle();
  }
  const link = application.store.read().links[0];
  expect(link).toBeDefined();
  expect(
    (
      await api(application, `links/${link.id}`, "PATCH", {
        status: "irrelevant",
      })
    ).status,
  ).toBe(400);
  await api(application, `links/${link.id}`, "PATCH", {
    status: "irrelevant",
    comment: "This earlier approach no longer fits.",
  });
  const thread = (
    await api(application, "threads", "POST", { title: "Another reflection" })
  ).body;
  await api(
    application,
    "upload",
    "POST",
    form(
      "current",
      new File(["I am reconsidering orchard inventory today."], "next.txt"),
      thread.id,
    ),
  );
  await application.app.idle();
  expect(feedbackSeen).toBe(true);
  await api(application, `links/${link.id}`, "PATCH", { status: "suggested" });
  const restored = application.store.read().links[0];
  expect(restored.comments).toHaveLength(1);
  expect(restored.status).toBe("suggested");
});

test("provider failure keeps manual review usable and rejects foreign-origin mutations", async () => {
  const application = setup({
    ...mock,
    analyze: async () => {
      throw new Error("Analysis unavailable.");
    },
  });
  await api(
    application,
    "upload",
    "POST",
    form("historical", new File(["My actual words."], "real.txt")),
  );
  await application.app.idle();
  const source = application.store.read().sources[0];
  expect(source.text).toBe("My actual words.");
  expect(
    (
      await api(application, "items", "POST", {
        kind: "question",
        title: "What did I mean?",
        sourceId: source.id,
        quote: source.text,
      })
    ).status,
  ).toBe(201);
  const response = await application.fetch(
    new Request("http://127.0.0.1:3011/api/threads", {
      method: "POST",
      headers: {
        Origin: "https://unrelated.example",
        "Content-Type": "application/json",
      },
      body: "{}",
    }),
  );
  expect(response.status).toBe(403);
});

test("batch pairs audio with its existing transcript and keeps one playable source", async () => {
  let transcribed = false;
  const application = setup({
    ...mock,
    transcribe: async () => {
      transcribed = true;
      throw new Error("Should not need transcription.");
    },
  });
  const f = form(
    "historical",
    new File([new Uint8Array([5, 6, 7])], "reflection.m4a", {
      type: "audio/mp4",
    }),
  );
  f.append(
    "files",
    new File(
      [
        JSON.stringify({
          text: "I finished the orchard inventory prototype.",
          segments: [
            {
              text: "I finished the orchard inventory prototype.",
              start: 8,
              end: 11,
            },
          ],
        }),
      ],
      "reflection.m4a.json",
    ),
  );
  const result = await api(application, "upload", "POST", f);
  expect(result.status).toBe(201);
  await application.app.idle();
  const state = application.store.read();
  expect(state.sources).toHaveLength(1);
  expect(state.sources[0].audioFile).toBeDefined();
  expect(state.sources[0].transcriptFile).toBeDefined();
  expect(state.items[0].start).toBe(8);
  expect(transcribed).toBe(false);
});

test("changing a source cannot approve stale evidence; confirmed evidence and parent relationships are protected", async () => {
  const application = setup();
  await api(
    application,
    "upload",
    "POST",
    form("historical", new File(["Explore orchard inventory."], "entry.txt")),
  );
  await application.app.idle();
  const state = application.store.read();
  const source = state.sources[0],
    proposal = state.items[0];
  expect(
    (
      await api(application, `sources/${source.id}`, "PATCH", {
        text: "A corrected reflection about a different idea.",
      })
    ).status,
  ).toBe(200);
  expect(
    (
      await api(application, `items/${proposal.id}`, "PATCH", {
        status: "confirmed",
      })
    ).status,
  ).toBe(400);
  await api(application, "items", "POST", {
    kind: "learning",
    title: "Keep context",
    sourceId: source.id,
    quote: "A corrected reflection about a different idea.",
  });
  expect(
    (
      await api(application, `sources/${source.id}`, "PATCH", {
        text: "Rewrite the supporting evidence.",
      })
    ).status,
  ).toBe(400);
  expect(
    (
      await api(application, `sources/${source.id}`, "PATCH", {
        title: "A clearer journal title",
        text: "A corrected reflection about a different idea.",
      })
    ).status,
  ).toBe(200);
  const parent = (
    await api(application, "items", "POST", {
      kind: "project",
      title: "Parent project",
    })
  ).body;
  const child = (
    await api(application, "items", "POST", {
      kind: "project",
      title: "Child project",
      parentId: parent.id,
    })
  ).body;
  expect(
    (
      await api(application, `items/${parent.id}`, "PATCH", {
        parentId: child.id,
      })
    ).status,
  ).toBe(400);
  expect(
    (
      await api(application, `items/${parent.id}`, "PATCH", {
        kind: "learning",
      })
    ).status,
  ).toBe(400);
});
