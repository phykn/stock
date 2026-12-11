import { useEffect, useMemo, useRef, useState } from "react";
import Accordion from "@mui/material/Accordion";
import AccordionDetails from "@mui/material/AccordionDetails";
import AccordionSummary from "@mui/material/AccordionSummary";
import Box from "@mui/material/Box";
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
import AccountBalanceWalletOutlined from "@mui/icons-material/AccountBalanceWalletOutlined";
import ArrowBack from "@mui/icons-material/ArrowBack";
import ArrowForward from "@mui/icons-material/ArrowForward";
import ExpandMore from "@mui/icons-material/ExpandMore";
import SavingsOutlined from "@mui/icons-material/SavingsOutlined";
import SellOutlined from "@mui/icons-material/SellOutlined";
import Shield from "@mui/icons-material/Shield";
import Umbrella from "@mui/icons-material/Umbrella";
import { dcaTimeline } from "../core/dca.js";
import { direction, formatDate, formatKrw, formatKrwExact, formatMonth, formatPct, formatWon } from "./format.js";
import { FakeChip, Meters, MetersLegend, Ret } from "./parts.jsx";
import { footnote, isFake, yearRows } from "./texts.js";
import HowDialog from "./HowDialog.jsx";
import ValueChart from "./ValueChart.jsx";

/** 둘째 화면: ETF 하나를 그래프 하나와 숫자 몇 개로 */
export default function Detail({ result, item, topCount, onBack }) {
  const [howOpen, setHowOpen] = useState(false);
  const heading = useRef(null);
  useEffect(() => {
    window.scrollTo?.(0, 0);
    heading.current?.focus({ preventScroll: true });
  }, [item.id]);

  const timeline = useMemo(() => dcaTimeline(item.prices, result.amount), [item, result.amount]);
  const rows = useMemo(() => yearRows(result.dates, timeline.invested, timeline.value), [result.dates, timeline]);
  const w = item.windows;
  const endDate = formatDate(result.period.end);

  return (
    <Stack component="main" spacing={2}>
      <Stack direction="row" spacing={1} sx={{ alignItems: "center" }}>
        <IconButton edge="start" aria-label="순위로 돌아가기" onClick={onBack}>
          <ArrowBack />
        </IconButton>
        <Box sx={{ flex: 1, minWidth: 0 }}>
          <Typography variant="h5" component="h1" noWrap tabIndex={-1} ref={heading} sx={{ outline: "none" }}>
            {item.title}
          </Typography>
          {item.subtitle && (
            <Typography variant="caption" color="textSecondary" noWrap component="div">
              {item.subtitle}
            </Typography>
          )}
        </Box>
        {isFake(result) && <FakeChip />}
      </Stack>

      <Paper variant="outlined" sx={{ p: 2 }}>
        <Typography variant="body2" color="textSecondary">
          {result.items.length}개 중 {item.rank}위 · 종합 {Math.round(item.score)}점
        </Typography>
        <Ret value={item.total.ret} variant="h3" component="p" />
        <Box sx={{ mt: 1 }}>
          <Meters points={item.points} />
          <MetersLegend onClick={() => setHowOpen(true)} />
        </Box>
        <Stack direction="row" spacing={1.5} useFlexGap sx={{ alignItems: "center", flexWrap: "wrap", mt: 1 }}>
          <Money Icon={SavingsOutlined} label="넣은 돈" value={formatKrw(item.total.invested)} />
          <ArrowForward color="action" aria-hidden="true" />
          <Money Icon={AccountBalanceWalletOutlined} label="평가 금액" value={formatKrw(item.total.value)} />
        </Stack>
        <Typography variant="caption" color="textSecondary" component="p" sx={{ mt: 1 }}>
          {formatDate(result.period.start)}부터 {endDate}까지 장이 열리는 날마다 {formatKrwExact(result.amount)}
        </Typography>
      </Paper>

      <Paper variant="outlined" sx={{ p: 1 }} component="section" aria-label={`${item.title}: 넣은 돈과 평가 금액 그래프`}>
        <ValueChart dates={result.dates} invested={timeline.invested} value={timeline.value} />
      </Paper>

      <Box sx={{ display: "grid", gap: 1.5, gridTemplateColumns: "repeat(auto-fit, minmax(150px, 1fr))" }}>
        <Tile Icon={Shield} value={`${w.count}번 중 ${w.count - w.lossCount}번`} label={`${result.windowYears}년씩 모았을 때 손해 없이 끝남`} />
        <Tile
          Icon={Umbrella}
          value={formatPct(w.worst.ret)}
          color={`${direction(w.worst.ret)}.main`}
          label={`가장 나빴던 ${result.windowYears}년(${formatMonth(w.worst.start)} 시작)`}
        />
        <Tile Icon={SellOutlined} value={formatWon(item.total.avgCost)} label={`평균 매수가(마지막 가격 ${formatWon(item.total.lastPrice)})`} />
      </Box>

      {/* 따로 감싸야 위아래 모서리가 다른 상자처럼 둥글어져요. */}
      <Box>
        <Accordion variant="outlined" disableGutters slotProps={{ heading: { component: "h2" } }} sx={{ "&::before": { display: "none" } }}>
          <AccordionSummary expandIcon={<ExpandMore />}>
            <Typography variant="body2">해마다 숫자로 보기</Typography>
          </AccordionSummary>
          <AccordionDetails sx={{ p: 0 }}>
            <TableContainer>
              <Table size="small" sx={{ "& td, & th": { px: 0.5, fontSize: 13 }, "& tr > :first-child": { pl: 1.5 }, "& tr > :last-child": { pr: 1.5 } }}>
                <TableHead>
                  <TableRow>
                    <TableCell>언제</TableCell>
                    <TableCell align="right">넣은 돈</TableCell>
                    <TableCell align="right">평가 금액</TableCell>
                    <TableCell align="right">수익률</TableCell>
                  </TableRow>
                </TableHead>
                <TableBody>
                  {rows.map((row) => (
                    <TableRow key={row.key}>
                      <TableCell component="th" scope="row" sx={{ whiteSpace: "nowrap" }}>
                        {row.label}
                      </TableCell>
                      <TableCell align="right" sx={{ whiteSpace: "nowrap" }}>
                        {formatKrw(row.invested)}
                      </TableCell>
                      <TableCell align="right" sx={{ whiteSpace: "nowrap" }}>
                        {formatKrw(row.value)}
                      </TableCell>
                      <TableCell align="right">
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

      <Typography variant="caption" color="textSecondary">
        {footnote(result)}
      </Typography>

      <HowDialog open={howOpen} onClose={() => setHowOpen(false)} result={result} topCount={topCount} />
    </Stack>
  );
}

function Money({ Icon, label, value }) {
  return (
    <Stack direction="row" spacing={0.75} sx={{ alignItems: "center" }}>
      <Icon color="action" aria-hidden="true" />
      <Box>
        <Typography variant="caption" color="textSecondary" component="div" sx={{ lineHeight: 1.2 }}>
          {label}
        </Typography>
        <Typography sx={{ fontWeight: 700, lineHeight: 1.3 }}>{value}</Typography>
      </Box>
    </Stack>
  );
}

function Tile({ Icon, value, label, color = "text.primary" }) {
  return (
    <Paper variant="outlined" sx={{ p: 2 }}>
      <Icon color="action" aria-hidden="true" />
      <Typography variant="h6" component="p" sx={{ color }}>
        {value}
      </Typography>
      <Typography variant="caption" color="textSecondary">
        {label}
      </Typography>
    </Paper>
  );
}
