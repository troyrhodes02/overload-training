/**
 * Pitch 27B — UI preview (web). The visual contract for design.md W1–W7.
 * Self-contained: inline mock data, shadcn/ui + lucide-react only, no data
 * imports, no network. The top bar (screen, state, appearance) is preview
 * chrome, outside the product frame.
 */
"use client";

import { useState } from "react";
import {
  Check,
  ChevronRight,
  Copy,
  Inbox,
  Link2,
  Search,
  Send,
  Share2,
  UserPlus,
  Users,
} from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { RadioGroup, RadioGroupItem } from "@/components/ui/radio-group";
import { Separator } from "@/components/ui/separator";
import { Switch } from "@/components/ui/switch";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Textarea } from "@/components/ui/textarea";

/* ------------------------------------------------------------ mock data */

const ME = { username: "william", displayName: "William", bio: "Push / Pull / Legs, two gyms." };
const FRIENDS = [
  { username: "sam_lifts", displayName: "Sam" },
  { username: "tiara", displayName: "Tiara" },
];
const INCOMING = [{ username: "jordan_r", displayName: null }];
const OUTGOING = [{ username: "maya.k", displayName: "Maya" }];
const RESULTS = [
  { username: "sam_lifts", displayName: "Sam", hint: "Friends" },
  { username: "samantha", displayName: null, hint: null },
  { username: "sam_b", displayName: "Sam B.", hint: "Request sent" },
];
const INBOX = [
  {
    id: "1",
    from: { username: "sam_lifts", displayName: "Sam" },
    kind: "Training block",
    title: "Hypertrophy Block 3",
    summary: "4 workouts · 5 weeks",
    date: "Today",
    pending: true,
  },
  {
    id: "2",
    from: { username: "tiara", displayName: "Tiara" },
    kind: "Workout",
    title: "Upper A",
    summary: "6 exercises · 18 sets",
    date: "Nov 26",
    pending: true,
  },
];
const SENT = [
  { to: "sam_lifts", title: "Lower A", status: "Pending" },
  { to: "tiara", title: "Upper B", status: "Accepted" },
  { to: "jordan_r", title: "Push Day 1", status: "Declined" },
  { to: "maya.k", title: "Leg Day", status: "Withdrawn" },
];
const BLOCK_DAYS = [
  {
    day: "Monday",
    name: "Upper A",
    exercises: [
      ["Barbell Bench Press", "3 × 6–8"],
      ["Barbell Row", "3 × 8–10"],
      ["Overhead Press", "3 × 8–10"],
    ],
  },
  {
    day: "Tuesday",
    name: "Lower A",
    exercises: [
      ["Hack Squat", "3 × 6–8"],
      ["Romanian Deadlift", "3 × 8–10"],
      ["Standing Calf Raise", "3 × 10–12"],
    ],
  },
  { day: "Wednesday", name: null, cardio: "Incline Walk · 20 min" },
];

/* ------------------------------------------------------------ helpers */

function PersonRow({
  username,
  displayName,
  hint,
  trailing,
}: {
  username: string;
  displayName: string | null;
  hint?: string | null;
  trailing?: React.ReactNode;
}) {
  return (
    <div className="flex min-h-14 items-center gap-3 px-4 py-2">
      <div className="min-w-0 flex-1">
        <p className="truncate text-sm font-medium">{displayName ?? `@${username}`}</p>
        <p className="truncate text-sm text-muted-foreground">
          @{username}
          {hint ? ` · ${hint}` : ""}
        </p>
      </div>
      {trailing ?? <ChevronRight className="size-4 text-muted-foreground" aria-hidden />}
    </div>
  );
}

function ListCard({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <section className="space-y-2">
      <h2 className="px-1 text-xs font-medium uppercase tracking-wide text-muted-foreground">{title}</h2>
      <Card className="divide-y py-0">{children}</Card>
    </section>
  );
}

/* --------------------------------------------------------------- W1 */

