/**
 * Overload 2.0 A5 PR 2 (spec §6.3, §8.7; RD-A5-21): Help's two personal facts
 * on the signed-in web come only from the acting account's own scoped reads,
 * and any failure or absence gives the general words, never an error.
 */
const mockGetExercise = jest.fn();
const mockListMesocycles = jest.fn();
jest.mock("@/lib/exercises/queries", () => ({
  getExercise: (...a: unknown[]) => mockGetExercise(...a),
}));
jest.mock("@/lib/plan/queries", () => ({
  listMesocyclesForHome: (...a: unknown[]) => mockListMesocycles(...a),
}));

import type { Account } from "@/lib/data/account";
import { getHelpBlockFact, getHelpExercise } from "@/lib/help/personal";

const account = { userId: "11111111-1111-4111-8111-111111111111" } as Account;
const ID = "22222222-2222-4222-8222-222222222222";

beforeEach(() => jest.clearAllMocks());

describe("getHelpBlockFact", () => {
  it("names the active block and its cadence, from the acting account", async () => {
    mockListMesocycles.mockResolvedValue({
      active: { name: "Strength Block 2", deloadEveryWeeks: 6 },
    });
    expect(await getHelpBlockFact(account)).toEqual({
      everyWeeks: 6,
      blockName: "Strength Block 2",
    });
    expect(mockListMesocycles).toHaveBeenCalledWith(account);
  });

  it("no active block, or a failed read, gives the general words", async () => {
    mockListMesocycles.mockResolvedValue({ active: null });
    expect(await getHelpBlockFact(account)).toBeNull();
    mockListMesocycles.mockRejectedValue(new Error("db"));
    expect(await getHelpBlockFact(account)).toBeNull();
  });
});

describe("getHelpExercise", () => {
  it("names a lift the account can see, through the scoped read", async () => {
    mockGetExercise.mockResolvedValue({ id: ID, name: "Overhead Press" });
    expect(await getHelpExercise(account, ID)).toEqual({
      exerciseId: ID,
      exerciseName: "Overhead Press",
    });
    expect(mockGetExercise).toHaveBeenCalledWith(account, ID);
  });

  it("another account's id (not found), no id, or a failure names nothing", async () => {
    mockGetExercise.mockResolvedValue(null);
    expect(await getHelpExercise(account, ID)).toBeNull();
    expect(await getHelpExercise(account, undefined)).toBeNull();
    mockGetExercise.mockRejectedValue(new Error("db"));
    expect(await getHelpExercise(account, ID)).toBeNull();
    expect(mockGetExercise).toHaveBeenCalledTimes(2);
  });
});
