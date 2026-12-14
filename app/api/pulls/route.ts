import {recordIntegrationError} from "@/lib/database-health";
import { NextResponse } from "next/server";

import { resolvePull } from "@/lib/pulls";
import { getBearerToken, isStreamerBotAuthorized } from "@/lib/streamerbot-auth";
import { validatePullPayload } from "@/lib/validation";
import { streamUpmanImage } from "@/lib/stream-media-path";

export async function POST(request: Request) {
  const secret = getBearerToken(request) ?? "";
  if (!isStreamerBotAuthorized(secret)) {
    return NextResponse.json(
      { success: false, error: "Unauthorized" },
      { status: 401 }
    );
  }

  try {
    const validation = validatePullPayload(await request.json().catch(() => null));
    if (!validation.success) {
      return NextResponse.json(
        { success: false, error: validation.error },
        { status: 400 }
      );
    }

    const result = await resolvePull(validation.data);

    switch (result.status) {
      case "resolved":
        return NextResponse.json({
          success: true,
          idempotent: result.idempotent,
          result: result.result,
          viewer: result.viewer,
          upman: { ...result.upman, image: streamUpmanImage(result.upman.image) },
        });
      case "identity-conflict":
        return NextResponse.json(
          { success: false, error: "Viewer identity conflict" },
          { status: 409 }
        );
      case "no-pullable-upman":
        return NextResponse.json(
          { success: false, error: "No pullable Upman is available" },
          { status: 422 }
        );
      case "transaction-conflict":
        return NextResponse.json(
          { success: false, error: "Pull could not be completed. Retry with the same request ID." },
          { status: 503 }
        );
    }
  } catch {
    recordIntegrationError("pulls");
    return NextResponse.json(
      { success: false, error: "Unable to resolve pull" },
      { status: 500 }
    );
  }
}