function PeoplePage({ empty }: { empty: boolean }) {
  const [q, setQ] = useState("sam");
  return (
    <div className="space-y-6">
      <h1 className="text-2xl font-semibold">People</h1>
      <Card>
        <CardContent className="flex items-center justify-between gap-4">
          <div>
            <p className="font-medium">{ME.displayName}</p>
            <p className="text-sm text-muted-foreground">@{ME.username}</p>
          </div>
          <Button variant="outline" size="sm">Edit profile</Button>
        </CardContent>
      </Card>
      <div className="space-y-2">
        <Label htmlFor="people-q">Find people</Label>
        <div className="relative">
          <Search className="absolute left-3 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" aria-hidden />
          <Input id="people-q" value={q} onChange={(e) => setQ(e.target.value)} placeholder="Search by username" className="pl-9" autoCapitalize="none" />
        </div>
        {q.length < 3 ? (
          <p className="text-sm text-muted-foreground">Type 3 or more characters of a username.</p>
        ) : (
          <Card className="divide-y py-0">
            {RESULTS.map((r) => (
              <PersonRow key={r.username} {...r} />
            ))}
          </Card>
        )}
      </div>
      {!empty ? (
        <ListCard title="Requests">
          {INCOMING.map((p) => (
            <PersonRow
              key={p.username}
              {...p}
              hint="Wants to be friends"
              trailing={
                <div className="flex gap-2">
                  <Button size="sm">Accept</Button>
                  <Button size="sm" variant="ghost">Decline</Button>
                </div>
              }
            />
          ))}
          {OUTGOING.map((p) => (
            <PersonRow key={p.username} {...p} hint="Request sent" trailing={<Button size="sm" variant="ghost">Cancel</Button>} />
          ))}
        </ListCard>
      ) : null}
      {empty ? (
        <p className="text-sm text-muted-foreground">No friends yet. Search a username to add one.</p>
      ) : (
        <ListCard title="Friends">
          {FRIENDS.map((p) => (
            <PersonRow key={p.username} {...p} />
          ))}
        </ListCard>
      )}
      <Button variant="link" className="px-1">Blocked · 1</Button>
    </div>
  );
}

/* --------------------------------------------------------------- W2 */

function ProfilePage({ relation }: { relation: "none" | "incoming" | "friends" | "blocked" }) {
  return (
    <div className="space-y-6">
      <div className="space-y-1">
        <h1 className="text-2xl font-semibold">Sam</h1>
        <p className="text-muted-foreground">@sam_lifts</p>
        <p className="pt-2">Upper / Lower, four days. Downtown Gym regular.</p>
      </div>
      {relation === "blocked" ? (
        <div className="space-y-3">
          <p className="text-sm text-muted-foreground">You blocked @sam_lifts.</p>
          <Button variant="outline">Unblock</Button>
        </div>
      ) : (
        <div className="flex flex-col gap-2 sm:flex-row">
          {relation === "none" ? (
            <>
              <Button><UserPlus className="size-4" aria-hidden />Add friend</Button>
              <Button variant="outline"><Send className="size-4" aria-hidden />Send a workout</Button>
            </>
          ) : null}
          {relation === "incoming" ? (
            <>
              <Button>Accept request</Button>
              <Button variant="outline">Decline</Button>
            </>
          ) : null}
          {relation === "friends" ? (
            <>
              <Button><Send className="size-4" aria-hidden />Send a workout</Button>
              <Button variant="outline">Remove friend</Button>
            </>
          ) : null}
        </div>
      )}
      {relation !== "blocked" ? (
        <>
          <Separator />
          <Button variant="ghost" className="px-0 text-destructive hover:text-destructive">Block @sam_lifts</Button>
        </>
      ) : null}
    </div>
  );
}

/* --------------------------------------------------------------- W3 */

function PrivacySection() {
  return (
    <Card>
      <CardHeader>
        <CardTitle>Profile &amp; privacy</CardTitle>
      </CardHeader>
      <CardContent className="space-y-5">
        <div className="space-y-2">
          <Label htmlFor="dn">Display name</Label>
          <Input id="dn" defaultValue={ME.displayName} maxLength={40} />
        </div>
        <div className="space-y-2">
          <Label htmlFor="bio">Bio</Label>
          <Textarea id="bio" defaultValue={ME.bio} maxLength={160} />
          <p className="text-right text-xs text-muted-foreground tabular-nums">{ME.bio.length}/160</p>
        </div>
        <div className="flex items-start justify-between gap-4">
          <div>
            <Label htmlFor="disc">People can find me by username</Label>
            <p className="text-sm text-muted-foreground">Off: only friends and people you&apos;ve sent requests to can open your profile.</p>
          </div>
          <Switch id="disc" defaultChecked />
        </div>
        <div className="space-y-2">
          <Label>Who can send me workouts</Label>
          <RadioGroup defaultValue="anyone">
            {[
              ["anyone", "Anyone"],
              ["friends", "Friends only"],
              ["nobody", "Nobody"],
            ].map(([v, l]) => (
              <div key={v} className="flex items-center gap-2">
                <RadioGroupItem value={v} id={`p-${v}`} />
                <Label htmlFor={`p-${v}`} className="font-normal">{l}</Label>
              </div>
            ))}
          </RadioGroup>
          <p className="text-sm text-muted-foreground">Anyone means people who can find you or already know you. Blocked people never can.</p>
        </div>
        <Button>Save</Button>
      </CardContent>
    </Card>
  );
}

