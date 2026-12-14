import "server-only";
import { requireAdmin } from "@/lib/authorization";
import { isDiscordId } from "@/lib/discord-link";
import { recordCommunityActivity } from "@/lib/cloud-community";

// Future moderator interface. This is intentionally not exposed as a route or bot command.
export async function confirmCommunityAttendance(eventId: string, discordUserId: string) {
  if (!(await requireAdmin()).ok) return "forbidden";
  const guild = process.env.CLOUD_UPMAN_ACTIVITY_GUILD_ID;
  if (!isDiscordId(guild) || !isDiscordId(discordUserId) || !/^[\w-]{1,100}$/.test(eventId)) return "invalid";
  const now = Date.now();
  return await recordCommunityActivity(guild, [{ kind: "event", id: eventId, member: discordUserId, start: now, end: now }])
    ? "recorded" : "not-recorded";
}
