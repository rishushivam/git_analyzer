import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { vi } from "vitest";
import { PreferencesForm } from "./preferences-form";

const push = vi.fn();
const refresh = vi.fn();
const mutateJson = vi.fn();

vi.mock("next/navigation", () => ({ useRouter: () => ({ push, refresh }) }));
vi.mock("@/shared/http/client", () => ({ mutateJson: (...args: unknown[]) => mutateJson(...args) }));

const profile = {
  targetBuyerProblem: "Small service businesses coordinating work manually",
  strongestStack: "TypeScript · Next.js · Node.js",
  buildCapacity: "Solo · 4–6 weeks",
  businessModel: "Simple SaaS subscription",
  hardLimits: "No GPU · low ops · clear reuse rights",
  version: 1
};

describe("PreferencesForm", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mutateJson.mockResolvedValue({ profile: { ...profile, version: 2 } });
  });

  it("names the missing field before discovery", async () => {
    const user = userEvent.setup();
    render(<PreferencesForm initialProfile={profile} />);
    await user.clear(screen.getByLabelText("Target buyer or painful problem"));
    await user.click(screen.getByRole("button", { name: "Save and find repositories" }));
    expect(screen.getByText("Target buyer or painful problem is required.")).toBeVisible();
    expect(mutateJson).not.toHaveBeenCalled();
  });

  it("saves a draft without starting discovery", async () => {
    const user = userEvent.setup();
    render(<PreferencesForm initialProfile={profile} />);
    await user.click(screen.getByRole("button", { name: "Save draft" }));
    expect(mutateJson).toHaveBeenCalledWith("/api/preferences", expect.objectContaining({ intent: "draft" }), "PUT");
    expect(await screen.findByText("Draft saved on this machine.")).toBeVisible();
    expect(push).not.toHaveBeenCalled();
  });

  it("saves all five inputs before opening discovery", async () => {
    const user = userEvent.setup();
    render(<PreferencesForm initialProfile={profile} />);
    await user.click(screen.getByRole("button", { name: "Save and find repositories" }));
    expect(mutateJson).toHaveBeenCalledWith("/api/preferences", expect.objectContaining({ intent: "discover", profile }), "PUT");
    expect(push).toHaveBeenCalledWith("/discover");
  });
});

