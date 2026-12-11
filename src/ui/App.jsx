import { useCallback, useEffect, useMemo, useState } from "react";
import Alert from "@mui/material/Alert";
import Box from "@mui/material/Box";
import CircularProgress from "@mui/material/CircularProgress";
import Container from "@mui/material/Container";
import CssBaseline from "@mui/material/CssBaseline";
import Stack from "@mui/material/Stack";
import Typography from "@mui/material/Typography";
import { ThemeProvider } from "@mui/material/styles";
import { analyze } from "../core/analyze.js";
import { loadMarket } from "../data/index.js";
import { ETFS } from "../etfs.js";
import { SETTINGS } from "../settings.js";
import Detail from "./Detail.jsx";
import { useColorMode, useHashId } from "./hooks.js";
import { FakeChip } from "./parts.jsx";
import Ranking from "./Ranking.jsx";
import { excludedLines, isFake, problemMessage } from "./texts.js";
import { makeTheme } from "./theme.js";

/** 시세를 불러와 계산하고, 순위 화면이나 자세히 보기 화면을 보여 줘요. */
export default function App({ etfs = ETFS, settings = SETTINGS, load = loadMarket }) {
  const mode = useColorMode();
  const theme = useMemo(() => makeTheme(mode), [mode]);
  const [state, setState] = useState({ status: "loading" });
  const [id, open, close] = useHashId();
  // 어느 카드나 줄에서 자세히 보기를 열었는지. 돌아왔을 때 그 자리로 되돌아가는 데 써요.
  const [origin, setOrigin] = useState(null);

  useEffect(() => {
    let alive = true;
    Promise.resolve()
      .then(() => load(etfs, settings))
      .then((market) => alive && setState({ status: "ready", result: analyze(market, settings) }))
      .catch((error) => alive && setState({ status: "error", message: error?.message || String(error) }));
    return () => {
      alive = false;
    };
  }, [etfs, settings, load]);

  const result = state.result;
  const item = result?.ok ? result.items.find((it) => it.id === id) : null;
  const itemId = item?.id;
  // 결과가 없을 때(불러오는 중, 실패)는 설정을 보고, 있을 때는 결과에 적힌 출처를 봐요.
  const fake = result ? isFake(result) : settings.dataSource === "fake";

  const openFrom = useCallback(
    (nextId, from) => {
      setOrigin({ id: nextId, from });
      open(nextId);
    },
    [open],
  );

  // 주소(#이름)로 바로 들어온 경우에도 돌아갈 줄을 기억해요.
  useEffect(() => {
    if (itemId) setOrigin((prev) => (prev?.id === itemId ? prev : { id: itemId, from: "row" }));
  }, [itemId]);

  useEffect(() => {
    const mark = fake ? " (가짜 데이터)" : "";
    document.title = item ? `${item.title} · 뭘 모을까?${mark}` : `뭘 모을까?${mark}`;
  }, [fake, item]);

  let view;
  if (state.status === "loading") {
    view = (
      <Plain fake={fake}>
        <Stack sx={{ alignItems: "center", py: 8 }} role="status">
          <CircularProgress aria-label="계산하는 중이에요" />
        </Stack>
      </Plain>
    );
  } else if (state.status === "error") {
    view = (
      <Plain fake={fake}>
        <Alert severity="error">불러오지 못했어요. {state.message}</Alert>
      </Plain>
    );
  } else if (!result.ok) {
    view = <Problem result={result} />;
  } else if (item) {
    view = <Detail result={result} item={item} topCount={settings.topCount} onBack={close} />;
  } else {
    view = <Ranking result={result} settings={settings} onOpen={openFrom} origin={origin} />;
  }

  return (
    <ThemeProvider theme={theme}>
      <CssBaseline enableColorScheme />
      <Container maxWidth="sm" sx={{ py: 2 }}>
        {view}
      </Container>
    </ThemeProvider>
  );
}

/** 순위가 없는 화면(불러오는 중, 실패, 순위를 못 냄)의 틀: 제목과 가짜 표시 */
function Plain({ fake, children }) {
  return (
    <Stack component="main" spacing={2}>
      <Stack direction="row" spacing={1} sx={{ alignItems: "center" }}>
        <Typography variant="h5" component="h1" sx={{ flex: 1 }}>
          뭘 모을까?
        </Typography>
        {fake && <FakeChip />}
      </Stack>
      {children}
    </Stack>
  );
}

/** 순위를 내지 못했을 때 */
function Problem({ result }) {
  const lines = excludedLines(result);
  return (
    <Plain fake={isFake(result)}>
      <Alert severity="warning">{problemMessage(result)}</Alert>
      {lines.length > 0 && (
        <Box>
          <Typography variant="subtitle2" component="h2">
            순위에 넣지 않은 ETF
          </Typography>
          <Typography component="ul" variant="body2" color="textSecondary" sx={{ pl: 2.5, mt: 0.5 }}>
            {lines.map((line) => (
              <li key={line}>{line}</li>
            ))}
          </Typography>
        </Box>
      )}
    </Plain>
  );
}
