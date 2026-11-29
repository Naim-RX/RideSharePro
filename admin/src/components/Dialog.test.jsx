import { expect, test, vi } from "vitest";
import { fireEvent, render, screen } from "@testing-library/react";
import Dialog from "./Dialog";

test("busy dialog keeps Tab inside when all form controls are disabled", () => {
  render(<Dialog title="Saving complaint" busy onClose={vi.fn()}><textarea disabled /></Dialog>);
  const dialog = screen.getByRole("dialog");
  expect(dialog).toHaveFocus();
  expect(fireEvent.keyDown(dialog, { key: "Tab", cancelable: true })).toBe(false);
});