/* --------------------------------------------------------------- W4 */

function ShareDialog({ step }: { step: "actions" | "pick" | "confirm" | "sent" }) {
  return (
    <Dialog open>
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle>Share Upper A</DialogTitle>
          <DialogDescription>They get their own copy of the exercises, sets, and rep ranges. Never your numbers.</DialogDescription>
        </DialogHeader>
        {step === "actions" ? (
          <div className="space-y-4">
            <div className="grid gap-2">
              <Button><Send className="size-4" aria-hidden />Send in Overload</Button>
              <Button variant="outline"><Copy className="size-4" aria-hidden />Copy link</Button>
              <Button variant="outline"><Share2 className="size-4" aria-hidden />Share via…</Button>
            </div>
            <p role="status" aria-live="polite" className="text-sm text-muted-foreground"><Check className="mr-1 inline size-4" aria-hidden />Link copied</p>
            <Separator />
            <div className="space-y-1 text-sm">
              <p className="font-mono tracking-wider tabular-nums">7KQ2 M9XA 4TPR 8HVN W3CE</p>
              <p className="text-muted-foreground">Link expires Dec 28.</p>
            </div>
            <div className="space-y-1">
              <Button variant="ghost" className="px-0 text-destructive hover:text-destructive">Stop sharing</Button>
              <p className="text-xs text-muted-foreground">Stops this link from working. Copies people already added stay theirs.</p>
            </div>
          </div>
        ) : null}
        {step === "pick" ? (
          <div className="space-y-3">
            <Input placeholder="Search by username" aria-label="Search by username" />
            <p className="text-xs font-medium uppercase tracking-wide text-muted-foreground">Friends</p>
            <Card className="divide-y py-0">
              {FRIENDS.map((p) => (
                <PersonRow key={p.username} {...p} />
              ))}
            </Card>
          </div>
        ) : null}
        {step === "confirm" ? (
          <div className="space-y-4">
            <Card>
              <CardContent className="space-y-1">
                <p className="text-sm text-muted-foreground">Send to</p>
                <p className="font-medium">Sam <span className="text-muted-foreground">(@sam_lifts)</span></p>
              </CardContent>
            </Card>
            <p className="text-sm">Sam gets Upper A under Shared with me and decides whether to add it.</p>
            <div className="flex justify-end gap-2">
              <Button variant="ghost">Back</Button>
              <Button><Send className="size-4" aria-hidden />Send</Button>
            </div>
          </div>
        ) : null}
        {step === "sent" ? (
          <div className="space-y-3" role="status">
            <p className="font-medium">Sent to @sam_lifts.</p>
            <p className="text-sm text-muted-foreground">You&apos;ll see it under Shared by me until they answer.</p>
            <Button className="w-full">Done</Button>
          </div>
        ) : null}
      </DialogContent>
    </Dialog>
  );
}

/* --------------------------------------------------------------- W5 */

function SharedPage({ empty }: { empty: boolean }) {
  return (
    <div className="space-y-6">
      <h1 className="text-2xl font-semibold">Shared</h1>
      <Tabs defaultValue="with">
        <TabsList>
          <TabsTrigger value="with">Shared with me <Badge variant="secondary" className="ml-1 tabular-nums">2</Badge></TabsTrigger>
          <TabsTrigger value="by">Shared by me</TabsTrigger>
        </TabsList>
        <TabsContent value="with" className="pt-4">
          {empty ? (
            <p className="text-sm text-muted-foreground">Nothing shared with you yet.</p>
          ) : (
            <Card className="divide-y py-0">
              {INBOX.map((i) => (
                <div key={i.id} className="flex min-h-16 items-center gap-3 px-4 py-3">
                  <Inbox className="size-4 shrink-0 text-muted-foreground" aria-hidden />
                  <div className="min-w-0 flex-1">
                    <p className="truncate font-medium">{i.title}</p>
                    <p className="truncate text-sm text-muted-foreground">
                      {i.kind} · {i.summary} · from {i.from.displayName} (@{i.from.username})
                    </p>
                  </div>
                  <span className="text-sm text-muted-foreground">{i.date}</span>
                </div>
              ))}
            </Card>
          )}
        </TabsContent>
        <TabsContent value="by" className="space-y-4 pt-4">
          <Card className="divide-y py-0">
            {SENT.map((s) => (
              <div key={s.title} className="flex min-h-14 items-center gap-3 px-4 py-2">
                <div className="min-w-0 flex-1">
                  <p className="truncate font-medium">{s.title}</p>
                  <p className="text-sm text-muted-foreground">to @{s.to}</p>
                </div>
                <Badge variant={s.status === "Pending" ? "default" : "secondary"}>{s.status}</Badge>
                {s.status === "Pending" ? <Button size="sm" variant="ghost">Withdraw</Button> : null}
              </div>
            ))}
          </Card>
          <ListCard title="Links">
            <div className="flex min-h-14 items-center gap-3 px-4 py-2">
              <Link2 className="size-4 text-muted-foreground" aria-hidden />
              <div className="flex-1">
                <p className="font-medium">Upper A</p>
                <p className="text-sm text-muted-foreground">Template · expires Dec 28</p>
              </div>
            </div>
          </ListCard>
        </TabsContent>
      </Tabs>
    </div>
  );
}

