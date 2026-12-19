import { expect, test } from "@playwright/test";

test.beforeEach(async ({ page }) => {
  await page.goto("/");
  await page.getByTestId("reset-demo").click();
  await expect(page.getByTestId("ticket-T-1001")).toContainText("new");
});

test("triage drafts replies and a person approves one", async ({ page }) => {
  await page.getByTestId("run-triage").click();
  await expect(page.getByTestId("ticket-T-1001")).toContainText("awaiting review");
  await expect(page.getByTestId("ticket-T-1001")).toContainText("urgent");

  await page.getByTestId("ticket-T-1001").click();
  await expect(page.getByTestId("draft")).not.toHaveValue("");
  await page.getByTestId("approve").click();

  await expect(page.getByTestId("ticket-T-1001")).toContainText("sent");
  await expect(page.getByTestId("ticket-T-1002")).toContainText("awaiting review");
});

test("editing a draft sends the edited text", async ({ page }) => {
  await page.getByTestId("run-triage").click();
  await page.getByTestId("ticket-T-1002").click();
  await page.getByTestId("draft").fill("Open Users, pick the person, then choose Reset password.");
  await expect(page.getByTestId("approve")).toHaveText("Send edited reply");
  await page.getByTestId("approve").click();

  await expect(page.getByTestId("ticket-T-1002")).toContainText("sent");
  await expect(page.getByTestId("draft")).toHaveValue("Open Users, pick the person, then choose Reset password.");
});

test("rejecting a draft returns the ticket to the queue", async ({ page }) => {
  await page.getByTestId("run-triage").click();
  await page.getByTestId("ticket-T-1003").click();
  await page.getByTestId("reject").click();
  await expect(page.getByTestId("ticket-T-1003")).toContainText("new");
});
