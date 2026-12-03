// API gateways may return HTML during outages. Never render their body as an error.
export async function readAdminResponse(response) {
  let result;
  try {
    result = JSON.parse(await response.text());
  } catch {
    throw Object.assign(
      new Error(
        `The admin connection was interrupted (HTTP ${response.status}). Check that the portal, backend and tunnel are running, then try again.`,
      ),
      { status: response.status },
    );
  }
  if (!response.ok) {
    if (
      response.status === 428 &&
      result?.code === "ADMIN_STEP_UP_REQUIRED" &&
      typeof window !== "undefined"
    )
      window.dispatchEvent(new Event("rushbox:step-up"));
    throw Object.assign(
      new Error(
        typeof result?.error === "string"
          ? result.error
          : `Admin request failed (HTTP ${response.status}).`,
      ),
      { status: response.status, code: result?.code },
    );
  }
  return result;
}
