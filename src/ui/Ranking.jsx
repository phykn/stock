import { useEffect, useMemo, useState } from "react";
import Alert from "@mui/material/Alert";
import Box from "@mui/material/Box";
import Button from "@mui/material/Button";
import Link from "@mui/material/Link";
import CardActionArea from "@mui/material/CardActionArea";
import List from "@mui/material/List";
import ListItem from "@mui/material/ListItem";
import ListItemButton from "@mui/material/ListItemButton";
import Paper from "@mui/material/Paper";
import Stack from "@mui/material/Stack";
import Typography from "@mui/material/Typography";
import ChevronRight from "@mui/icons-material/ChevronRight";
import EmojiEvents from "@mui/icons-material/EmojiEvents";
import HelpOutline from "@mui/icons-material/HelpOutlineOutlined";
import { dcaTimeline } from "../core/dca.js";
import { pickBest } from "../core/top.js";
import { direction, formatKrw, formatKrwExact, formatPct, formatSpan } from "./format.js";
import HowDialog from "./HowDialog.jsx";
import { FakeChip, MoneyRow, pointsOf, RankBadge, Ret, Stars, starsOf, visuallyHidden } from "./parts.jsx";
import { footnote, isFake } from "./texts.js";
import { cardSx } from "./theme.js";
import { MiniValueChart } from "./ValueChart.jsx";

const about = (it) => `${it.rank}위 ${it.title}${it.subtitle ? ` (${it.subtitle})` : ""}, 별 다섯 개 중 ${starsOf(it.score)}개 ${pointsOf(it.score)}점, 수익률 ${formatPct(it.total.ret)}`;
const rowLabel = (it) => `${about(it)}, 자세히 보기`;

/** 첫 화면: 1위를 크게, 나머지는 한 줄씩 */
export default function Ranking({ result, onOpen, originId }) {
  const [howOpen, setHowOpen] = useState(false);
  const [howSection, setHowSection] = useState(null);
  const openHow = (section = null) => {
    setHowSection(section);
    setHowOpen(true);
  };
  const hero = pickBest(result.items);
  const rest = hero ? result.items.filter((it) => it.id !== hero.id) : result.items;

  // 자세히 보기에서 돌아오면 눌렀던 카드나 줄로 되돌아가요.
  useEffect(() => {
    if (!originId) return;
    const target = document.querySelector(`[data-row="${originId}"]`);
    if (!target) return;
    target.focus({ preventScroll: true });
    target.scrollIntoView?.({ block: "center" });
  }, [originId]);

  return (
    <Stack component="main" spacing={2}>
      <Box>
        <Stack direction="row" spacing={1} sx={{ alignItems: "center" }}>
          <Typography variant="h4" component="h1" sx={{ flex: 1 }}>
            뭘 모을까?
          </Typography>
          {isFake(result) && <FakeChip />}
        </Stack>
        <Typography color="textSecondary" sx={{ mt: 0.5 }}>
          매일 {formatKrwExact(result.amount)}씩 {formatSpan(result.period.years)} 모았다면
        </Typography>
      </Box>

      {hero ? (
        <HeroCard item={hero} result={result} onOpen={onOpen} />
      ) : (
        <Alert severity="info" role="status">
          크게 보여 줄 만한 ETF가 없어요. 1위도 이익이 나지 않았거나, {result.windowYears}년씩 모아 본 경우의 절반 넘게 손해로 끝났어요.
        </Alert>
      )}

      {rest.length > 0 && (
        <Box>
          {/* 화면에는 안 보이지만, 화면 낭독기로 목록까지 바로 건너뛸 수 있게 제목을 둬요. */}
          <Typography component="h2" id="rank-list-title" sx={visuallyHidden}>
            {hero ? "나머지 순위" : "순위"}
          </Typography>
          {/* 수익률이 더 높은데 순위가 낮은 줄이 있어도 놀라지 않게, 무엇의 순서인지 바로 위에 적어요. */}
          <Typography variant="body2" color="textSecondary" sx={{ px: 0.5, pb: 1 }}>
            별점이 높은 순서예요. 수익률만 보고 정하지 않아요.
          </Typography>
        <Paper sx={[cardSx, { overflow: "hidden" }]}>
          <List disablePadding component="ol" start={rest[0].rank} aria-labelledby="rank-list-title">
            {rest.map((it, i) => (
              <ListItem key={it.id} disablePadding divider={i < rest.length - 1}>
                <ListItemButton data-row={it.id} onClick={() => onOpen(it.id)} aria-label={rowLabel(it)} sx={{ gap: 1.5, py: 1.5 }}>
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
                    {/* 아주 좁은 화면에서는 별을 조금 작게 그려서 수익률과 부딪치지 않게 해요. */}
                    <Box aria-hidden="true" sx={{ mt: 0.25, "@media (max-width:359.95px)": { "& .MuiRating-root": { fontSize: 18 } } }}>
                      <Stars score={it.score} size="medium" showScore />
                    </Box>
                  </Box>
                  <Ret value={it.total.ret} variant="body1" />
                  <ChevronRight color="disabled" aria-hidden="true" sx={{ mr: -1 }} />
                </ListItemButton>
              </ListItem>
            ))}
          </List>
        </Paper>
        </Box>
      )}

      <Stack spacing={0.5} sx={{ alignItems: "center" }}>
        <Button size="small" color="inherit" startIcon={<HelpOutline />} onClick={() => openHow()} sx={{ color: "text.secondary" }}>
          별점은 어떻게 매겼나요?
        </Button>
        <Typography variant="caption" color="textSecondary" sx={{ textAlign: "center" }}>
          {footnote(result)}
        </Typography>
        {result.excluded.length > 0 && (
          <Link component="button" type="button" variant="caption" color="textSecondary" onClick={() => openHow("excluded")}>
            순위에서 뺀 ETF {result.excluded.length}개 보기
          </Link>
        )}
      </Stack>

      <HowDialog open={howOpen} onClose={() => setHowOpen(false)} result={result} section={howSection} />
    </Stack>
  );
}

