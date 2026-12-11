import { createTheme } from "@mui/material/styles";
import { blue, grey, red } from "@mui/material/colors";

/** 밝은 화면과 어두운 화면의 색. 수익은 빨강, 손해는 파랑(한국 관례)이에요. */
export function makeTheme(mode) {
  const dark = mode === "dark";
  return createTheme({
    palette: {
      mode,
      // 화면 자체는 무채색으로 두고, 색은 수익과 손해, 별점, 1위 카드에만 써요.
      primary: { main: dark ? grey[200] : grey[900] },
      background: dark ? { default: "#101114", paper: "#1b1c20" } : { default: "#f4f5f7", paper: "#fff" },
      up: { main: dark ? red[300] : red[700] },
      down: { main: dark ? blue[300] : blue[800] },
      flat: { main: dark ? grey[400] : grey[700] },
      // 그래프에서 "넣은 돈" 선의 색
      invested: dark ? grey[500] : grey[600],
      star: dark ? "#ffc53d" : "#f5a300",
      // 1위 카드의 바탕
      hero: dark ? "linear-gradient(160deg, #3a2f14 0%, #1b1c20 60%)" : "linear-gradient(160deg, #fff1cc 0%, #ffffff 60%)",
      // 가짜 데이터 표시
      fake: dark ? { bg: "#4a3a0c", text: "#ffd866" } : { bg: "#ffe9a8", text: "#6b4a00" },
    },
    shape: { borderRadius: 20 },
    typography: {
      fontFamily: '"Noto Sans KR", system-ui, -apple-system, "Apple SD Gothic Neo", "Malgun Gothic", Roboto, sans-serif',
      h3: { fontWeight: 800, letterSpacing: "-0.02em" },
      h4: { fontWeight: 800, letterSpacing: "-0.02em" },
      h5: { fontWeight: 700 },
      h6: { fontWeight: 700 },
    },
    components: {
      // 한글이 낱말 중간에서 끊기지 않게 해요. 아주 긴 이름은 넘치지 않게 꺾어요.
      MuiCssBaseline: { styleOverrides: { body: { wordBreak: "keep-all", overflowWrap: "break-word" } } },
      MuiPaper: { defaultProps: { elevation: 0 }, styleOverrides: { root: { backgroundImage: "none" } } },
    },
  });
}

/** 카드 테두리: 밝은 화면에서는 옅은 그림자, 어두운 화면에서는 옅은 선 */
export const cardSx = (theme) =>
  theme.palette.mode === "dark"
    ? { border: "1px solid rgba(255,255,255,0.08)" }
    : { boxShadow: "0 1px 2px rgba(16,24,40,0.05), 0 6px 20px rgba(16,24,40,0.06)" };
