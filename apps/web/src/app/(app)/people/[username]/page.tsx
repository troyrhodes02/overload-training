import { notFound } from "next/navigation";
import Link from "next/link";
import { Button } from "@/components/ui/button";
import { requireAccount } from "@/lib/data/account";
import { DomainError } from "@/lib/actions/result";
import { getProfile } from "@/lib/social/profiles";
import { ProfileActions } from "@/components/social/relationship-actions";
import { SOCIAL_COPY } from "@overload/shared/social/copy";

export const metadata = { title: "Profile · Overload" };

/**
 * Pitch 27B W2: a minimal profile (username, display name, bio) and the
 * actions its relationship allows. Anyone the viewer may not see is the
 * standard not-found page (RD-29). Sending starts from a workout or block
 * (RD-44), so the profile has no workout picker.
 */
export default async function ProfilePage({
  params,
}: {
  params: Promise<{ username: string }>;
}) {
  const account = await requireAccount();
  const { username } = await params;
  const profile = await getProfile(account, decodeURIComponent(username)).catch(
    (e) => {
      if (e instanceof DomainError && e.code === "not_found") return null;
      throw e;
    },
  );
  if (!profile) notFound();
  return (
    <section className="mx-auto max-w-2xl space-y-6 pb-20 md:pb-0">
      <div className="space-y-1">
        <h1 className="text-2xl font-semibold tracking-tight">
          {profile.displayName ?? `@${profile.username}`}
        </h1>
        <p className="text-muted-foreground">@{profile.username}</p>
        {profile.bio ? (
          <p className="pt-2 whitespace-pre-line">{profile.bio}</p>
        ) : null}
      </div>
      {profile.relationship === "self" ? (
        <div className="space-y-3">
          <p className="text-sm text-muted-foreground">
            {SOCIAL_COPY.yourProfile}
          </p>
          <Button asChild variant="outline">
            <Link href="/settings#profile-privacy">
              {SOCIAL_COPY.editProfile}
            </Link>
          </Button>
        </div>
      ) : (
        <ProfileActions
          username={profile.username}
          relationship={profile.relationship}
        />
      )}
    </section>
  );
}
