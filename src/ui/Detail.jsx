import { useEffect, useMemo, useRef, useState } from "react";
import Accordion from "@mui/material/Accordion";
import AccordionDetails from "@mui/material/AccordionDetails";
import AccordionSummary from "@mui/material/AccordionSummary";
import Avatar from "@mui/material/Avatar";
import Box from "@mui/material/Box";
import Button from "@mui/material/Button";
import IconButton from "@mui/material/IconButton";
import Paper from "@mui/material/Paper";
import Stack from "@mui/material/Stack";
import Table from "@mui/material/Table";
import TableBody from "@mui/material/TableBody";
import TableCell from "@mui/material/TableCell";
import TableContainer from "@mui/material/TableContainer";
import TableHead from "@mui/material/TableHead";
import TableRow from "@mui/material/TableRow";
import Typography from "@mui/material/Typography";
import ArrowBack from "@mui/icons-material/ArrowBack";
import ExpandMore from "@mui/icons-material/ExpandMore";
import HelpOutline from "@mui/icons-material/HelpOutlineOutlined";
import { dcaTimeline } from "../core/dca.js";
import { direction, formatKrw, formatKrwExact, formatMonth, formatPct, formatSpan, formatWon } from "./format.js";
import HowDialog from "./HowDialog.jsx";
import { CRITERIA, FakeChip, MoneyRow, Ret, Stars, starsOf } from "./parts.jsx";
import { footnote, isFake, yearRows } from "./texts.js";
import { cardSx } from "./theme.js";
import ValueChart from "./ValueChart.jsx";

// 표의 첫 칸과 마지막 칸은 카드 안쪽 여백에 맞춰요. "&&"는 표 전체에 준 좁은 여백보다 앞서게 해요.
const FIRST = { "&&": { pl: 2.5 }, whiteSpace: "nowrap" };
const LAST = { "&&": { pr: 2.5 } };

/** 둘째 화면: ETF 하나를 숫자 몇 개와 그래프 하나, 별점 세 줄로 */
/** "언제 시작해도 괜찮았나"를 한 줄로. 0번이나 전부일 때는 "모두"로 말해요. */
export function steadyFact(years, count, okCount) {
  if (okCount <= 0) return `${years}년씩 모아 본 ${count}번 모두 손해로 끝났어요`;
  if (okCount >= count) return `${years}년씩 모아 본 ${count}번 모두 손해 없이 끝났어요`;
  return `${years}년씩 모아 본 ${count}번 중 ${okCount}번은 손해 없이 끝났어요`;
}