/** 1위 카드: 이름, 별점, 수익률, 넣은 돈과 지금 가치를 그림과 함께 */
function HeroCard({ item, result, onOpen }) {
  const timeline = useMemo(() => dcaTimeline(item.prices, result.amount), [item, result.amount]);
  const dir = direction(item.total.ret);
  return (
    <Paper sx={[cardSx, { overflow: "hidden", background: (theme) => theme.palette.hero }]}>
      <CardActionArea data-row={item.id} data-hero onClick={() => onOpen(item.id)} aria-label={`${about(item)}, 넣은 돈 ${formatKrw(item.total.invested)}, 지금 가치 ${formatKrw(item.total.value)}, 자세히 보기`} sx={{ display: "block", p: 2.5, pb: 2 }}>
        <Stack direction="row" spacing={0.75} sx={{ alignItems: "center", color: "text.secondary" }}>
          <EmojiEvents aria-hidden="true" sx={(theme) => ({ color: theme.palette.star })} />
          <Typography variant="subtitle2" component="span" sx={{ fontWeight: 700, flex: 1 }}>
            {item.rank}위
          </Typography>
          <Typography variant="body2" component="span" aria-hidden="true">
            자세히
          </Typography>
          <ChevronRight fontSize="small" aria-hidden="true" sx={{ ml: -0.5, mr: -0.75 }} />
        </Stack>
        <Stack direction="row" spacing={1.5} sx={{ alignItems: "flex-end", mt: 0.5 }}>
          <Box sx={{ flex: 1, minWidth: 0 }}>
            <Typography variant="h4" component="span" noWrap sx={{ display: "block" }}>
              {item.title}
            </Typography>
            {item.subtitle && (
              <Typography variant="body2" color="textSecondary" noWrap component="span" sx={{ display: "block" }}>
                {item.subtitle}
              </Typography>
            )}
          </Box>
          <Ret value={item.total.ret} variant="h4" />
        </Stack>
        <Box component="span" aria-hidden="true" sx={{ display: "block", mt: 0.5 }}>
          <Stars score={item.score} size="medium" showScore />
        </Box>
        <Box component="span" aria-hidden="true" sx={{ display: "block", mx: -2.5, my: 1, pointerEvents: "none" }}>
          <MiniValueChart invested={timeline.invested} value={timeline.value} />
        </Box>
        <Box component="span" aria-hidden="true" sx={{ display: "block" }}>
          <MoneyRow invested={formatKrw(item.total.invested)} value={formatKrw(item.total.value)} color={`${dir}.main`} />
        </Box>
      </CardActionArea>
    </Paper>
  );
}
