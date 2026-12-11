// 두 화면이 같이 쓰는 작은 부품들
import Avatar from "@mui/material/Avatar";
import Box from "@mui/material/Box";
import ButtonBase from "@mui/material/ButtonBase";
import Chip from "@mui/material/Chip";
import LinearProgress from "@mui/material/LinearProgress";
import Stack from "@mui/material/Stack";
import Typography from "@mui/material/Typography";
import ScienceOutlined from "@mui/icons-material/ScienceOutlined";
import Shield from "@mui/icons-material/Shield";
import TrendingUp from "@mui/icons-material/TrendingUp";
import Umbrella from "@mui/icons-material/Umbrella";
import { direction, formatPct } from "./format.js";

/** 순위를 정하는 세 기준과 그 아이콘 */
export const CRITERIA = [
  { key: "profit", Icon: TrendingUp, label: "얼마나 불었나", short: "수익" },
  { key: "steady", Icon: Shield, label: "언제 시작했어도 괜찮았나", short: "꾸준함" },
  { key: "worst", Icon: Umbrella, label: "가장 나빴던 때", short: "최악일 때" },
];

/** 가짜 데이터라는 표시. 숫자가 나오는 화면마다 붙여요. */
export function FakeChip() {
  return (
    <Chip
      size="small"
      icon={<ScienceOutlined />}
      label="가짜 데이터"
      sx={{ bgcolor: "#ffd54f", color: "#000", fontWeight: 700, border: "1px solid rgba(0,0,0,0.7)", "& .MuiChip-icon": { color: "#000" } }}
    />
  );
}

/** 수익률. 수익은 빨강, 손해는 파랑. */
export function Ret({ value, variant = "body1", component = "span" }) {
  const dir = direction(value);
  return (
    <Typography variant={variant} component={component} sx={{ color: `${dir}.main`, fontWeight: 700, whiteSpace: "nowrap" }}>
      {formatPct(value)}
    </Typography>
  );
}

/** 순위 숫자. 1~3위는 메달 색. */
export function RankBadge({ rank, medal = false }) {
  return (
    <Avatar
      aria-hidden="true"
      sx={(theme) => ({
        width: 32,
        height: 32,
        fontSize: 16,
        fontWeight: 700,
        bgcolor: medal && rank <= 3 ? theme.palette.medal[rank - 1] : "transparent",
        color: medal && rank <= 3 ? "#000" : "text.secondary",
      })}
    >
      {rank}
    </Avatar>
  );
}

/** 점수 막대 하나 */
export function ScoreBar({ value, label }) {
  return (
    <LinearProgress
      variant="determinate"
      value={Math.round(Math.max(0, Math.min(100, value)))}
      aria-label={label}
      sx={(theme) => ({ flex: 1, height: 6, borderRadius: 3, bgcolor: theme.palette.mode === "dark" ? "grey.700" : "grey.300" })}
    />
  );
}

/** 세 기준의 점수를 아이콘, 막대, 숫자로. 아이콘 뜻은 ⓘ 안에 있어요. */
export function Meters({ points }) {
  return (
    <Stack direction="row" spacing={1.5}>
      {CRITERIA.map(({ key, Icon, label }) => {
        const score = Math.round(points[key]);
        return (
          <Box key={key} sx={{ display: "flex", alignItems: "center", gap: 0.5, flex: 1, minWidth: 0 }}>
            <Icon fontSize="small" color="action" aria-hidden="true" />
            <ScoreBar value={points[key]} label={`${label} ${score}점`} />
            <Typography variant="caption" color="textSecondary" aria-hidden="true" sx={{ minWidth: 20, textAlign: "right" }}>
              {score}
            </Typography>
          </Box>
        );
      })}
    </Stack>
  );
}

/** 세 아이콘이 무슨 뜻인지 한 줄로. 누르면 자세한 설명이 열려요. */
export function MetersLegend({ onClick }) {
  return (
    <ButtonBase
      onClick={onClick}
      aria-label="세 점수가 무슨 뜻인지 보기"
      sx={{ display: "flex", justifyContent: "center", flexWrap: "wrap", columnGap: 2, rowGap: 0.5, width: "100%", py: 0.5, borderRadius: 1, color: "text.secondary" }}
    >
      {CRITERIA.map(({ key, Icon, short }) => (
        <Box key={key} component="span" sx={{ display: "inline-flex", alignItems: "center", gap: 0.5 }}>
          <Icon fontSize="small" aria-hidden="true" />
          <Typography variant="caption" component="span">
            {short}
          </Typography>
        </Box>
      ))}
    </ButtonBase>
  );
}
