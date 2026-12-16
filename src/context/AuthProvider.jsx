import { useCallback, useEffect, useMemo, useState } from "react";
import { ApiError, AUTH_EXPIRED_EVENT, getActiveBranchId, setActiveBranchId } from "../api/axios";
import { accountApi, authApi, branchesApi, setupApi } from "../api/services";
import { clearToken, getToken, setToken } from "../api/token";
import { AuthContext } from "./contexts";

/**
 * Session state for the admin panel.
 * status: "loading" | "setup" (no admin yet) | "guest" | "authed"
 */
export default function AuthProvider({ children }) {
  const [status, setStatus] = useState("loading");
  const [user, setUser] = useState(null);
  const [clinicName, setClinicName] = useState("DNA Skin & Dental Clinic");
  const [branches, setBranches] = useState([]);
  const [activeBranchId, setBranchState] = useState(() => getActiveBranchId());
  const [bootError, setBootError] = useState(null);

  const selectBranch = useCallback((id) => {
    const next = setActiveBranchId(id || "all");
    setBranchState(next);
  }, []);

  const reloadBranches = useCallback(async () => {
    try {
      const res = await branchesApi.list({ status: "all" });
      const items = res?.items || [];
      setBranches(items);
      const cur = getActiveBranchId();
      if (cur && cur !== "all" && !items.some((b) => b.id === cur)) {
        setActiveBranchId("all");
        setBranchState("all");
      }
      return items;
    } catch {
      return [];
    }
  }, []);

  const toGuest = useCallback(() => {
    clearToken();
    setUser(null);
    setBranches([]);
    setStatus("guest");
  }, []);

  const boot = useCallback(async () => {
    try {
      const setup = await setupApi.status();
      if (setup?.clinicName) setClinicName(setup.clinicName);
      if (!setup?.adminExists) {
        clearToken();
        setStatus("setup");
        return;
      }
      if (!getToken()) {
        setStatus("guest");
        return;
      }
      const { user: me } = await authApi.me();
      if (me.role !== "admin") return toGuest();
      setUser(me);
      setStatus("authed");
      await reloadBranches();
    } catch (err) {
      if (err.status === 401) return toGuest();
      setBootError(err);
      setStatus("guest");
    }
  }, [toGuest, reloadBranches]);

  useEffect(() => {
    // State is only set after the first await inside boot(), so no cascading render.
    // eslint-disable-next-line react-hooks/set-state-in-effect
    boot();
  }, [boot]);

  const retry = useCallback(() => {
    setBootError(null);
    setStatus("loading");
    return boot();
  }, [boot]);

  // Any 401 from the API (expired / revoked token) → back to login.
  useEffect(() => {
    const onExpired = () => {
      setUser(null);
      setStatus((s) => (s === "setup" ? s : "guest"));
    };
    window.addEventListener(AUTH_EXPIRED_EVENT, onExpired);
    return () => window.removeEventListener(AUTH_EXPIRED_EVENT, onExpired);
  }, []);

  const login = useCallback(async ({ loginId, password, remember }) => {
    const data = await authApi.login({ loginId: loginId.trim(), password, remember });
    if (data.user.role !== "admin") {
      throw new ApiError({
        status: 403,
        code: "FORBIDDEN",
        message: "This panel is for the clinic admin only. Employees should use the Employee Portal.",
      });
    }
    setToken(data.token, remember);
    setUser(data.user);
    setStatus("authed");
    reloadBranches();
    return data.user;
  }, [reloadBranches]);

  const registerAdmin = useCallback(async (body) => {
    const data = await setupApi.registerAdmin(body);
    setToken(data.token, true);
    setUser(data.user);
    setStatus("authed");
    reloadBranches();
    return data.user;
  }, [reloadBranches]);

  const logout = useCallback(async () => {
    try {
      await authApi.logout();
    } catch {
      /* stateless JWT — deleting it locally is enough */
    }
    toGuest();
  }, [toGuest]);

  /** 204 + every admin session revoked → straight to login. */
  const changePassword = useCallback(
    async (body) => {
      await accountApi.changePassword(body);
      toGuest();
    },
    [toGuest],
  );

  const activeBranch = useMemo(
    () => branches.find((b) => b.id === activeBranchId) || null,
    [branches, activeBranchId],
  );

  const value = useMemo(
    () => ({
      status,
      user,
      clinicName,
      branches,
      activeBranchId,
      activeBranch,
      selectBranch,
      reloadBranches,
      bootError,
      login,
      logout,
      registerAdmin,
      changePassword,
      retry,
    }),
    [status, user, clinicName, branches, activeBranchId, activeBranch, selectBranch, reloadBranches, bootError, login, logout, registerAdmin, changePassword, retry],
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}
