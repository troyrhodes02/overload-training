"use client";

import { useState, useTransition } from "react";
import { UserPlus } from "lucide-react";
import {
  relationshipAction,
  type RelationshipOp,
} from "@/app/(app)/people/actions";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
  AlertDialogTrigger,
} from "@/components/ui/alert-dialog";
import { Button } from "@/components/ui/button";
import type { RelationshipValue } from "@overload/shared/social/copy";
import { SOCIAL_COPY } from "@overload/shared/social/copy";

/** One relationship action button (W1 rows, W2 profile). */
export function RelationshipButton({
  username,
  op,
  label,
  variant = "outline",
  size = "default",
  confirm,
}: {
  username: string;
  op: RelationshipOp;
  label: string;
  variant?: "default" | "outline" | "ghost" | "destructive";
  size?: "default" | "sm";
  confirm?: { title: string; body: string; action: string };
}) {
  const [pending, start] = useTransition();
  const [error, setError] = useState<string | null>(null);
  function run() {
    setError(null);
    start(async () => {
      const r = await relationshipAction({ op, username });
      if (!r.ok) setError(r.error.message);
    });
  }
  const button = (
    <Button
      type="button"
      variant={variant}
      size={size}
      disabled={pending}
      onClick={confirm ? undefined : run}
      className={
        variant === "ghost" && op === "block"
          ? "text-destructive hover:text-destructive"
          : undefined
      }
    >
      {op === "request" ? <UserPlus aria-hidden /> : null}
      {label}
    </Button>
  );
  return (
    <span className="inline-flex flex-col gap-1">
      {confirm ? (
        <AlertDialog>
          <AlertDialogTrigger asChild>{button}</AlertDialogTrigger>
          <AlertDialogContent>
            <AlertDialogHeader>
              <AlertDialogTitle>{confirm.title}</AlertDialogTitle>
              <AlertDialogDescription>{confirm.body}</AlertDialogDescription>
            </AlertDialogHeader>
            <AlertDialogFooter>
              <AlertDialogCancel>Cancel</AlertDialogCancel>
              <AlertDialogAction onClick={run}>
                {confirm.action}
              </AlertDialogAction>
            </AlertDialogFooter>
          </AlertDialogContent>
        </AlertDialog>
      ) : (
        button
      )}
      {error ? (
        <span role="alert" className="text-sm text-destructive">
          {error}
        </span>
      ) : null}
    </span>
  );
}

/** The profile's actions for its relationship (design W2). */
export function ProfileActions({
  username,
  relationship,
}: {
  username: string;
  relationship: RelationshipValue;
}) {
  if (relationship === "self") return null;
  if (relationship === "blocked") {
    return (
      <div className="space-y-3">
        <p className="text-sm text-muted-foreground">
          {SOCIAL_COPY.blockedNotice(username)}
        </p>
        <RelationshipButton
          username={username}
          op="unblock"
          label={SOCIAL_COPY.unblock}
        />
      </div>
    );
  }
  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-2 sm:flex-row">
        {relationship === "none" ? (
          <RelationshipButton
            username={username}
            op="request"
            label={SOCIAL_COPY.addFriend}
            variant="default"
          />
        ) : null}
        {relationship === "outgoing" ? (
          <RelationshipButton
            username={username}
            op="end"
            label={SOCIAL_COPY.cancelRequest}
          />
        ) : null}
        {relationship === "incoming" ? (
          <>
            <RelationshipButton
              username={username}
              op="accept"
              label={SOCIAL_COPY.acceptRequest}
              variant="default"
            />
            <RelationshipButton
              username={username}
              op="decline"
              label={SOCIAL_COPY.decline}
            />
          </>
        ) : null}
        {relationship === "friends" ? (
          <RelationshipButton
            username={username}
            op="end"
            label={SOCIAL_COPY.removeFriend}
            confirm={{
              title: SOCIAL_COPY.removeFriendTitle(username),
              body: SOCIAL_COPY.removeFriendBody,
              action: SOCIAL_COPY.removeFriend,
            }}
          />
        ) : null}
      </div>
      <div className="border-t border-border pt-4">
        <RelationshipButton
          username={username}
          op="block"
          variant="ghost"
          label={SOCIAL_COPY.block(username)}
          confirm={{
            title: SOCIAL_COPY.blockTitle(username),
            body: SOCIAL_COPY.blockBody,
            action: "Block",
          }}
        />
      </div>
    </div>
  );
}
