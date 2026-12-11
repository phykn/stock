// 두 화면이 같이 쓰는 작은 부품들
import Avatar from "@mui/material/Avatar";
import Box from "@mui/material/Box";
import Chip from "@mui/material/Chip";
import Rating from "@mui/material/Rating";
import Typography from "@mui/material/Typography";
import ArrowForward from "@mui/icons-material/ArrowForward";
import ScienceOutlined from "@mui/icons-material/ScienceOutlined";
import Shield from "@mui/icons-material/Shield";
import TrendingUp from "@mui/icons-material/TrendingUp";
import TrendingDown from "@mui/icons-material/TrendingDown";
import { direction, formatPct } from "./format.js";

/** 별점을 정하는 세 기준과 그 아이콘 */
export const CRITERIA = [
  { key: "profit", Icon: TrendingUp, label: "얼마나 불었나" },
  { key: "steady", Icon: Shield, label: "언제 시작해도 괜찮았나" },
  { key: "worst", Icon: TrendingDown, label: "가장 나빴을 때" },
];

/** 가짜 데이터라는 표시. 숫자가 나오는 화면마다 붙여요. */
export function FakeChip() {
  return (
    <Chip
      size="small"
      icon={<ScienceOutlined />}
      label="가짜 데이터"
      sx={(theme) => ({
        bgcolor: theme.palette.fake.bg,
        color: theme.palette.fake.text,
        fontWeight: 700,
        "& .MuiChip-icon": { color: theme.palette.fake.text },
      })}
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

/** 순위 숫자 */
export function RankBadge({ rank }) {
  return (
    <Avatar aria-hidden="true" sx={{ width: 32, height: 32, fontSize: 15, fontWeight: 700, bgcolor: "action.hover", color: "text.secondary" }}>
      {rank}
    </Avatar>
  );
}

/** 0~100점을 별 다섯 개로(별 하나가 20점, 반 개 단위). */
export const pointsOf = (score) => Math.round(Math.max(0, Math.min(100, score)));
// 별은 화면에 적는 점수(반올림한 값)에서 계산해요. 같은 "75점"인데 별이 다르게 보이지 않게요.
export const starsOf = (score) => Math.round(pointsOf(score) / 10) / 2;

/** 별점. showScore면 옆에 점수도 적어요. 화면에 읽어 줄 말은 label로 따로 줘요. */
export function Stars({ score, size = "small", showScore = false, label }) {
  const rounded = pointsOf(score);
  return (
    <Box component="span" role="img" aria-label={label || `별 다섯 개 중 ${starsOf(score)}개, ${rounded}점`} sx={{ display: "inline-flex", alignItems: "center", gap: 0.75, verticalAlign: "middle" }}>
      <Rating
        readOnly
        value={starsOf(score)}
        precision={0.5}
        size={size}
        aria-hidden="true"
        sx={(theme) => ({ color: theme.palette.star, "& .MuiRating-iconEmpty": { color: "text.disabled" } })}
      />
      {showScore && (
        <Typography variant="caption" component="span" color="textSecondary" aria-hidden="true" sx={{ fontWeight: 500, whiteSpace: "nowrap" }}>
          {rounded}점
        </Typography>
      )}
    </Box>
  );
}

/** 금액 하나. 위에 작은 이름표와 그래프의 선 모양(점선·실선)을 같이 보여 줘요. */
export function Money({ label, value, color = "text.primary", dashed = false, strong = false }) {
  return (
    <Box component="span" sx={{ display: "block" }}>
      <Box component="span" sx={{ display: "flex", alignItems: "center", gap: 0.75 }}>
        <Box component="span" sx={{ width: 18, borderTop: "3px", borderTopStyle: dashed ? "dashed" : "solid", borderColor: dashed ? "invested" : color }} />
        <Typography variant="caption" color="textSecondary" component="span">
          {label}
        </Typography>
      </Box>
      <Typography component="span" sx={{ display: "block", fontWeight: 700, fontSize: strong ? 20 : 16, lineHeight: 1.3, color: strong ? color : "text.primary", whiteSpace: "nowrap" }}>
        {value}
      </Typography>
    </Box>
  );
}

/** "넣은 돈 → 지금 가치" 한 줄. 아주 좁은 화면에서는 화살표를 숨겨서 줄이 바뀌어도 어색하지 않게 해요. */
export function MoneyRow({ invested, value, color }) {
  return (
    <Box component="span" sx={{ display: "flex", alignItems: "center", flexWrap: "wrap", columnGap: 1.5, rowGap: 0.5 }}>
      <Money label="넣은 돈" value={invested} dashed />
      <ArrowForward fontSize="small" color="disabled" aria-hidden="true" sx={{ "@media (max-width:359.95px)": { display: "none" } }} />
      <Money label="지금 가치" value={value} color={color} strong />
    </Box>
  );
}

/** 화면에는 안 보이고 화면 낭독기만 읽는 글에 쓰는 모양 */
export const visuallyHidden = {
  position: "absolute",
  width: 1,
  height: 1,
  margin: -1,
  padding: 0,
  overflow: "hidden",
  clip: "rect(0 0 0 0)",
  whiteSpace: "nowrap",
  border: 0,
};
