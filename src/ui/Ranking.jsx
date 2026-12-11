import { useEffect, useMemo, useState } from "react";
import Alert from "@mui/material/Alert";
import Box from "@mui/material/Box";
import Card from "@mui/material/Card";
import CardActionArea from "@mui/material/CardActionArea";
import Chip from "@mui/material/Chip";
import IconButton from "@mui/material/IconButton";
import List from "@mui/material/List";
import ListItem from "@mui/material/ListItem";
import ListItemButton from "@mui/material/ListItemButton";
import Paper from "@mui/material/Paper";
import Stack from "@mui/material/Stack";
import Typography from "@mui/material/Typography";
import { useTheme } from "@mui/material/styles";
import CalendarMonth from "@mui/icons-material/CalendarMonth";
import ChevronRight from "@mui/icons-material/ChevronRight";
import InfoOutlined from "@mui/icons-material/InfoOutlined";
import PaymentsOutlined from "@mui/icons-material/PaymentsOutlined";
import PlaylistRemove from "@mui/icons-material/PlaylistRemove";
import { dcaTimeline } from "../core/dca.js";
import { pickTop } from "../core/top.js";
import { direction, formatKrwExact, formatPct, formatSpan } from "./format.js";
import HowDialog from "./HowDialog.jsx";
import { CRITERIA, FakeChip, Meters, MetersLegend, RankBadge, Ret, ScoreBar } from "./parts.jsx";
import { footnote, isFake } from "./texts.js";
import { ReturnSpark } from "./ValueChart.jsx";

/** 첫 화면: 크게 보여 주는 1~3위 + 전체 순위 */
export default function Ranking({ result, settings, onOpen, origin }) {
  const [howOpen, setHowOpen] = useState(false);
  const top = pickTop(result.items, settings.topCount);

  // 자세히 보기에서 돌아오면 눌렀던 카드나 줄로 되돌아가요.
  const originId = origin?.id;
  const originFrom = origin?.from;
  useEffect(() => {
    if (!originId) return;
    const card = originFrom === "top" ? document.querySelector(`[data-row-top="${originId}"]`) : null;
    const target = card || document.querySelector(`[data-row="${originId}"]`);
    if (!target) return;
    target.focus({ preventScroll: true });
    target.scrollIntoView?.({ block: "center" });
  }, [originId, originFrom]);

  return (
    <Stack component="main" spacing={2}>
      <Stack direction="row" spacing={1} sx={{ alignItems: "center" }}>
        <Typography variant="h5" component="h1" sx={{ flex: 1 }}>
          뭘 모을까?
        </Typography>
        {isFake(result) && <FakeChip />}
        <IconButton aria-label="순위는 이렇게 매겼어요" onClick={() => setHowOpen(true)}>
          <InfoOutlined />
        </IconButton>
      </Stack>

      <Stack direction="row" spacing={2} useFlexGap sx={{ color: "text.secondary", alignItems: "center", flexWrap: "wrap" }}>
        <Stack direction="row" spacing={0.5} sx={{ alignItems: "center" }}>
          <PaymentsOutlined fontSize="small" aria-hidden="true" />
          <Typography variant="body2">장이 열리는 날마다 {formatKrwExact(result.amount)}</Typography>
        </Stack>
        <Stack direction="row" spacing={0.5} sx={{ alignItems: "center" }}>
          <CalendarMonth fontSize="small" aria-hidden="true" />
          <Typography variant="body2">{formatSpan(result.period.years)} 동안</Typography>
        </Stack>
      </Stack>

      {top.length > 0 ? (
        <Box>
          <Stack component="ol" spacing={1.5} sx={{ listStyle: "none", p: 0, m: 0, mb: 0.5 }} aria-label="모으기 좋았던 ETF">
            {top.map((it) => (
              <Box component="li" key={it.id}>
                <PickCard item={it} result={result} onOpen={onOpen} />
              </Box>
            ))}
          </Stack>
          <MetersLegend onClick={() => setHowOpen(true)} />
        </Box>
      ) : (
        <Alert severity="info" role="status">
          크게 보여 줄 만한 ETF가 없어요. 1위도 이익이 나지 않았거나, {result.windowYears}년씩 모아 본 경우의 절반 넘게 손해로 끝났어요.
        </Alert>
      )}

      <Box component="section" aria-labelledby="all-title">
        <Stack direction="row" sx={{ alignItems: "baseline", justifyContent: "space-between", px: 0.5, mb: 0.5 }}>
          <Typography id="all-title" variant="subtitle2" component="h2">
            전체 순위
          </Typography>
          <Typography variant="caption" color="textSecondary">
            종합 점수순 · 오른쪽은 수익률
          </Typography>
        </Stack>
        <Paper variant="outlined">
          <List disablePadding component="ol">
            {result.items.map((it, i) => (
              <ListItem key={it.id} disablePadding divider={i < result.items.length - 1}>
                <ListItemButton
                  data-row={it.id}
                  onClick={() => onOpen(it.id, "row")}
                  aria-label={`${it.rank}위 ${it.title}, 종합 ${Math.round(it.score)}점, 수익률 ${formatPct(it.total.ret)}, 자세히 보기`}
                  sx={{ gap: 1.5, py: 1.25 }}
                >
                  <RankBadge rank={it.rank} />
                  <Box sx={{ flex: 1, minWidth: 0 }}>
                    <Typography noWrap sx={{ fontWeight: 700 }}>
                      {it.title}
                    </Typography>
                    {it.subtitle && (
                      <Typography variant="caption" color="textSecondary" noWrap component="div">
                        {it.subtitle}
                      </Typography>
                    )}
                    <Stack direction="row" spacing={1} sx={{ alignItems: "center" }}>
                      <ScoreBar value={it.score} label={`종합 ${Math.round(it.score)}점`} />
                      <Typography variant="caption" color="textSecondary" sx={{ minWidth: 34, textAlign: "right" }}>
                        {Math.round(it.score)}점
                      </Typography>
                    </Stack>
                  </Box>
                  <Ret value={it.total.ret} />
                  <ChevronRight color="action" aria-hidden="true" />
                </ListItemButton>
              </ListItem>
            ))}
          </List>
        </Paper>
      </Box>

      <Stack direction="row" spacing={1} useFlexGap sx={{ alignItems: "center", justifyContent: "space-between", flexWrap: "wrap" }}>
        <Typography variant="caption" color="textSecondary">
          {footnote(result)}
        </Typography>
        {result.excluded.length > 0 && (
          <Chip size="small" variant="outlined" icon={<PlaylistRemove />} label={`순위에서 뺀 ETF ${result.excluded.length}개`} onClick={() => setHowOpen(true)} />
        )}
      </Stack>

      <HowDialog open={howOpen} onClose={() => setHowOpen(false)} result={result} topCount={settings.topCount} />
    </Stack>
  );
}