export default function Detail({ result, item, onBack }) {
  const [howOpen, setHowOpen] = useState(false);
  const heading = useRef(null);
  useEffect(() => {
    window.scrollTo?.(0, 0);
    heading.current?.focus({ preventScroll: true });
  }, [item.id]);

  const timeline = useMemo(() => dcaTimeline(item.prices, result.amount), [item, result.amount]);
  const rows = useMemo(() => yearRows(result.dates, timeline.invested, timeline.value), [result.dates, timeline]);
  const w = item.windows;
  const dir = direction(item.total.ret);
  // 세 기준마다 별점 옆에 붙이는 한마디
  const years = result.windowYears;
  const facts = {
    profit: (
      <>
        처음부터 끝까지 모아 <Ret value={item.total.ret} variant="inherit" />
      </>
    ),
    steady: steadyFact(years, w.count, w.count - w.lossCount),
    worst: (
      <>
        가장 나빴던 {years}년은 <Ret value={w.worst.ret} variant="inherit" /> ({formatMonth(w.worst.start)} 시작)
      </>
    ),
  };

  return (
    <Stack component="main" spacing={2}>
      <Stack direction="row" spacing={1} sx={{ alignItems: "center" }}>
        <IconButton edge="start" aria-label="순위로 돌아가기" onClick={onBack}>
          <ArrowBack />
        </IconButton>
        <Box sx={{ flex: 1, minWidth: 0 }}>
          <Typography variant="h5" component="h1" tabIndex={-1} ref={heading} sx={{ outline: "none", overflowWrap: "anywhere" }}>
            {item.title}
          </Typography>
          {item.subtitle && (
            <Typography variant="caption" color="textSecondary" component="div" sx={{ overflowWrap: "anywhere" }}>
              {item.subtitle}
            </Typography>
          )}
        </Box>
        {isFake(result) && <FakeChip />}
      </Stack>

      <Paper sx={[cardSx, { p: 2.5, pb: 1 }]}>
        <Stack direction="row" spacing={1} useFlexGap sx={{ alignItems: "center", justifyContent: "space-between", flexWrap: "wrap" }}>
          <Typography variant="body2" color="textSecondary">
            {result.items.length}개 중 {item.rank}위
          </Typography>
          <Stars score={item.score} size="medium" showScore />
        </Stack>
        <Ret value={item.total.ret} variant="h3" component="p" />
        <Typography variant="body2" color="textSecondary" sx={{ mb: 1.5 }}>
          매일 {formatKrwExact(result.amount)}씩 {formatSpan(result.period.years)} 모았다면
        </Typography>
        <MoneyRow invested={formatKrw(item.total.invested)} value={formatKrw(item.total.value)} color={`${dir}.main`} />
        {/* 바로 위 두 금액의 점선·실선 표시가 그래프의 범례 노릇을 해요. */}
        <Box role="group" aria-label={`${item.title}: 넣은 돈과 지금 가치 그래프`} sx={{ mx: -1.5, mt: 1.5 }}>
          <ValueChart dates={result.dates} invested={timeline.invested} value={timeline.value} hideLegend />
        </Box>
      </Paper>

      <Paper sx={[cardSx, { p: 2.5, pb: 1 }]} component="section" aria-labelledby="why-title">
        <Typography id="why-title" variant="subtitle1" component="h2" sx={{ fontWeight: 700, mb: 1 }}>
          별점은 이렇게 나왔어요
        </Typography>
        <Stack component="ul" spacing={1.5} sx={{ listStyle: "none", p: 0, m: 0 }}>
          {CRITERIA.map(({ key, Icon, label }) => (
            <Stack component="li" key={key} direction="row" spacing={1.5} sx={{ alignItems: "flex-start" }}>
              <Avatar aria-hidden="true" sx={{ width: 40, height: 40, bgcolor: "action.hover", color: "text.secondary" }}>
                <Icon />
              </Avatar>
              <Box sx={{ minWidth: 0 }}>
                <Typography variant="body2" sx={{ fontWeight: 700 }}>
                  {label}
                </Typography>
                <Box sx={{ lineHeight: 1 }}>
                  <Stars score={item.points[key]} label={`별 다섯 개 중 ${starsOf(item.points[key])}개`} />
                </Box>
                <Typography variant="caption" color="textSecondary" component="div">
                  {facts[key]}
                </Typography>
              </Box>
            </Stack>
          ))}
        </Stack>
        <Button size="small" color="inherit" startIcon={<HelpOutline />} onClick={() => setHowOpen(true)} sx={{ color: "text.secondary", mt: 1, ml: -0.5 }}>
          별점은 어떻게 매겼나요?
        </Button>
      </Paper>

      {/* 따로 감싸야 위아래 모서리가 다른 상자처럼 둥글어져요. */}
      <Box>
        <Accordion disableGutters slotProps={{ heading: { component: "h2" } }} sx={[cardSx, { "&::before": { display: "none" } }]}>
          <AccordionSummary expandIcon={<ExpandMore />} sx={{ px: 2.5 }}>
            <Typography variant="body2" sx={{ fontWeight: 700 }}>
              숫자로 더 보기
            </Typography>
          </AccordionSummary>
          <AccordionDetails sx={{ p: 0 }}>
            <Typography variant="body2" color="textSecondary" sx={{ px: 2.5, pb: 1 }}>
              1주당 평균 {formatWon(item.total.avgCost)}에 샀고, 마지막 가격은 1주당 {formatWon(item.total.lastPrice)}이에요.
            </Typography>
            <TableContainer>
              <Table size="small" sx={{ "& td, & th": { px: 0.5, fontSize: 13 } }}>
                <TableHead>
                  <TableRow>
                    <TableCell sx={FIRST}>언제</TableCell>
                    <TableCell align="right">넣은 돈</TableCell>
                    <TableCell align="right">그때 가치</TableCell>
                    <TableCell align="right" sx={LAST}>수익률</TableCell>
                  </TableRow>
                </TableHead>
                <TableBody>
                  {rows.map((row) => (
                    <TableRow key={row.key}>
                      <TableCell component="th" scope="row" sx={FIRST}>
                        {row.label}
                      </TableCell>
                      <TableCell align="right" sx={{ whiteSpace: "nowrap" }}>
                        {formatKrw(row.invested)}
                      </TableCell>
                      <TableCell align="right" sx={{ whiteSpace: "nowrap" }}>
                        {formatKrw(row.value)}
                      </TableCell>
                      <TableCell align="right" sx={LAST}>
                        <Ret value={row.ret} variant="body2" />
                      </TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            </TableContainer>
          </AccordionDetails>
        </Accordion>
      </Box>

      <Typography variant="caption" color="textSecondary" sx={{ textAlign: "center" }}>
        {footnote(result)}
      </Typography>

      <HowDialog open={howOpen} onClose={() => setHowOpen(false)} result={result} />
    </Stack>
  );
}
