import { useMemo } from "react";
import { useTheme } from "@mui/material/styles";
import { LineChart, lineClasses } from "@mui/x-charts/LineChart";
import { SparkLineChart } from "@mui/x-charts/SparkLineChart";
import { toUtc } from "../core/dca.js";
import { formatDate, formatKrw, formatKrwShort } from "./format.js";
import { thin } from "./texts.js";

const money = (v) => (v == null ? "" : formatKrw(v));

/** 넣은 돈과 평가 금액이 어떻게 변했는지. width를 안 주면 자리에 맞춰 그려요. */
export default function ValueChart({ dates, invested, value, width }) {
  const theme = useTheme();
  const picks = useMemo(() => thin(dates.length, 200), [dates]);
  return (
    <LineChart
      width={width}
      height={260}
      xAxis={[
        {
          data: picks.map((i) => new Date(toUtc(dates[i]))),
          // "utc": 눈금을 세계 표준시 1월 1일에 맞춰요. 한국 시간대에서도 연도가 한 해 밀리지 않아요.
          scaleType: "utc",
          tickNumber: 4,
          valueFormatter: (value, context) => {
            const date = new Date(value);
            return context.location === "tick" ? `${date.getUTCFullYear()}` : formatDate(date.toISOString().slice(0, 10));
          },
        },
      ]}
      yAxis={[{ width: 52, valueFormatter: (v) => formatKrwShort(v) }]}
      series={[
        { id: "invested", label: "넣은 돈", data: picks.map((i) => invested[i]), color: theme.palette.chart.invested, showMark: false, curve: "linear", valueFormatter: money },
        { id: "value", label: "평가 금액", data: picks.map((i) => value[i]), color: theme.palette.chart.value, showMark: false, curve: "linear", valueFormatter: money },
      ]}
      grid={{ horizontal: true }}
      margin={{ left: 0, right: 16, top: 8, bottom: 0 }}
      // 색을 구분하기 어려운 사람도 두 선을 가릴 수 있게 "넣은 돈"은 점선으로 그려요.
      sx={{ [`& .${lineClasses.line}[data-series-id="invested"]`]: { strokeDasharray: "6 4" } }}
    />
  );
}

/** 카드에 넣는 작은 그래프: 모으는 동안 수익률(평가 금액 ÷ 넣은 돈 − 1)이 움직인 모양. 끝이 카드의 수익률 숫자와 같아요. */
export function ReturnSpark({ invested, value, color, width }) {
  const picks = useMemo(() => thin(value.length, 80), [value]);
  return <SparkLineChart data={picks.map((i) => value[i] / invested[i] - 1)} width={width} height={56} color={color} disableKeyboardNavigation />;
}
