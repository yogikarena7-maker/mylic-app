export const ACCESS_DENIED_MESSAGE =
  "Access Denied — Administrator privileges required.";

/**
 * Verifies the active session strictly via the server-side
 * `get_admin_session_status` RPC. Signs out and fails closed on any non-admin
 * or error state.
 */
export async function verifyAdminSessionWithClient(client, activeSession) {
  if (!client || !activeSession?.user?.id) {
    return { authorized: false, error: null };
  }

  try {
    const res = await client.rpc("get_admin_session_status");
    if (res?.error) {
      await client.auth?.signOut?.().catch(() => {});
      return {
        authorized: false,
        error: ACCESS_DENIED_MESSAGE,
      };
    }

    const row = Array.isArray(res?.data) ? res.data[0] : res?.data;
    if (!row || row.is_admin !== true || row.user_id !== activeSession.user.id) {
      await client.auth?.signOut?.().catch(() => {});
      return {
        authorized: false,
        error: ACCESS_DENIED_MESSAGE,
      };
    }

    return {
      authorized: true,
      role: row.role || "admin",
      error: null,
    };
  } catch {
    await client.auth?.signOut?.().catch(() => {});
    return {
      authorized: false,
      error: ACCESS_DENIED_MESSAGE,
    };
  }
}
