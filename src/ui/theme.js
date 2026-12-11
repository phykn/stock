import { createTheme } from "@mui/material/styles";
import { blue, grey, red } from "@mui/material/colors";

/** 밝은 화면과 어두운 화면의 색. 수익은 빨강, 손해는 파랑(한국 관례)이에요. */
export function makeTheme(mode) {
  const dark = mode === "dark";
  return createTheme({
    palette: {
      mode,
      // 화면 자체는 무채색으로 두고, 색은 수익과 손해에만 써요.
      primary: { main: dark ? grey[200] : grey[900] },
      background: dark ? { default: "#121212", paper: "#1c1c1e" } : { default: grey[100], paper: "#fff" },
      up: { main: dark ? red[300] : red[700] },
      down: { main: dark ? blue[300] : blue[800] },
      flat: { main: dark ? grey[400] : grey[700] },
      // 그래프 선 색(색각 이상 구분과 대비를 확인한 값)
      chart: { value: dark ? "#3aa88c" : "#0a7a5c", invested: dark ? grey[500] : grey[600] },
      medal: ["#ffd54f", "#cfd8dc", "#ffab91"],
    },
    shape: { borderRadius: 16 },
    typography: {
      fontFamily: '"Noto Sans KR", system-ui, -apple-system, "Apple SD Gothic Neo", "Malgun Gothic", Roboto, sans-serif',
      h4: { fontWeight: 700 },
      h5: { fontWeight: 700 },
      h6: { fontWeight: 700 },
    },
  });
}
