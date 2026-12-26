"use client";

import { WorkspaceBackup } from "@/app/(workspace)/settings/_components/WorkspaceBackup";
import { NotionSettings } from "@/app/(workspace)/settings/_components/NotionSettings";
import { useWorkspaceContext } from "@/shared/workspace/WorkspaceContext";

export function SettingsView() {
  const { go, heading, setCustomization, state } = useWorkspaceContext();
  const cloud = state?.configuration.storage === "supabase";

    return (
      <>
        {heading(
          cloud ? "Your workspace in Supabase" : "Your workspace, on this computer.",
          cloud ? "Changes and original files are saved to Supabase." : "Originals and decisions survive a restart. External services are configured separately.",
        )}
        <div className="oa-settings">
          <div><h2>Workspace appearance</h2><p>Choose Home sections, title, theme, width, density and sidebar.</p><button onClick={() => setCustomization({ ...state!.preferences })}>Customize workspace</button></div>
          <div>
            <h2>Journal analysis</h2>
            <span className="oa-badge">
              {state!.configuration.ai
                ? "Existing AI configuration available"
                : "Needs configuration"}
            </span>
            <p>
              Uses the project’s existing chat model and server-side API key.
              Suggestions always wait for your review.
            </p>
          </div>
          <div>
            <h2>Voice transcription</h2>
            <span className="oa-badge">
              {state!.configuration.transcription
                ? "Provider configuration available"
                : "Needs configuration"}
            </span>
            <p>
              Uses ElevenLabs Scribe v2 for voice transcription. If
              unavailable, recordings remain playable and you can add a
              transcript.
            </p>
          </div>
          <div>
            <h2>Memory recreations</h2><span className="oa-badge">{state!.configuration.images ? "Image provider available" : "Needs configuration"}</span><p>Happy mornings can create optional AI illustrations from a scene you review. Your original memories remain independently available.</p><button onClick={() => go("Morning")}>Open Happy mornings</button>
          </div>
          <NotionSettings state={state!} />
          <WorkspaceBackup state={state!} />
        </div>
      </>
    );

}
