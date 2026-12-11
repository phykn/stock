import { useCallback, useEffect, useRef, useState } from "react";
import useMediaQuery from "@mui/material/useMediaQuery";

const forcedMode = () => {
  const t = document.documentElement.dataset.theme;
  return t === "dark" || t === "light" ? t : null;
};

/** 밝은 화면인지 어두운 화면인지. <html data-theme="…">가 있으면 그걸 따르고, 없으면 기기 설정을 따라요. */
export function useColorMode() {
  const prefersDark = useMediaQuery("(prefers-color-scheme: dark)");
  const [forced, setForced] = useState(forcedMode);
  useEffect(() => {
    const observer = new MutationObserver(() => setForced(forcedMode()));
    observer.observe(document.documentElement, { attributes: true, attributeFilter: ["data-theme"] });
    return () => observer.disconnect();
  }, []);
  return forced || (prefersDark ? "dark" : "light");
}

function readHash() {
  try {
    return decodeURIComponent(location.hash.slice(1)).toLowerCase();
  } catch {
    return "";
  }
}

/** 주소 뒤 #이름으로 어느 ETF를 보고 있는지 기억해요. 뒤로 가기와 주소 공유가 되게 해요. */
export function useHashId() {
  const [id, setId] = useState(readHash);
  const openedHere = useRef(false);
  useEffect(() => {
    const onChange = () => setId(readHash());
    window.addEventListener("hashchange", onChange);
    return () => window.removeEventListener("hashchange", onChange);
  }, []);
  const open = useCallback((next) => {
    const before = location.hash;
    setId(next);
    location.hash = next;
    // 주소가 실제로 바뀌었을 때만(기록이 하나 쌓였을 때만) 나중에 뒤로 가기를 써요.
    openedHere.current = location.hash !== before;
  }, []);
  const close = useCallback(() => {
    setId("");
    try {
      if (openedHere.current) history.back();
      else history.replaceState(null, "", location.pathname + location.search);
    } catch {
      // 주소를 못 바꾸는 곳에서도 화면은 돌아가요.
    }
    openedHere.current = false;
  }, []);
  return [id, open, close];
}
