import { NextRequest, NextResponse } from "next/server";
import { auth } from "@/auth";
import { localAdmin, sameOrigin } from "@/lib/garticdle-access";
import { listOCs, submitOC } from "@/lib/garticdle-store";
import { readOCForm } from "@/lib/garticdle-submission";

function reply(body: object, status = 200) {
  return NextResponse.json(body, { status, headers: { "Cache-Control": "private, no-store" } });
}

export async function GET() {
  const records = (await listOCs()).filter(oc => oc.active).map(({ creator, clues }) => ({ creator, clues }));
  return reply({ records });
}

export async function POST(request: NextRequest) {
  if (!sameOrigin(request)) return reply({ error: "Invalid origin." }, 403);
  const local = localAdmin(request);
  const actor = (await auth())?.user?.twitchUserId ?? (local ? "local-preview" : undefined);
  if (!actor) {
    return reply({ error: "Sign in with Twitch to submit an OC." }, 401);
  }
  if (Number(request.headers.get("content-length")) > 4_300_000) {
    return reply({ error: "Image is too large." }, 413);
  }
  const form = await request.formData().catch(() => null);
  if (!form) return reply({ error: "Invalid form." }, 400);
  if (String(form.get("id") ?? "") || form.has("intent")) return reply({ error: "This form only creates OCs." }, 400);
  let parsed;
  try { parsed = await readOCForm(form, local, true); }
  catch (error) { return reply({ error: (error as Error).message }, 400); }
  if (!parsed.picture) return reply({ error: "A portrait is required." }, 400);
  if (form.get("pictureRights") !== "confirmed") {
    return reply({ error: "Confirm you own the illustration or have permission to publish it." }, 400);
  }
  const status = await submitOC(actor, parsed.input, parsed.picture);
  if (status === "duplicate") return reply({ error: "This OC already exists for that creator." }, 409);
  if (status === "limited") return reply({ error: "You can submit up to five OCs every 24 hours." }, 429);
  return reply({ status }, 201);
}
