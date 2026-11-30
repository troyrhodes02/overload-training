import {
  changedSocialFields,
  socialProfileDraft,
} from "@overload/shared/social/profile-changes";

/**
 * Which profile fields a save sends (post-TestFlight cleanup): only those the
 * lifter changed since the form loaded or last saved, so an unrelated edit
 * never writes back a stale privacy choice.
 */

const loaded = socialProfileDraft({
  username: "sam_lifts",
  displayName: null,
  bio: null,
  discoverable: false,
  incomingShares: "friends",
});

describe("changedSocialFields", () => {
  it("reads a loaded profile's empty text as empty strings, as the forms show it", () => {
    expect(loaded).toEqual({
      displayName: "",
      bio: "",
      discoverable: false,
      incomingShares: "friends",
    });
  });

  it("sends nothing for an unchanged form", () => {
    expect(changedSocialFields(loaded, { ...loaded })).toEqual({});
  });

  it("sends a text edit alone, never the privacy choices", () => {
    expect(
      changedSocialFields(loaded, { ...loaded, bio: "Lifting since 2019." }),
    ).toEqual({ bio: "Lifting since 2019." });
    expect(
      changedSocialFields(loaded, { ...loaded, displayName: "Sam" }),
    ).toEqual({ displayName: "Sam" });
  });

  it("sends each privacy choice only when it changed", () => {
    expect(
      changedSocialFields(loaded, { ...loaded, discoverable: true }),
    ).toEqual({ discoverable: true });
    expect(
      changedSocialFields(loaded, { ...loaded, incomingShares: "anyone" }),
    ).toEqual({ incomingShares: "anyone" });
  });

  it("sends a cleared text field as an empty string, so it is cleared", () => {
    const withBio = { ...loaded, bio: "Old bio" };
    expect(changedSocialFields(withBio, { ...withBio, bio: "" })).toEqual({
      bio: "",
    });
  });

  it("a choice changed and changed back counts as unchanged", () => {
    expect(
      changedSocialFields(loaded, { ...loaded, discoverable: false }),
    ).toEqual({});
  });
});
