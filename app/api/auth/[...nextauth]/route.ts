import { handlers } from "@/auth";
import { withTwitchTrace } from "@/lib/twitch-callback-trace";
import type { NextRequest } from "next/server";

export function GET(request: NextRequest) {
  return withTwitchTrace(request, () => handlers.GET(request));
}

export function POST(request: NextRequest) {
  return withTwitchTrace(request, () => handlers.POST(request));
}
