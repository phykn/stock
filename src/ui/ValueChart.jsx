import { useMemo } from "react";
import { useTheme } from "@mui/material/styles";
import { LineChart, lineClasses } from "@mui/x-charts/LineChart";
import { toUtc } from "../core/dca.js";
import { direction, formatDate, formatKrw, formatKrwShort } from "./format.js";
import { thin } from "./texts.js";

const money = (v) => (v == null ? "" : formatKrw(v));

/** 두 선의 모양: "넣은 돈"은 회색 점선, "지금 가치"는 수익이면 빨강·손해면 파랑 실선과 옅은 바탕 */
function useLook(invested, value) {
  const theme = useTheme();
  const dir = direction(value.at(-1) / invested.at(-1) - 1);
  return {
    investedColor: theme.palette.invested,
    valueColor: theme.palette[dir].main,
    sx: {
      // 색을 구분하기 어려운 사람도 두 선을 가릴 수 있게 "넣은 돈"은 점선으로 그려요.
      [`& .${lineClasses.line}[data-series-id="invested"]`]: { strokeDasharray: "6 4" },
      [`& .${lineClasses.area}`]: { fillOpacity: 0.12 },
    },
  };
}

/** 넣은 돈과 그때그때의 가치가 어떻게 변했는지. width를 안 주면 자리에 맞춰 그려요. */
export default function ValueChart({ dates, invested, value, width, hideLegend = false }) {
  const look = useLook(invested, value);
  const picks = useMemo(() => thin(dates.length, 200), [dates]);
  return (
    <LineChart
      width={width}
      height={240}
      xAxis={[
        {
          data: picks.map((i) => new Date(toUtc(dates[i]))),
          // "utc": 눈금을 세계 표준시 1월 1일에 맞춰요. 한국 시간대에서도 연도가 한 해 밀리지 않아요.
          scaleType: "utc",
          tickNumber: 4,
          disableLine: true,
          disableTicks: true,
          valueFormatter: (v, context) => {
            const date = new Date(v);
            return context.location === "tick" ? `${date.getUTCFullYear()}` : formatDate(date.toISOString().slice(0, 10));
          },
        },
      ]}
      yAxis={[{ width: 64, tickNumber: 4, disableLine: true, disableTicks: true, valueFormatter: (v) => formatKrwShort(v) }]}
      series={[
        { id: "invested", label: "넣은 돈", data: picks.map((i) => invested[i]), color: look.investedColor, showMark: false, curve: "linear", valueFormatter: money },
        { id: "value", label: "그때 가치", data: picks.map((i) => value[i]), color: look.valueColor, area: true, showMark: false, curve: "linear", valueFormatter: money },
      ]}
      grid={{ horizontal: true }}
      hideLegend={hideLegend}
      margin={{ left: 0, right: 16, top: 8, bottom: 0 }}
      sx={look.sx}
    />
  );
}

/** 1위 카드에 넣는 작은 그림: 같은 두 선을 눈금 없이. 점선(넣은 돈)과 실선(지금 가치)의 틈이 번 돈이에요. */
export function MiniValueChart({ invested, value, width, height = 96 }) {
  const look = useLook(invested, value);
  const picks = useMemo(() => thin(value.length, 80), [value]);
  return (
    <LineChart
      width={width}
      height={height}
      xAxis={[{ data: picks, position: "none" }]}
      yAxis={[{ position: "none" }]}
      series={[
        { id: "invested", data: picks.map((i) => invested[i]), color: look.investedColor, showMark: false, curve: "linear" },
        { id: "value", data: picks.map((i) => value[i]), color: look.valueColor, area: true, showMark: false, curve: "linear" },
      ]}
      margin={{ left: 0, right: 0, top: 4, bottom: 0 }}
      hideLegend
      disableAxisListener
      disableKeyboardNavigation
      slots={{ tooltip: () => null }}
      sx={look.sx}
    />
  );
}