/** 크게 보여 주는 카드: 순위, 이름, 수익률과 종합 점수, 수익률이 움직인 모양, 세 기준 점수 */
function PickCard({ item, result, onOpen }) {
  const theme = useTheme();
  const dir = direction(item.total.ret);
  const timeline = useMemo(() => dcaTimeline(item.prices, result.amount), [item, result.amount]);
  return (
    <Card variant="outlined">
      <CardActionArea
        data-row-top={item.id}
        onClick={() => onOpen(item.id, "top")}
        aria-label={`${item.rank}위 ${item.title}, 수익률 ${formatPct(item.total.ret)}, 종합 ${Math.round(item.score)}점(${CRITERIA.map((c) => `${c.short} ${Math.round(item.points[c.key])}점`).join(", ")}), 자세히 보기`}
        sx={{ p: 2 }}
      >
        <Stack direction="row" spacing={1.5} sx={{ alignItems: "center" }}>
          <RankBadge rank={item.rank} medal />
          <Box sx={{ flex: 1, minWidth: 0 }}>
            <Typography variant="h6" component="span" noWrap sx={{ display: "block" }}>
              {item.title}
            </Typography>
            {item.subtitle && (
              <Typography variant="caption" color="textSecondary" noWrap component="span" sx={{ display: "block" }}>
                {item.subtitle}
              </Typography>
            )}
          </Box>
          <Box sx={{ textAlign: "right" }}>
            <Ret value={item.total.ret} variant="h4" />
            <Typography variant="caption" color="textSecondary" component="span" sx={{ display: "block" }}>
              종합 {Math.round(item.score)}점
            </Typography>
          </Box>
        </Stack>
        <Box component="span" aria-hidden="true" sx={{ display: "block", my: 1, pointerEvents: "none" }}>
          <ReturnSpark invested={timeline.invested} value={timeline.value} color={theme.palette[dir].main} />
        </Box>
        <Meters points={item.points} />
      </CardActionArea>
    </Card>
  );
}
