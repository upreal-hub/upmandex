import Link from "next/link";
import { auth } from "@/auth";
import { prisma } from "@/lib/prisma";
import { discordLinkOwner, discordOAuthConfig, hasVerifiedDiscordPerson } from "@/lib/discord-link";

export const dynamic = "force-dynamic";
const messages = new Map([
  ["connected", "Discord connected."],
  ["disconnected", "Discord disconnected."],
  ["already-linked", "A Discord account is already linked. An account can only be linked to one UPMANDEX profile."],
  ["expired", "This linking attempt expired or was replaced. Start again."],
  ["denied", "Discord authorization was declined."],
  ["unavailable", "Discord linking is temporarily unavailable."],
]);

export default async function DiscordSettings({ searchParams }: { searchParams: Promise<{ status?: string }> }) {
  const owner = discordLinkOwner(await auth());
  const { status } = await searchParams;
  const enabled = Boolean(discordOAuthConfig()) && process.env.UPMANDEX_MEW_RUNTIME_ENABLED !== "1";
  const user = owner && enabled ? await prisma.user.findFirst({ where: owner, select: {
    discordUserId: true, discordLinkedSince: true, discordLinkedPersonId: true, person: { select: { id: true } },
  } }) : null;

  return <main className="mx-auto max-w-xl px-6 py-16">
    <h1 className="text-3xl font-bold">Discord connection</h1>
    {!owner ? <p>Sign in with Twitch on UPMANDEX, then return to this page.</p>
      : !user ? <p>Discord linking is currently unavailable.</p>
      : <>
        <p>{!user.discordUserId ? "Connect Discord to use Cloud Upman with your UPMANDEX profile."
          : hasVerifiedDiscordPerson(user) ? "Discord connected"
          : "This Discord connection needs verification. Disconnect it, then connect it again to verify this profile."}</p>
        <form action="/api/discord/link" method="post" className="mt-4">
          <button type="submit" name="intent" value={user.discordUserId ? "disconnect" : "connect"} className="rounded bg-sky-700 px-4 py-2 text-white">
            {user.discordUserId ? "Disconnect Discord" : "Connect Discord"}
          </button>
        </form>
      </>}
    {status && messages.has(status) && <p className="mt-4" role="status">{messages.get(status)}</p>}
    <Link href="/" className="mt-4 inline-block underline">Back to UPMANDEX</Link>
  </main>;
}
