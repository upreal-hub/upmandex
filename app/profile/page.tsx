import Link from "next/link";
import { redirect } from "next/navigation";

import { auth } from "@/auth";

export const dynamic = "force-dynamic";

export default async function ProfilePage({ searchParams }: { searchParams: Promise<{ view?: string; link?: string }> }) {
  const session = await auth();
  const { view, link } = await searchParams;
  const personId = session?.user?.personId;
  if (personId) {
    const destination = `/people/${encodeURIComponent(personId)}`;
    if (view === "customize") redirect(`${destination}?customize=1#profile-customization`);
    if (view === "creations") redirect(`${destination}/art`);
    redirect(destination);
  }
  const issue = session?.profileLinkIssue ?? (link === "conflict" || link === "unavailable" ? link : null);
  if (!issue) redirect("/");

  return (
    <main className="mx-auto w-full max-w-3xl px-6 py-20 text-center">
      <section className="rounded-[2rem] border border-sky-200 bg-white/80 p-10 shadow-xl backdrop-blur-md">
        <p className="text-sm font-black uppercase tracking-[0.2em] text-sky-600">My Profile</p>
        <h1 className="mt-3 text-4xl font-black text-sky-900">{issue === "conflict" ? "Your Twitch identity needs verification." : "Profile linking is temporarily unavailable."}</h1>
        <p className="mx-auto mt-4 max-w-xl text-sky-800">{issue === "conflict" ? "Contact an admin to verify your Twitch account before linking your profile." : "Try again in a moment. If you already signed in, refresh My Profile to resume your session."}</p>
        <div className="mt-7 flex flex-wrap justify-center gap-3">
          <Link href="/my-collection" className="rounded-xl bg-sky-500 px-5 py-3 font-bold text-white">Open My Collection</Link>
          <Link href="/people" className="rounded-xl border border-sky-300 bg-white px-5 py-3 font-bold text-sky-800">Explore People</Link>
        </div>
      </section>
    </main>
  );
}
