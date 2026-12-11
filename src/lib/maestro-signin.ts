import {useEffect, type MouseEvent} from "react";
import {useQuery}                   from "@tanstack/react-query";
import {signinOptions}              from "../server/auth";

// «Maestro-ээр нэвтрэх» on the sign-in page — the way in for the app's
// owner and staff (the maestro people who made it are its admins at once,
// no password, no account to make first). The page draws the button in
// its own look; this gives it what it needs.
//
// ⛔ maestro shows the preview in an iframe, where the door cannot open:
// framed, the button opens a POPUP (window.open, never target=_blank —
// it drops window.opener), the popup hands back a one-time code, and the
// frame makes its own session with it.

const START = "/auth/maestro/start";

const ERRORS: Record<string, string> = {
  off     : "Maestro-ээр нэвтрэх одоохондоо холбогдоогүй байна",
  maestro : "Maestro-ээр нэвтрэхийг цуцаллаа",
  state   : "Нэвтрэх хугацаа дууссан, дахин оролдоно уу",
  token   : "Maestro хариу өгсөнгүй, дахин оролдоно уу",
  code    : "Нэвтрэх хугацаа дууссан, дахин оролдоно уу",
};

export interface MaestroSignin {
  /** false: maestro has not written its env — draw no button. */
  available : boolean;
  href      : string;
  onClick   : (e: MouseEvent) => void;
  /** The last try's failure, in words for the person; "" when none. */
  error     : string;
}

export function useMaestroSignin(): MaestroSignin {
  const options = useQuery({
    queryKey  : ["signin-options"],
    queryFn   : () => signinOptions(),
    staleTime : Infinity,
  });

  // The popup's code, from this origin only.
  useEffect(() => {
    const onMessage = async (e: MessageEvent) => {
      if (e.origin !== location.origin || e.data?.type !== "maestro-signin")
        return;
      const r = await fetch("/auth/maestro/redeem", {
        method  : "POST",
        headers : {"content-type": "application/json"},
        body    : JSON.stringify({code: String(e.data.code ?? "")}),
      });
      location.replace(r.ok ? "/" : "/?maestro_error=code");
    };
    window.addEventListener("message", onMessage);
    return () => window.removeEventListener("message", onMessage);
  }, []);

  const framed = typeof window !== "undefined" && window.top !== window;
  const onClick = (e: MouseEvent) => {
    if (!framed) return;
    e.preventDefault();
    window.open(`${START}?frame=1`, "maestro-signin",
      "popup,width=480,height=680");
  };
  const why = typeof window === "undefined" ? ""
    : new URLSearchParams(location.search).get("maestro_error") ?? "";

  return {
    available : options.data?.maestro === true,
    href      : START,
    onClick,
    error     : why ? (ERRORS[why] ?? ERRORS.token!) : "",
  };
}
