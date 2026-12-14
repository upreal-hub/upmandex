"use client";

import { useState } from "react";

export default function PublicQuestProgress({ profileId }: { profileId: string }) {
  const [message, setMessage] = useState("");

  async function loadProgress() {
    setMessage("Loading collection milestones…");
    try {
      const response = await fetch(`/api/quest-journal?view=public&profile=${encodeURIComponent(profileId)}`, { cache: "no-store" });
      if (!response.ok) throw new Error();
      const { reached } = await response.json() as { reached: string[] };
      setMessage(`${reached.length} collection milestone${reached.length === 1 ? "" : "s"} reached.`);
    } catch {
      setMessage("Collection milestones are temporarily unavailable.");
    }
  }

  return <details onToggle={event => {
    if (event.currentTarget.open && !message) void loadProgress();
  }}>
    <summary>Quest Journal · Collection milestones</summary>
    <p role="status">{message}</p>
  </details>;
}
