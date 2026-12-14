import { NextResponse } from "next/server";
import { MAX_PERSONAL_BACKGROUND_BYTES, PERSONAL_BACKGROUND_SIZE_ERROR } from "@/lib/personal-background-upload";
import { ProfileCosmeticError } from "@/lib/profile-cosmetics";
import {
  deletePersonalProfileBackground,
  getPersonalProfileBackground,
  isPersonalProfileBackgroundSchemaAvailable,
  PersonalProfileBackgroundError,
  uploadPersonalProfileBackground,
} from "@/lib/personal-profile-background";

export const runtime = "nodejs";

function responseFor(error: unknown, fallback: string) {
  if (error instanceof PersonalProfileBackgroundError) {
    return NextResponse.json({ success: false, error: error.message }, { status: error.status });
  }
  return NextResponse.json({ success: false, error: fallback }, { status: 500 });
}

export async function GET(_request: Request, { params }: { params: Promise<{ id: string }> }) {
  try {
    if (!await isPersonalProfileBackgroundSchemaAvailable()) return NextResponse.json({ success: false, error: "Personal backgrounds are not available until the Preview database migration is applied" }, { status: 503 });
    return NextResponse.json({ success: true, asset: await getPersonalProfileBackground((await params).id) });
  } catch (error) {
    return responseFor(error, "Unable to load your personal background");
  }
}

export async function POST(request: Request, { params }: { params: Promise<{ id: string }> }) {
  try {
    if (!await isPersonalProfileBackgroundSchemaAvailable()) return NextResponse.json({ success: false, error: "Personal backgrounds are not available until the Preview database migration is applied" }, { status: 503 });
    const formData = await request.formData().catch(() => null);
    if (!formData || [...formData.keys()].some((key) => key !== "image") || formData.getAll("image").length > 1) {
      throw new PersonalProfileBackgroundError(400, "Invalid background upload");
    }
    const image = formData.get("image");
    if (!(image instanceof File)) throw new PersonalProfileBackgroundError(400, "Choose an image");
    if (image.size > MAX_PERSONAL_BACKGROUND_BYTES) {
      return NextResponse.json({ success: false, error: PERSONAL_BACKGROUND_SIZE_ERROR }, { status: 413 });
    }
    const result = await uploadPersonalProfileBackground((await params).id, image);
    return NextResponse.json({ success: true, ...result }, { status: 201 });
  } catch (error) {
    if (error instanceof ProfileCosmeticError) {
      return NextResponse.json({ success: false, error: error.message }, { status: error.status });
    }
    if (!(error instanceof PersonalProfileBackgroundError)) console.error("PERSONAL_BACKGROUND_UPLOAD_FAILED");
    return responseFor(error, "Unable to save your personal background");
  }
}

export async function DELETE(_request: Request, { params }: { params: Promise<{ id: string }> }) {
  try {
    if (!await isPersonalProfileBackgroundSchemaAvailable()) return NextResponse.json({ success: false, error: "Personal backgrounds are not available until the Preview database migration is applied" }, { status: 503 });
    return NextResponse.json({ success: true, ...(await deletePersonalProfileBackground((await params).id)) });
  } catch (error) {
    return responseFor(error, "Unable to remove your personal background");
  }
}