/* --------------------------------------------------------------- W6 */

function InvitationPage({ state }: { state: "pending" | "added" }) {
  return (
    <div className="space-y-6">
      <div className="space-y-1">
        <p className="text-xs font-medium uppercase tracking-wide text-muted-foreground">Training block</p>
        <h1 className="text-2xl font-semibold">Hypertrophy Block 3</h1>
        <p className="text-muted-foreground">From Sam (@sam_lifts) · 5 weeks · deload every 5th week</p>
      </div>
      <p className="text-sm">The days, workouts, exercises, sets, and rep ranges. Adding it creates your own draft block; nothing of Sam&apos;s is linked to it.</p>
      <div className="space-y-3">
        {BLOCK_DAYS.map((d) => (
          <Card key={d.day} className="py-0">
            <CardContent className="space-y-2 py-4">
              <p className="text-sm text-muted-foreground">{d.day}</p>
              {d.name ? <p className="font-medium">{d.name}</p> : null}
              {"exercises" in d && d.exercises ? (
                <ul className="space-y-1">
                  {d.exercises.map(([n, t]) => (
                    <li key={n} className="flex justify-between text-sm">
                      <span>{n}</span>
                      <span className="tabular-nums text-muted-foreground">{t}</span>
                    </li>
                  ))}
                </ul>
              ) : null}
              {"cardio" in d && d.cardio ? <p className="text-sm text-muted-foreground">Cardio · {d.cardio}</p> : null}
            </CardContent>
          </Card>
        ))}
      </div>
      {state === "pending" ? (
        <div className="space-y-2">
          <Button className="w-full sm:w-auto">Add block to my plan</Button>
          <p className="text-sm text-muted-foreground">Adds a new draft block. Your current block isn&apos;t changed.</p>
          <Button variant="ghost" className="px-0">Decline</Button>
        </div>
      ) : (
        <Card>
          <CardContent className="flex items-center justify-between gap-4">
            <p className="font-medium">You added this.</p>
            <Button variant="outline">Open the block</Button>
          </CardContent>
        </Card>
      )}
    </div>
  );
}

/* ------------------------------------------------------- preview chrome */

const SCREENS = ["People", "Profile", "Privacy", "Share", "Shared", "Invitation"] as const;

export default function Preview() {
  const [screen, setScreen] = useState<(typeof SCREENS)[number]>("People");
  const [dark, setDark] = useState(false);
  const [variant, setVariant] = useState(0);
  return (
    <div className={dark ? "dark" : ""}>
      <div className="flex flex-wrap gap-2 border-b bg-muted p-2 text-xs">
        {SCREENS.map((s) => (
          <button key={s} onClick={() => { setScreen(s); setVariant(0); }} className={s === screen ? "font-semibold underline" : ""}>{s}</button>
        ))}
        <button onClick={() => setVariant((v) => v + 1)}>next state</button>
        <button onClick={() => setDark((d) => !d)}>{dark ? "light" : "dark"}</button>
        <Users className="ml-auto size-4" aria-hidden />
      </div>
      <main className="mx-auto min-h-screen max-w-2xl bg-background p-4 text-foreground md:p-8">
        {screen === "People" ? <PeoplePage empty={variant % 2 === 1} /> : null}
        {screen === "Profile" ? <ProfilePage relation={(["none", "incoming", "friends", "blocked"] as const)[variant % 4]} /> : null}
        {screen === "Privacy" ? <PrivacySection /> : null}
        {screen === "Share" ? <ShareDialog step={(["actions", "pick", "confirm", "sent"] as const)[variant % 4]} /> : null}
        {screen === "Shared" ? <SharedPage empty={variant % 2 === 1} /> : null}
        {screen === "Invitation" ? <InvitationPage state={variant % 2 === 1 ? "added" : "pending"} /> : null}
      </main>
    </div>
  );
}
